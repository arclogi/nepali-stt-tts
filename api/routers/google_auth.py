"""Google OAuth flow — hardened per audit finding C3.

Three changes from the old flow:

1. **state** is generated on /google/login, stored in Redis with a TTL,
   and required on /google/callback. The session cookie that carried it
   is consumed on use. Without this the callback was a CSRF target.
2. **id_token** is fetched and verified against Google's JWKS rather than
   trusting /userinfo via an access token. We then enforce
   `email_verified === true` and `aud == GOOGLE_CLIENT_ID`.
3. **No silent merge** into pre-existing local accounts. If a row with
   the same email already exists under `auth_provider != 'google'`, the
   callback bounces back to /login with an `error=account_exists` query so
   the user logs in with their password, then explicitly links Google
   from their profile page. Otherwise anyone who controls the Gmail
   address takes over the local account.
"""
from __future__ import annotations

import logging
import secrets
import uuid
from datetime import datetime, timedelta
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from jose import jwt as jose_jwt

from api.routers.admin import get_current_user, get_db_connection
from api.utils.config import settings
from api.utils.redis_client import get_redis_client
from api.utils.security import LaboratorySecurity

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Google Auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}

OAUTH_STATE_COOKIE = "gunj_oauth_state"
OAUTH_STATE_TTL_SECONDS = 600  # 10 minutes


def _state_key(state: str) -> str:
    return f"oauth:google:state:{state}"


def _create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    # iat enables the password-reset session cutoff (audit M).
    to_encode.update({"exp": expire, "iat": datetime.utcnow(), "jti": str(uuid.uuid4())})
    return jose_jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


@router.get("/google/login")
async def google_login(response: Response):
    """Redirect to Google OAuth consent with a state-bound cookie."""
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Google OAuth is not configured on this laboratory server. Please use standard credentials.",
        )

    state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(16)
    redis = get_redis_client()
    # Bind state → nonce in Redis. The callback verifies both: the state
    # arrives via query string (CSRF protection), the nonce we'll re-check
    # against the id_token's `nonce` claim (replay protection).
    redis.set(_state_key(state), nonce, ex=OAUTH_STATE_TTL_SECONDS)

    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "state": state,
        "nonce": nonce,
    }
    redirect = RedirectResponse(f"{GOOGLE_AUTH_URL}?{urlencode(params)}")
    # Also stash the state in a Set-Cookie. Double-submit pattern: the
    # callback only succeeds when the query-string state matches what we
    # baked into Redis AND the cookie. SameSite=Lax keeps it from leaking
    # to cross-site requests.
    redirect.set_cookie(
        OAUTH_STATE_COOKIE,
        state,
        max_age=OAUTH_STATE_TTL_SECONDS,
        httponly=True,
        secure=True,
        samesite="lax",
        path="/api/v1/auth/google/",
    )
    return redirect


async def _verify_google_id_token(id_token: str, expected_nonce: str) -> dict:
    """Verify Google's id_token against the live JWKS + audience + nonce."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        jwks_response = await client.get(GOOGLE_JWKS_URL)
    if jwks_response.status_code != 200:
        raise HTTPException(status_code=502, detail="Could not reach Google JWKS to verify id_token.")
    jwks = jwks_response.json()

    try:
        header = jose_jwt.get_unverified_header(id_token)
    except Exception:
        raise HTTPException(status_code=400, detail="Malformed id_token.")
    key = next((k for k in jwks.get("keys", []) if k.get("kid") == header.get("kid")), None)
    if key is None:
        raise HTTPException(status_code=400, detail="id_token signed by unknown key.")

    try:
        claims = jose_jwt.decode(
            id_token,
            key,
            algorithms=[header.get("alg", "RS256")],
            audience=settings.GOOGLE_CLIENT_ID,
            options={"verify_at_hash": False},
        )
    except Exception as exc:
        logger.warning("Google id_token verification failed: %s", exc)
        raise HTTPException(status_code=401, detail="id_token verification failed.")

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise HTTPException(status_code=401, detail="id_token has unexpected issuer.")
    if claims.get("nonce") != expected_nonce:
        raise HTTPException(status_code=401, detail="id_token nonce mismatch (possible replay).")
    if not claims.get("email_verified", False):
        raise HTTPException(status_code=403, detail="Google account email is not verified.")
    if not claims.get("email"):
        raise HTTPException(status_code=400, detail="id_token missing email claim.")
    return claims


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str,
    state: str,
    cookie_state: str | None = Cookie(default=None, alias=OAUTH_STATE_COOKIE),
):
    """Handle Google OAuth callback safely.

    Order of checks:
    1. state in query == state in cookie == state stored in Redis.
    2. Exchange code → token bundle.
    3. Verify id_token against JWKS + audience + nonce + email_verified.
    4. Refuse to silently merge into an existing local account.
    """
    # ── 1. state check ──
    if not state or not cookie_state or state != cookie_state:
        raise HTTPException(status_code=400, detail="OAuth state mismatch.")
    redis = get_redis_client()
    raw_nonce = redis.get(_state_key(state))
    if raw_nonce is None:
        raise HTTPException(status_code=400, detail="OAuth state expired; restart login.")
    expected_nonce = raw_nonce.decode() if isinstance(raw_nonce, bytes) else raw_nonce
    # One-shot: burn the state.
    try:
        redis.delete(_state_key(state))
    except Exception:
        pass

    # ── 2. exchange code ──
    async with httpx.AsyncClient(timeout=10.0) as client:
        token_response = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
    token_data = token_response.json()
    if "error" in token_data:
        raise HTTPException(status_code=400, detail=token_data.get("error_description", token_data["error"]))
    id_token = token_data.get("id_token")
    if not id_token:
        raise HTTPException(status_code=400, detail="Google response missing id_token.")

    # ── 3. id_token verification ──
    claims = await _verify_google_id_token(id_token, expected_nonce)
    email = claims["email"]
    name = claims.get("name", "")
    picture = claims.get("picture", "")

    # ── 4. db lookup + merge guard ──
    is_internal = email.endswith("@arclogi.com")
    with get_db_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = %s", (email,)).fetchone()

        if not user:
            assigned_role = "staff" if is_internal else "user"
            # Local password column is required NOT NULL on most rows. Use a
            # hash of a long random value the user can never know — they can
            # only authenticate via Google. They can later set a real password
            # through forgot-password if they want a local credential.
            random_pw = LaboratorySecurity.hash_password(secrets.token_urlsafe(32))
            cursor = conn.execute(
                "INSERT INTO users (email, password_hash, role, is_active, auth_provider, full_name, profile_picture) VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (email, random_pw, assigned_role, 1, "google", name, picture),
            )
            user_id = cursor.lastrowid
            conn.commit()
            role = assigned_role
        else:
            user = dict(user)
            if not user.get("is_active"):
                return RedirectResponse(f"{settings.FRONTEND_URL}/login?error=account_disabled")

            existing_provider = (user.get("auth_provider") or "local").lower()
            if existing_provider != "google":
                # Refuse to merge silently. The user must log in with their
                # password (or whatever provider seeded the row) and link
                # Google explicitly from /profile in a future flow.
                return RedirectResponse(
                    f"{settings.FRONTEND_URL}/login?error=account_exists&provider={existing_provider}"
                )

            user_id = user["id"]
            role = user["role"]
            conn.execute(
                "UPDATE users SET full_name = %s, profile_picture = %s WHERE id = %s",
                (name, picture, user_id),
            )
            conn.commit()

    access_token = _create_access_token({
        "sub": email,
        "id": user_id,
        "role": role,
        "full_name": name,
        # profile_picture omitted: a base64 avatar here bloats the JWT past
        # Cloudflare/nginx header limits (520). The UI reads it from /auth/me.
        "auth_provider": "google",
    })

    frontend_url = f"{settings.FRONTEND_URL}/auth/callback?token={access_token}&role={role}"
    response = RedirectResponse(frontend_url)
    response.delete_cookie(OAUTH_STATE_COOKIE, path="/api/v1/auth/google/")
    return response


@router.get("/me")
async def get_current_user_info(current_user=Depends(get_current_user)):
    """Return current user info including role + billing tier.

    The frontend uses `tier` to decide between the upsell prompt and the
    token-generation UI on /tokens.
    """
    current_user = dict(current_user)
    return {
        "id": current_user["id"],
        "email": current_user["email"],
        "role": current_user["role"],
        "position": current_user["role"],
        "tier": (current_user.get("tier") or "free").lower(),
        "auth_provider": current_user.get("auth_provider", "local"),
        "full_name": current_user.get("full_name", current_user["email"]),
        "profile_picture": current_user.get("profile_picture", ""),
    }
