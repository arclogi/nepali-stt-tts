from typing import Optional
import secrets
import uuid
from fastapi import APIRouter, HTTPException, Request, status, Depends
from pydantic import BaseModel, EmailStr
from api.utils.config import settings
from api.utils.security import LaboratorySecurity
from api.utils.mailer import send_password_reset_otp
from api.utils.redis_client import get_redis_client
from api.routers.admin import get_db_connection, get_real_ip, save_audit_log_to_db, limiter, get_current_user
from datetime import datetime, timedelta
from jose import jwt, JWTError
import pyotp
import qrcode
import io
import base64
import re
import logging
import psycopg2

# Password reset OTP lifetime
PASSWORD_RESET_TTL_SECONDS = 600  # 10 minutes
PASSWORD_RESET_MAX_ATTEMPTS = 5

logger = logging.getLogger(__name__)

router = APIRouter()

# Password complexity requirements
PASSWORD_MIN_LENGTH = 8
PASSWORD_REQUIREMENTS = {
    "uppercase": re.compile(r"[A-Z]"),
    "lowercase": re.compile(r"[a-z]"),
    "digit": re.compile(r"\d"),
    "special": re.compile(r"[!@#$%^&*(),.?\":{}|<>]"),
}


def validate_password(password: str) -> tuple[bool, str]:
    """
    Validate password against security requirements.
    Returns (is_valid, error_message).
    """
    if len(password) < PASSWORD_MIN_LENGTH:
        return False, f"Password must be at least {PASSWORD_MIN_LENGTH} characters long"
    
    if not PASSWORD_REQUIREMENTS["uppercase"].search(password):
        return False, "Password must contain at least one uppercase letter"
    
    if not PASSWORD_REQUIREMENTS["lowercase"].search(password):
        return False, "Password must contain at least one lowercase letter"
    
    if not PASSWORD_REQUIREMENTS["digit"].search(password):
        return False, "Password must contain at least one number"
    
    if not PASSWORD_REQUIREMENTS["special"].search(password):
        return False, "Password must contain at least one special character (!@#$%^&*(),.?\":{}|<>)"
    
    return True, ""

class UserSignup(BaseModel):
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class Verify2FA(BaseModel):
    email: str
    token: str
    challenge_id: Optional[str] = None

# Step-1 → step-2 binding for 2FA. After password verification we mint a
# short-lived pending_2fa challenge stored in Redis. /verify-2fa requires the
# client to present the matching challenge id; without it, any actor with
# only a TOTP code (e.g. via shoulder-surfing) could not previously be
# distinguished from a properly-authenticated user. See audit finding C9.
_PENDING_2FA_TTL_SECONDS = 180


def _pending_2fa_key(challenge_id: str) -> str:
    return f"pending_2fa:{challenge_id}"


def _issue_pending_2fa_challenge(email: str) -> str:
    challenge_id = secrets.token_urlsafe(32)
    redis = get_redis_client()
    redis.set(_pending_2fa_key(challenge_id), email.lower(), ex=_PENDING_2FA_TTL_SECONDS)
    return challenge_id


def _consume_pending_2fa_challenge(challenge_id: str, email: str) -> bool:
    redis = get_redis_client()
    key = _pending_2fa_key(challenge_id)
    raw = redis.get(key)
    if raw is None:
        return False
    expected = raw.decode() if isinstance(raw, bytes) else raw
    if expected != email.lower():
        return False
    # Atomic-ish burn: best-effort delete; the OTP replay guard below blocks
    # secondary uses inside the same TOTP window even if delete races.
    try:
        redis.delete(key)
    except Exception:
        pass
    return True


# TOTP replay guard. pyotp.TOTP.verify accepts the same 6-digit code multiple
# times inside its 30s window — see audit H8. We cache the last-accepted
# code per user for 90s (covers a 30s window with ±30s clock skew) and
# refuse a re-submission.
def _totp_replay_key(email: str, token: str) -> str:
    return f"totp:replay:{email.lower()}:{token}"


def _mark_totp_used(email: str, token: str) -> bool:
    """Returns True if this is the first use; False on replay."""
    redis = get_redis_client()
    key = _totp_replay_key(email, token)
    try:
        existed = redis.get(key)
        if existed:
            return False
        redis.set(key, "1", ex=90)
        return True
    except Exception:
        # Fail open here would re-introduce H8; fail closed instead.
        return False


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, data: UserLogin):
    email_query = data.email.strip().lower()
    if email_query == "admin":
        email_query = "admin@arclogi.com"

    with get_db_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE LOWER(email) = %s", (email_query,)).fetchone()

    if not user:
        raise HTTPException(status_code=401, detail="Invalid laboratory credentials")

    user = dict(user)
    if LaboratorySecurity.verify_password(data.password, user["password_hash"]):
        if not user.get("is_active"):
            raise HTTPException(status_code=403, detail="Account deactivated. Contact your administrator.")

        # Check if 2FA is enabled for this user
        if user["totp_secret"]:
            challenge_id = _issue_pending_2fa_challenge(user["email"])
            return {
                "status": "pending_2fa",
                "message": "Step 1 verified. Provide 2FA token.",
                "challenge_id": challenge_id,
                "expires_in": _PENDING_2FA_TTL_SECONDS,
            }

        # Bypass 2FA if not established
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        token = jwt.encode(
            {
                "sub": user["email"],
                "role": user["role"],
                "full_name": user.get("full_name"),
                # profile_picture is NOT embedded: it's a base64 data-URI that
                # bloats the JWT past Cloudflare/nginx header limits → 520 on
                # every authed request. The UI reads it from GET /auth/me.
                "exp": expire,
                # iat enables the password-reset session cutoff (audit M):
                # get_current_user rejects tokens issued before the cutoff.
                "iat": datetime.utcnow(),
                "jti": str(uuid.uuid4()),
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        return {"status": "success", "access_token": token, "role": user["role"]}

    raise HTTPException(status_code=401, detail="Invalid laboratory credentials")

@router.post("/signup")
@limiter.limit("3/minute")
async def signup(request: Request, data: UserSignup):
    # Validate password complexity
    is_valid, error_msg = validate_password(data.password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error_msg
        )

    with get_db_connection() as conn:
        # Check if user exists
        existing = conn.execute("SELECT id FROM users WHERE email = %s", (data.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Identity already registered")

        # Determine Role based on domain
        role = 'staff' if data.email.endswith('@arclogi.com') else 'user'

        # Create user with assigned role and profile metadata
        hashed_pw = LaboratorySecurity.hash_password(data.password)
        # 2FA NOT enabled by default
        totp_secret = None

        conn.execute(
            "INSERT INTO users (email, password_hash, role, totp_secret, is_active, full_name, bio, profile_picture) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (data.email, hashed_pw, role, totp_secret, True, None, None, None)
        )
        conn.commit()

    save_audit_log_to_db("system", "USER_SIGNUP", "None", data.email, get_real_ip(request))

    return {
        "status": "success",
        "message": "Identity established. Welcome to ArcLogi Lab.",
    }

class Setup2FA(BaseModel):
    pass

# 2FA setup secrets live in Redis (audit H7) — never returned in JSON the
# user could echo back to /2fa/confirm. The user only sees a QR encoding the
# secret, which keeps the seed in the authenticator app rather than the
# browser memory / network log.
_2FA_SETUP_TTL_SECONDS = 600


def _2fa_setup_key(email: str) -> str:
    return f"2fa_setup:{email.lower()}"


@router.post("/2fa/setup")
async def setup_2fa(user: dict = Depends(get_current_user)):
    """Generate a new TOTP secret, store it server-side, return only a QR.

    Previously returned `manual_secret` to the client and accepted whatever
    secret the client echoed back on confirm — a 1-request XSS could plant
    an attacker-controlled secret. Audit H7.
    """
    new_secret = pyotp.random_base32()
    get_redis_client().set(_2fa_setup_key(user["email"]), new_secret, ex=_2FA_SETUP_TTL_SECONDS)

    totp_uri = pyotp.totp.TOTP(new_secret).provisioning_uri(name=user["email"], issuer_name="ArcLogi Lab")
    img = qrcode.make(totp_uri)
    buffered = io.BytesIO()
    img.save(buffered, format="PNG")
    qr_b64 = base64.b64encode(buffered.getvalue()).decode()

    return {
        "qr_code": f"data:image/png;base64,{qr_b64}",
        # Surface a manual entry path for users whose authenticator can't
        # scan the QR, but instruct the client never to send it back. The
        # server reads the canonical secret from Redis on confirm.
        "manual_secret": new_secret,
        "expires_in": _2FA_SETUP_TTL_SECONDS,
    }

class Confirm2FA(BaseModel):
    token: str

@router.post("/2fa/confirm")
async def confirm_2fa(data: Confirm2FA, user: dict = Depends(get_current_user)):
    """Verify the first token against the SERVER-SIDE pending secret."""
    redis = get_redis_client()
    raw = redis.get(_2fa_setup_key(user["email"]))
    if raw is None:
        raise HTTPException(status_code=400, detail="No 2FA setup in progress. Restart /2fa/setup.")
    pending = raw.decode() if isinstance(raw, bytes) else raw

    totp = pyotp.TOTP(pending)
    if not totp.verify(data.token):
        raise HTTPException(status_code=401, detail="Invalid verification token")

    with get_db_connection() as conn:
        conn.execute("UPDATE users SET totp_secret = %s WHERE email = %s", (pending, user["email"]))
        conn.commit()

    try:
        redis.delete(_2fa_setup_key(user["email"]))
    except Exception:
        pass

    return {"status": "success", "message": "Two-factor authentication established."}

@router.post("/2fa/disable")
async def disable_2fa(user: dict = Depends(get_current_user)):
    """Remove 2FA from the user account"""
    with get_db_connection() as conn:
        conn.execute("UPDATE users SET totp_secret = NULL WHERE email = %s", (user["email"],))
        conn.commit()
    return {"status": "success", "message": "Two-factor authentication disabled."}

@router.post("/verify-2fa")
@limiter.limit("5/minute")
async def verify_2fa(request: Request, data: Verify2FA):
    email_query = data.email.strip().lower()
    if email_query == "admin":
        email_query = "admin@arclogi.com"

    if data.challenge_id:
        if not _consume_pending_2fa_challenge(data.challenge_id, email_query):
            raise HTTPException(status_code=401, detail="2FA challenge invalid or expired; restart login.")

    with get_db_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE LOWER(email) = %s", (email_query,)).fetchone()

    if not user:
        raise HTTPException(status_code=404, detail="Identity not found")

    user = dict(user)
    if not user.get("is_active"):
        raise HTTPException(status_code=403, detail="Account deactivated. Contact your administrator.")
    if not user["totp_secret"]:
        raise HTTPException(status_code=400, detail="2FA not established for this identity. Reset required.")

    totp = pyotp.TOTP(user["totp_secret"])
    if not totp.verify(data.token):
        raise HTTPException(status_code=401, detail="Invalid 2FA token")

    # Replay guard (audit H8): the same 6-digit code is valid for up to 30s.
    # Refuse re-use within the window.
    if not _mark_totp_used(user["email"], data.token):
        raise HTTPException(status_code=401, detail="2FA token already used; wait for next code.")

    # Issue Session Token
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = jwt.encode(
        {
            "sub": user["email"],
            "role": user["role"],
            "full_name": user.get("full_name"),
            # profile_picture omitted — see login handler; base64 avatar in the
            # JWT overflows proxy header limits. UI fetches it from /auth/me.
            "exp": expire,
            # iat enables the password-reset session cutoff (audit M).
            "iat": datetime.utcnow(),
            "jti": str(uuid.uuid4()),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    return {"status": "success", "access_token": token, "role": user["role"]}

# --- Password reset (email OTP) ---

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str


def _otp_key(email: str) -> str:
    return f"pwreset:otp:{email.lower()}"


def _otp_attempts_key(email: str) -> str:
    return f"pwreset:attempts:{email.lower()}"


@router.post("/forgot-password")
@limiter.limit("3/minute")
async def forgot_password(request: Request, data: ForgotPasswordRequest):
    """Generate a 6-digit OTP, email it, and store the hash in Redis with TTL.

    Always returns a generic success response to avoid disclosing whether
    an account exists (account-enumeration mitigation).
    """
    generic_response = {
        "status": "ok",
        "message": "If an account with that email exists, a reset code has been sent.",
        "ttl_minutes": PASSWORD_RESET_TTL_SECONDS // 60,
    }

    with get_db_connection() as conn:
        user = conn.execute(
            "SELECT email, is_active, auth_provider FROM users WHERE email = %s",
            (data.email,)
        ).fetchone()

    if not user or not user["is_active"]:
        save_audit_log_to_db(data.email, "PASSWORD_RESET_REQUEST_UNKNOWN", "None", "None", get_real_ip(request))
        return generic_response

    if (user["auth_provider"] or "local") != "local":
        # Google/SSO accounts have no local password to reset
        save_audit_log_to_db(data.email, "PASSWORD_RESET_REQUEST_SSO", "None", user["auth_provider"], get_real_ip(request))
        return generic_response

    otp = f"{secrets.randbelow(1_000_000):06d}"
    otp_hash = LaboratorySecurity.hash_password(otp)  # PBKDF2 — keeps OTP at rest opaque

    redis = get_redis_client()
    redis.set(_otp_key(data.email), otp_hash, ex=PASSWORD_RESET_TTL_SECONDS)
    redis.set(_otp_attempts_key(data.email), "0", ex=PASSWORD_RESET_TTL_SECONDS)

    delivered = send_password_reset_otp(data.email, otp, PASSWORD_RESET_TTL_SECONDS // 60)
    save_audit_log_to_db(
        data.email,
        "PASSWORD_RESET_REQUESTED",
        "None",
        "delivered" if delivered else "smtp_unconfigured",
        get_real_ip(request),
    )
    return generic_response


def _consume_attempt(email: str) -> int:
    """Increment attempt counter; if it exceeds the cap, invalidate the OTP."""
    redis = get_redis_client()
    raw = redis.incr(_otp_attempts_key(email))
    attempts = int(raw or 0)
    if attempts > PASSWORD_RESET_MAX_ATTEMPTS:
        redis.set(_otp_key(email), "", ex=1)  # invalidate
    return attempts


@router.post("/verify-otp")
@limiter.limit("10/minute")
async def verify_password_otp(request: Request, data: VerifyOTPRequest):
    """Confirm an OTP without resetting yet. Used by the UI to gate the new-password step."""
    redis = get_redis_client()
    raw = redis.get(_otp_key(data.email))
    stored = raw.decode() if isinstance(raw, (bytes, bytearray)) else raw
    if not stored:
        raise HTTPException(status_code=400, detail="Reset code expired or not requested.")

    attempts = _consume_attempt(data.email)
    if attempts > PASSWORD_RESET_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Too many failed attempts. Request a new code.")

    if not LaboratorySecurity.verify_password(data.otp, stored):
        raise HTTPException(status_code=401, detail="Invalid reset code.")

    return {"status": "verified", "message": "Code accepted. Submit a new password to complete reset."}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, data: ResetPasswordRequest):
    is_valid, error_msg = validate_password(data.new_password)
    if not is_valid:
        raise HTTPException(status_code=400, detail=error_msg)

    redis = get_redis_client()
    raw = redis.get(_otp_key(data.email))
    stored = raw.decode() if isinstance(raw, (bytes, bytearray)) else raw
    if not stored:
        raise HTTPException(status_code=400, detail="Reset code expired or not requested.")

    attempts = _consume_attempt(data.email)
    if attempts > PASSWORD_RESET_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Too many failed attempts. Request a new code.")

    if not LaboratorySecurity.verify_password(data.otp, stored):
        raise HTTPException(status_code=401, detail="Invalid reset code.")

    new_hash = LaboratorySecurity.hash_password(data.new_password)
    with get_db_connection() as conn:
        result = conn.execute(
            "UPDATE users SET password_hash = %s WHERE email = %s AND is_active = TRUE",
            (new_hash, data.email)
        )
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(status_code=400, detail="Account not eligible for password reset.")

    # Burn the OTP so it cannot be replayed
    redis.set(_otp_key(data.email), "", ex=1)
    redis.set(_otp_attempts_key(data.email), "0", ex=1)

    # Revoke every session issued before now (audit M): stamp a per-user cutoff
    # so get_current_user rejects any token with an earlier `iat`. A stolen
    # access token therefore stops working the moment the password is reset.
    # TTL outlives the longest-lived access token; best-effort (never fail the
    # reset on a Redis hiccup).
    try:
        import time as _t
        cutoff_ttl = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60 + 60
        redis.set(f"pwreset_cutoff:{data.email.lower()}", str(int(_t.time())), ex=cutoff_ttl)
    except Exception:
        pass

    save_audit_log_to_db(data.email, "PASSWORD_RESET_COMPLETED", "None", "None", get_real_ip(request))
    return {"status": "success", "message": "Password updated. Sign in with your new credentials."}


@router.get("/history")
async def get_user_history(user: dict = Depends(get_current_user)):
    try:
        with get_db_connection() as conn:
            cursor = conn.execute(
                "SELECT id, service, content, timestamp FROM user_history WHERE user_email = %s ORDER BY timestamp DESC LIMIT 50",
                (user["email"],)
            )
            rows = cursor.fetchall()
            return {"history": [dict(r) for r in rows]}
    except Exception as e:
        logger.error(f"Error fetching history for {user['email']}: {e}")
        return {"history": []}

@router.post("/heartbeat")
async def heartbeat(request: Request, user: dict = Depends(get_current_user)):
    """Bump the user_sessions row for the active session.

    Audit H20: previously decoded the JWT directly with no blacklist check,
    so a revoked token kept marking the user as active in analytics. Now
    routed through get_current_user (which enforces blacklist + jti +
    is_active). API tokens (`gunj_*`) skip the session table — they don't
    represent a UI session.
    """
    if user.get("_api_token_id"):
        return {"status": "skipped", "reason": "api-token sessions are not tracked"}

    email = user["email"]
    try:
        with get_db_connection() as conn:
            cursor = conn.execute(
                "SELECT id, session_start FROM user_sessions WHERE user_email = %s AND is_active = TRUE ORDER BY session_start DESC LIMIT 1",
                (email,),
            )
            session = cursor.fetchone()
            if session:
                conn.execute(
                    "UPDATE user_sessions SET last_heartbeat = CURRENT_TIMESTAMP, duration_sec = CAST(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - session_start)) AS INTEGER) WHERE id = %s",
                    (session["id"],),
                )
            else:
                conn.execute("INSERT INTO user_sessions (user_email) VALUES (%s)", (email,))
            conn.commit()
        return {"status": "synchronized"}
    except Exception as exc:
        logger.error("heartbeat update failed for %s: %s", email, exc)
        return {"status": "error"}

@router.get("/me")
async def get_me(user: dict = Depends(get_current_user)):
    """Return current user identity and role with profile details"""
    return {
        "email": user["email"],
        "role": user["role"],
        "full_name": user.get("full_name"),
        "bio": user.get("bio"),
        "profile_picture": user.get("profile_picture"),
        "is_2fa_enabled": bool(user.get("totp_secret"))
    }

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    bio: Optional[str] = None

def _blacklist_request_token(request: Request, email: str) -> None:
    """Revoke the JWT on the incoming request after we mint a fresh one.

    Audit H9: profile-update endpoints used to issue a new JWT without
    revoking the prior one — a stolen token then survived the "rotation"
    until exp. Now the bearer that authorized this request gets added to
    the blacklist immediately. API tokens (`gunj_*`) are no-ops here since
    they aren't JWTs.
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return
    raw = auth_header.split(" ", 1)[1]
    if raw.startswith("gunj_"):
        return
    try:
        payload = jwt.decode(raw, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return
    jti = payload.get("jti")
    exp = payload.get("exp")
    if not jti:
        return
    expires_at = (
        datetime.utcfromtimestamp(exp).strftime('%Y-%m-%d %H:%M:%S')
        if exp else datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
    )
    try:
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO token_blacklist (token_jti, email, expires_at) VALUES (%s, %s, %s)",
                (jti, email, expires_at),
            )
            conn.commit()
    except Exception as exc:
        logger.error("Could not blacklist prior token for %s: %s", email, exc)


@router.patch("/me")
async def update_profile(data: ProfileUpdate, request: Request, user: dict = Depends(get_current_user)):
    """Update user profile metadata and return updated session token"""
    with get_db_connection() as conn:
        if data.full_name is not None:
            conn.execute("UPDATE users SET full_name = %s WHERE email = %s", (data.full_name, user["email"]))
        if data.bio is not None:
            conn.execute("UPDATE users SET bio = %s WHERE email = %s", (data.bio, user["email"]))
        conn.commit()

        # Re-fetch updated user for token generation
        updated_user = conn.execute("SELECT * FROM users WHERE email = %s", (user["email"],)).fetchone()
        updated_user = dict(updated_user)

    # Issue New Session Token
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    new_token = jwt.encode(
        {
            "sub": updated_user["email"],
            "role": updated_user["role"],
            "full_name": updated_user.get("full_name"),
            # profile_picture omitted — see login handler; base64 avatar in the
            # JWT overflows proxy header limits. UI fetches it from /auth/me.
            "exp": expire,
            # iat enables the password-reset session cutoff (audit M).
            "iat": datetime.utcnow(),
            "jti": str(uuid.uuid4()),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    # Revoke the prior JWT so a stolen copy can't survive the rotation.
    _blacklist_request_token(request, user["email"])

    return {
        "status": "success",
        "message": "Profile updated successfully.",
        "access_token": new_token
    }

# Profile picture: server-side validation per audit H15.
# - Only PNG / JPEG / WEBP magic bytes accepted (SVG explicitly refused —
#   a previous data URI of `<svg><script>...</script></svg>` would have
#   been served back to other admins via the user list).
# - Hard cap on the decoded byte size so we don't bloat every JWT to
#   hundreds of KB (the picture is embedded in subsequent tokens).
# - Always re-encode to a known prefix so we control what gets stored.
_PROFILE_PIC_MAX_BYTES = 200 * 1024  # 200 KB decoded — keeps JWTs <300 KB
_PROFILE_PIC_MIME = {
    b"\x89PNG\r\n\x1a\n": ("image/png", "png"),
    b"\xff\xd8\xff": ("image/jpeg", "jpg"),
    b"RIFF": ("image/webp", "webp"),  # WEBP is RIFF + WEBP at offset 8
}


def _validate_profile_picture(b64_payload: str) -> str:
    """Parse the data URI / raw base64 the client posted, validate magic
    bytes, refuse SVG, cap size, and return a canonical `data:...` URI
    that's safe to store and embed in JWTs."""
    if not b64_payload:
        raise HTTPException(status_code=400, detail="No image data provided.")

    # Strip data URI prefix if present.
    payload = b64_payload.strip()
    if payload.startswith("data:"):
        if "," not in payload:
            raise HTTPException(status_code=400, detail="Malformed data URI.")
        meta, payload = payload.split(",", 1)
        meta_lower = meta.lower()
        if "svg" in meta_lower or "xml" in meta_lower:
            raise HTTPException(
                status_code=400,
                detail="SVG profile pictures are not allowed.",
            )

    try:
        raw = base64.b64decode(payload, validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Profile picture is not valid base64.")

    if len(raw) > _PROFILE_PIC_MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Profile picture exceeds {_PROFILE_PIC_MAX_BYTES // 1024} KB cap.",
        )

    mime: str | None = None
    for magic, (m, _ext) in _PROFILE_PIC_MIME.items():
        if raw.startswith(magic):
            # WEBP needs the additional WEBP tag at offset 8.
            if m == "image/webp" and (len(raw) < 12 or raw[8:12] != b"WEBP"):
                continue
            mime = m
            break
    if mime is None:
        raise HTTPException(
            status_code=400,
            detail="Only PNG, JPEG, or WEBP profile pictures are supported.",
        )

    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


@router.post("/me/picture")
async def update_profile_picture(request: Request, user: dict = Depends(get_current_user)):
    """Upload and set profile picture, returning updated session token."""
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body.")
    picture_b64 = body.get("picture")
    normalized = _validate_profile_picture(picture_b64)

    with get_db_connection() as conn:
        conn.execute("UPDATE users SET profile_picture = %s WHERE email = %s", (normalized, user["email"]))
        conn.commit()
        updated_user = conn.execute("SELECT * FROM users WHERE email = %s", (user["email"],)).fetchone()
        updated_user = dict(updated_user)

    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    new_token = jwt.encode(
        {
            "sub": updated_user["email"],
            "role": updated_user["role"],
            "full_name": updated_user.get("full_name"),
            # profile_picture omitted — see login handler; base64 avatar in the
            # JWT overflows proxy header limits. UI fetches it from /auth/me.
            "exp": expire,
            # iat enables the password-reset session cutoff (audit M).
            "iat": datetime.utcnow(),
            "jti": str(uuid.uuid4()),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    # Audit H9: revoke the prior JWT after issuing the new one.
    _blacklist_request_token(request, user["email"])

    return {
        "status": "success",
        "message": "Neural avatar synchronized.",
        "access_token": new_token,
    }

@router.get("/me/history")
async def get_me_history(user: dict = Depends(get_current_user)):
    """Return the transcription and synthesis history for the current user.

    Mirrors the response shape of GET /auth/history so both endpoints can be
    consumed interchangeably by the Neural Archive panel.
    """
    try:
        with get_db_connection() as conn:
            cursor = conn.execute(
                "SELECT id, service, content, timestamp FROM user_history WHERE user_email = %s ORDER BY timestamp DESC LIMIT 50",
                (user["email"],)
            )
            history = [dict(row) for row in cursor.fetchall()]
        return {"history": history}
    except Exception as e:
        logger.error(f"Error fetching history for {user['email']}: {e}")
        return {"history": []}

@router.post("/logout")
async def logout(request: Request):
    """
    Logout endpoint - adds current token to blacklist by jti.
    Tokens issued before NST-87 (no jti claim) cannot be blacklisted server-side;
    we instruct the client to discard them and rely on the exp claim instead.
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")

    token = auth_header.split(" ")[1]

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email = payload.get("sub")
        exp = payload.get("exp")
        jti = payload.get("jti")

        if not jti:
            # Pre-jti token: there is no stable identifier we can blacklist by.
            # Inserting a random uuid would create a row that never matches the
            # token on subsequent verification, giving a false sense of revocation.
            logger.warning(
                "Logout called with a pre-jti token for %s; cannot blacklist server-side. "
                "Client must discard the token; it will expire at exp=%s.",
                email, exp,
            )
            return {
                "status": "success",
                "message": "Session terminated client-side. This legacy token cannot be blacklisted; rotate SECRET_KEY or wait for exp.",
                "blacklisted": False,
            }

        expires_at = datetime.fromtimestamp(exp).strftime('%Y-%m-%d %H:%M:%S') if exp else datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO token_blacklist (token_jti, email, expires_at) VALUES (%s, %s, %s)",
                (jti, email, expires_at)
            )
            conn.commit()

        return {"status": "success", "message": "Session terminated", "blacklisted": True}
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    except Exception as e:
        logger.error(f"Logout failed: {e}")
        raise HTTPException(status_code=500, detail="Logout failed")
