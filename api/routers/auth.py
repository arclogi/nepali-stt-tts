from fastapi import APIRouter, HTTPException, Request, status, Depends
from pydantic import BaseModel, EmailStr
from api.utils.config import settings
from api.utils.security import LaboratorySecurity
from api.routers.admin import get_db_connection, get_real_ip, save_audit_log_to_db, limiter, get_current_user
from datetime import datetime, timedelta
from jose import jwt, JWTError
import pyotp
import qrcode
import io
import base64
import re
import logging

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
    email: EmailStr
    password: str

class Verify2FA(BaseModel):
    email: EmailStr
    token: str

@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, data: UserLogin):
    with get_db_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = ?", (data.email,)).fetchone()

    if not user:
        raise HTTPException(status_code=401, detail="Invalid laboratory credentials")

    if LaboratorySecurity.verify_password(data.password, user["password_hash"]):
        # Do not issue token yet, require 2FA
        return {
            "status": "pending_2fa",
            "message": "Step 1 verified. Provide 2FA token."
        }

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
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (data.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Identity already registered")

        # Determine Role based on domain
        role = 'staff' if data.email.endswith('@arclogi.com') else 'user'

        # Create user with assigned role
        hashed_pw = LaboratorySecurity.hash_password(data.password)
        # Generate 2FA Secret
        totp_secret = pyotp.random_base32()

        conn.execute(
            "INSERT INTO users (email, password_hash, role, totp_secret, is_active) VALUES (?, ?, ?, ?, ?)",
            (data.email, hashed_pw, role, totp_secret, 1)
        )
        conn.commit()

    # Generate QR Code for 2FA (outside DB transaction)
    totp_uri = pyotp.totp.TOTP(totp_secret).provisioning_uri(name=data.email, issuer_name="ArcLogi Lab")
    img = qrcode.make(totp_uri)
    buffered = io.BytesIO()
    img.save(buffered, format="PNG")
    qr_b64 = base64.b64encode(buffered.getvalue()).decode()

    save_audit_log_to_db("system", "USER_SIGNUP", "None", data.email, get_real_ip(request))

    return {
        "status": "success",
        "message": "Identity established. Configure 2FA immediately.",
        "qr_code": f"data:image/png;base64,{qr_b64}",
        "manual_secret": totp_secret
    }

@router.post("/verify-2fa")
@limiter.limit("5/minute")
async def verify_2fa(request: Request, data: Verify2FA):
    with get_db_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = ?", (data.email,)).fetchone()

    if not user:
        raise HTTPException(status_code=404, detail="Identity not found")

    if not user["totp_secret"]:
        raise HTTPException(status_code=400, detail="2FA not established for this identity. Reset required.")

    totp = pyotp.TOTP(user["totp_secret"])
    if not totp.verify(data.token):
        raise HTTPException(status_code=401, detail="Invalid 2FA token")

    # Issue Session Token
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = jwt.encode(
        {"sub": user["email"], "role": user["role"], "exp": expire}, 
        settings.SECRET_KEY, 
        algorithm=settings.ALGORITHM
    )

    return {"status": "success", "access_token": token, "role": user["role"]}

@router.post("/heartbeat")
async def heartbeat(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header: return {"status": "ignored"}
    try:
        token = auth_header.split(" ")[1]
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email = payload.get("sub")
        with get_db_connection() as conn:
            cursor = conn.execute(
                "SELECT id, session_start FROM user_sessions WHERE user_email = ? AND is_active = 1 ORDER BY session_start DESC LIMIT 1",
                (email,)
            )
            session = cursor.fetchone()
            if session:
                conn.execute(
                    "UPDATE user_sessions SET last_heartbeat = CURRENT_TIMESTAMP, duration_sec = CAST((julianday('now') - julianday(session_start)) * 86400 AS INTEGER) WHERE id = ?",
                    (session["id"],)
                )
            else:
                conn.execute("INSERT INTO user_sessions (user_email) VALUES (?)", (email,))
            conn.commit()
        return {"status": "synchronized"}
    except Exception:
        return {"status": "error"}

@router.get("/me")
async def get_me(user: dict = Depends(get_current_user)):
    """Return current user identity and role"""
    return {
        "email": user["email"],
        "role": user["role"],
        "name": user.get("name", ""),
        "picture": user.get("picture", "")
    }

@router.post("/logout")
async def logout(request: Request):
    """
    Logout endpoint - adds current token to blacklist.
    Requires valid Bearer token.
    """
    import uuid
    
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    token = auth_header.split(" ")[1]
    
    try:
        # Decode token to get expiration and user
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email = payload.get("sub")
        exp = payload.get("exp")
        
        # Generate JTI (unique token identifier) if not present
        jti = payload.get("jti", str(uuid.uuid4()))
        
        # Add to blacklist
        expires_at = datetime.fromtimestamp(exp).strftime('%Y-%m-%d %H:%M:%S') if exp else datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
        with get_db_connection() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO token_blacklist (token_jti, email, expires_at) VALUES (?, ?, ?)",
                (jti, email, expires_at)
            )
            conn.commit()
        
        return {"status": "success", "message": "Session terminated"}
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    except Exception as e:
        logger.error(f"Logout failed: {e}")
        raise HTTPException(status_code=500, detail="Logout failed")
