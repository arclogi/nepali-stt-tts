import os
import base64
import hashlib
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from jose import jwt, JWTError
from api.utils.config import settings
from api.utils.db import get_db_connection

class LaboratorySecurity:
    ITERATIONS = 100000
    SALT_SIZE = 16

    @staticmethod
    def hash_password(password: str) -> str:
        salt = os.urandom(LaboratorySecurity.SALT_SIZE)
        kdf = PBKDF2HMAC(
            algorithm=hashes.SHA256(),
            length=32,
            salt=salt,
            iterations=LaboratorySecurity.ITERATIONS,
        )
        key = kdf.derive(password.encode())
        return f"{base64.b64encode(salt).decode()}:{base64.b64encode(key).decode()}"

    @staticmethod
    def verify_password(password: str, stored_hash: str) -> bool:
        try:
            if ":" not in stored_hash:
                # Legacy fallback
                return hashlib.sha256(password.encode()).hexdigest() == stored_hash
            
            salt_b64, key_b64 = stored_hash.split(":")
            salt = base64.b64decode(salt_b64)
            stored_key = base64.b64decode(key_b64)
            
            kdf = PBKDF2HMAC(
                algorithm=hashes.SHA256(),
                length=32,
                salt=salt,
                iterations=LaboratorySecurity.ITERATIONS,
            )
            kdf.verify(password.encode(), stored_key)
            return True
        except Exception:
            return False

    @staticmethod
    def is_token_blacklisted(token: str) -> bool:
        """Check if a token has been revoked.

        Fails CLOSED: any unexpected exception (DB pool exhausted, busy_timeout
        exceeded, SQLite I/O error) is treated as "blacklisted". Previously
        this returned False on any error, which silently re-validated revoked
        tokens whenever the DB hiccupped (see audit finding C8).

        Returns True for "definitely revoked OR we can't prove otherwise".
        Returns False only when the JWT is properly verified, decoded, and
        the blacklist lookup returned no row.
        """
        try:
            # Use a strict decode (signature + exp) — if the JWT is malformed
            # or expired, downstream get_current_user will reject it anyway,
            # but treating malformed tokens as "blacklisted" here is safe and
            # blocks decode-error oracles.
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        except JWTError:
            return True

        jti = payload.get("jti")
        if not jti:
            # Pre-jti tokens cannot be revoked server-side. Audit finding H10:
            # treat them as already-revoked so they're rejected.
            return True

        try:
            with get_db_connection() as conn:
                result = conn.execute(
                    "SELECT 1 FROM token_blacklist WHERE token_jti = %s",
                    (jti,),
                ).fetchone()
            return bool(result)
        except Exception:
            # DB-level failure → fail closed.
            return True
