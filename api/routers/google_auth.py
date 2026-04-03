from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.responses import RedirectResponse
import httpx
from api.utils.config import settings
from api.utils.security import LaboratorySecurity
from api.routers.admin import get_db_connection, get_current_user
from urllib.parse import urlencode
from datetime import datetime, timedelta
from jose import jwt
import logging

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Google Auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

@router.get("/google/login")
async def google_login():
    """Redirect user to Google OAuth consent screen"""
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED, 
            detail="Google OAuth is not configured on this laboratory server. Please use standard credentials."
        )
        
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
    }
    url = f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
    return RedirectResponse(url)

@router.get("/google/callback")
async def google_callback(code: str):
    """Handle Google OAuth callback, create/find user, return JWT"""
    try:
        async with httpx.AsyncClient() as client:
            token_response = await client.post(GOOGLE_TOKEN_URL, data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            })
            token_data = token_response.json()
            if "error" in token_data:
                raise HTTPException(status_code=400, detail=token_data["error"])

            userinfo_response = await client.get(
                GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {token_data['access_token']}"}
            )
            google_user = userinfo_response.json()

        email = google_user["email"]
        name = google_user.get("name", "")
        picture = google_user.get("picture", "")

        # Automatic role assignment based on domain
        is_internal = email.endswith("@arclogi.com")
        
        with get_db_connection() as conn:
            user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            
            if not user:
                if not is_internal:
                    logger.warning(f"Unauthorized laboratory access attempt: {email}")
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN, 
                        detail="Not authorized. This laboratory requires an @arclogi.com identity for automatic registration."
                    )
                
                # Internal user, auto-register
                assigned_role = "staff"
                # Need to use a dummy password hash since it's NOT NULL in the current schema
                dummy_hash = LaboratorySecurity.hash_password("GoogleOAuth1!")
                cursor = conn.execute(
                    "INSERT INTO users (email, password_hash, role, is_active, auth_provider, full_name, profile_picture) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (email, dummy_hash, assigned_role, 1, "google", name, picture)
                )
                user_id = cursor.lastrowid
                conn.commit()
                role = assigned_role
            else:
                user_id = user["id"]
                role = user["role"]
                # Update metadata if changed
                conn.execute(
                    "UPDATE users SET full_name = ?, profile_picture = ?, auth_provider = 'google' WHERE id = ?",
                    (name, picture, user_id)
                )
                conn.commit()

        access_token = create_access_token({
            "sub": email,
            "id": user_id,
            "role": role,
            "full_name": name,
            "profile_picture": picture,
            "auth_provider": "google"
        })

        frontend_url = f"{settings.FRONTEND_URL}/auth/callback?token={access_token}&role={role}"
        return RedirectResponse(frontend_url)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Google OAuth failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Google OAuth failed: {str(e)}")

@router.get("/me")
async def get_current_user_info(current_user=Depends(get_current_user)):
    """Return current user info including role/position"""
    # Decoding token for extra fields if not in db representation
    # This expects current_user from get_current_user, which returns the db row (dict)
    # However we added name/picture to the token in oauth but they might not be in db yet.
    return {
        "id": current_user["id"],
        "email": current_user["email"],
        "role": current_user["role"],
        "position": current_user["role"], # surface role as position in UI
        # We will retrieve these securely in real time if schema had it, but default here
        "auth_provider": current_user.get("auth_provider", "local"),
        "full_name": current_user.get("full_name", current_user["email"]),
        "profile_picture": current_user.get("profile_picture", ""),
    }