from fastapi import APIRouter, HTTPException, Request, Depends, status
from pydantic import BaseModel
from api.utils.config import settings
from api.utils.security import LaboratorySecurity
from jose import jwt, JWTError
from slowapi import Limiter
from slowapi.util import get_remote_address
from typing import List, Optional, Union
from datetime import datetime, timedelta
import time as _time
import uuid

router = APIRouter()

from api.utils.db import get_db_connection

def governance_key_func(request: Request):
    # Only return an IP if rate limiting is enabled in governance
    try:
        settings = load_system_settings()
        if not settings.get("rate_limiting_enabled", True):
            return None  # Bypasses limiter
    except Exception:
        pass  # If settings load fails, still allow request
    # Key on the REAL client IP (audit medium). Behind nginx/Cloudflare the TCP
    # peer is always the proxy, so get_remote_address() bucketed every user into
    # one limiter key — turning per-IP login/signup limits into a global lockout
    # and removing per-client brute-force protection. get_real_ip honours XFF
    # only from trusted proxies, so it can't be spoofed by the client.
    return get_real_ip(request) or get_remote_address(request)

limiter = Limiter(key_func=governance_key_func)

# No in-memory cache to prevent distributed state issues across multiple uvicorn workers.
# SQLite is fast enough for direct querying on these tiny settings tables.


_BOOL_KEYS = {
    "asr_enabled", "tts_enabled", "maintenance_mode",
    "rate_limiting_enabled", "ip_blocking_enabled", "file_validation_enabled",
}
_INT_KEYS = {
    "asr_max_file_size_mb", "asr_max_duration_seconds",
    "tts_max_chars", "tts_max_words",
}


def load_system_settings():
    """Return all governance toggles + resource caps with safe defaults.

    Defaults sized for the 8 vCPU / 31 GB VM with Celery worker concurrency=2.
    Numeric caps are tunable from the admin panel via /admin/settings/update.
    """
    defaults = {
        # Engine + governance toggles
        "asr_enabled": True,
        "tts_enabled": True,
        "maintenance_mode": False,
        "rate_limiting_enabled": True,
        "ip_blocking_enabled": True,
        "file_validation_enabled": True,
        # Resource caps (multi-tenant safe; adjust if VM scales)
        "asr_max_file_size_mb": 10,        # ~5 min 16 kHz mono WAV; mp3 ~10 min
        "asr_max_duration_seconds": 180,    # hard cap on decoded audio length
        "tts_max_chars": 2000,
        "tts_max_words": 350,
    }

    try:
        with get_db_connection() as conn:
            rows = conn.execute("SELECT key, value FROM system_settings").fetchall()
            db_settings = {row["key"]: row["value"] for row in rows}

        for k, v in db_settings.items():
            if k in _BOOL_KEYS:
                if isinstance(v, str):
                    if v.lower() == "true":
                        defaults[k] = True
                    elif v.lower() == "false":
                        defaults[k] = False
                else:
                    defaults[k] = bool(v)
            elif k in _INT_KEYS:
                try:
                    defaults[k] = int(v)
                except (TypeError, ValueError):
                    pass  # keep default

        return defaults
    except Exception as e:
        print(f"Settings Load Error: {e}")
        return defaults

def update_setting_in_db(key: str, value: Union[str, bool, int, float]):
    with get_db_connection() as conn:
        cursor = conn.cursor()
        val_str = str(value).lower() if isinstance(value, bool) else str(value)
        cursor.execute(
            "INSERT OR REPLACE INTO system_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
            (key, val_str)
        )
        conn.commit()

def save_audit_log_to_db(admin_id, action, old_val, new_val, ip):
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO audit_logs (admin_id, action, old_value, new_value, ip_address) VALUES (%s, %s, %s, %s, %s)",
            (admin_id, action, str(old_val), str(new_val), ip)
        )
        conn.commit()

import ipaddress as _ipaddress


def _trusted_proxies():
    """Parse TRUSTED_PROXY_IPS settings into a list of network objects.

    Cached on the function so we don't re-parse per request.
    """
    cached = getattr(_trusted_proxies, "_cache", None)
    cached_raw = getattr(_trusted_proxies, "_raw", None)
    raw = settings.TRUSTED_PROXY_IPS or ""
    if cached is not None and cached_raw == raw:
        return cached
    nets = []
    for token in raw.split(","):
        token = token.strip()
        if not token:
            continue
        try:
            nets.append(_ipaddress.ip_network(token, strict=False))
        except ValueError:
            continue
    _trusted_proxies._cache = nets
    _trusted_proxies._raw = raw
    return nets


def _normalize_ip(raw: str) -> str:
    """Return canonical compressed form so IPv6 comparisons are reliable.

    For example, `::ffff:1.2.3.4`, `0:0:0:0:0:ffff:0102:0304`, and
    `[::ffff:1.2.3.4]` all collapse to the same string. See audit H19.
    """
    if not raw:
        return raw
    cleaned = raw.strip().strip("[]")
    try:
        return _ipaddress.ip_address(cleaned).compressed
    except ValueError:
        return cleaned


def _direct_peer(request: Request) -> str:
    """The TCP-level source IP. The only thing we can trust unconditionally."""
    try:
        return request.client.host or ""
    except AttributeError:
        return ""


def _peer_is_trusted_proxy(peer_ip: str) -> bool:
    if not peer_ip:
        return False
    try:
        addr = _ipaddress.ip_address(peer_ip)
    except ValueError:
        return False
    return any(addr in n for n in _trusted_proxies())


def get_real_ip(request: Request) -> str:
    """Resolve the originating client IP.

    Only honour X-Forwarded-For when the request came from a configured
    trusted proxy (nginx, the Docker network bridge, your load balancer);
    otherwise we trust only the TCP peer. Inside the XFF chain we take the
    rightmost hop appended by our trusted proxy — the leftmost entry is
    fully under the original client's control. See audit findings C1 + H19.
    """
    peer = _direct_peer(request)
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded and _peer_is_trusted_proxy(peer):
        # The rightmost entry was set by our trusted proxy (it knows the IP
        # the request came in on). Walking right-to-left, skip any entries
        # that themselves resolve to another trusted-proxy IP, and stop at
        # the first hop we don't control. That's the real client.
        hops = [_normalize_ip(h) for h in forwarded.split(",") if h.strip()]
        for hop in reversed(hops):
            if not _peer_is_trusted_proxy(hop):
                return hop
        # Whole chain is trusted-internal; fall back to the leftmost entry.
        if hops:
            return hops[0]
    return _normalize_ip(peer)

# --- Auth Dependencies ---
async def get_current_user(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")

    token = auth_header.split(" ")[1]

    # `gunj_<service>_<secret>` is a user-minted API key (see NST-107). It
    # bypasses the JWT path entirely — the row in api_tokens IS the auth
    # record. Quota is debited atomically here so callers don't have to
    # remember to do it from every endpoint.
    if token.startswith("gunj_"):
        return _resolve_api_token(token)

    # `is_token_blacklisted` now performs strict JWT verify itself and fails
    # closed on any error (audit C8). Pre-jti tokens are rejected here too
    # (audit H10) — they cannot be revoked server-side, so the only safe
    # default is to refuse them and force a fresh login.
    if LaboratorySecurity.is_token_blacklisted(token):
        raise HTTPException(status_code=401, detail="Session revoked or expired. Please login again.")

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        if not payload.get("jti"):
            # Defense in depth: blacklist check already rejects, but make the
            # invariant explicit here too.
            raise HTTPException(status_code=401, detail="Session token missing jti; please login again.")

        with get_db_connection() as conn:
            user = conn.execute("SELECT * FROM users WHERE email = %s", (email,)).fetchone()

        if user is None or not user["is_active"]:
            raise HTTPException(status_code=401, detail="User inactive or not found")

        # Password-reset session cutoff (audit M): a reset stamps a per-user
        # cutoff in Redis; any token whose `iat` predates it is rejected, so a
        # reset kicks out previously-issued (possibly stolen) sessions. Fail
        # OPEN on any Redis error so a broker hiccup can never lock everyone
        # out, and only enforce for tokens that carry an `iat` (older tokens
        # lack it and simply expire on their own).
        try:
            iat = payload.get("iat")
            if iat is not None:
                from api.utils.redis_client import get_redis_client
                raw_cut = get_redis_client().get(f"pwreset_cutoff:{email.lower()}")
                if raw_cut is not None:
                    cutoff = int(raw_cut.decode() if isinstance(raw_cut, (bytes, bytearray)) else raw_cut)
                    if int(iat) < cutoff:
                        raise HTTPException(
                            status_code=401,
                            detail="Session ended by a password change. Please sign in again.",
                        )
        except HTTPException:
            raise
        except Exception:
            pass  # fail open — never break auth on a Redis/parse error

        return dict(user)
    except JWTError:
        raise HTTPException(status_code=401, detail="Session expired")


def _resolve_api_token(token: str) -> dict:
    """Validate a `gunj_*` API token and load the owning user.

    NOTE (NST-107 fix): this function does NOT debit quota anymore.
    Previously every call (status polls, /tokens/billing, /heartbeat,
    every middleware traversal) burned one unit, which silently drained
    customer tokens on routes that aren't inference. Quota debit moved
    to `consume_api_token_quota()` which is now called explicitly by
    the three inference submit endpoints only.

    Returns a synthetic user dict shaped like a row from the users table
    so downstream code (asr / tts / admin) can treat both auth paths
    uniformly. Extra `_api_token_*` fields let service-specific routes
    enforce the per-token service binding without re-parsing the token
    string.

    Hardened per audit H2 / H16:
      - All "rejected" reasons collapse to a single generic 401 message
        to avoid leaking which state (invalid, revoked, expired) a hash
        was in.
      - Timezone-aware UTC comparison (audit M12).
    """
    import hashlib as _hashlib
    from datetime import datetime as _dt, timezone as _tz

    generic_unauth = HTTPException(status_code=401, detail="Invalid or expired API token.")

    token_hash = _hashlib.sha256(token.encode("utf-8")).hexdigest()
    now_utc = _dt.now(_tz.utc)

    with get_db_connection() as conn:
        row = conn.execute(
            "SELECT * FROM api_tokens WHERE token_hash = %s",
            (token_hash,),
        ).fetchone()

        if row is None:
            raise generic_unauth

        t = dict(row)
        if t["revoked"]:
            raise generic_unauth

        try:
            expires_raw = t.get("expires_at")
            if expires_raw is None:
                raise generic_unauth
            expires = _dt.fromisoformat(str(expires_raw))
            if expires.tzinfo is None:
                expires = expires.replace(tzinfo=_tz.utc)
            if expires < now_utc:
                raise generic_unauth
        except (ValueError, TypeError):
            raise generic_unauth

        # We do NOT check `quota_used >= quota_total` here. The check is
        # part of `consume_api_token_quota()` which runs inside the submit
        # handlers — see the docstring above for why.

        user_row = conn.execute(
            "SELECT * FROM users WHERE email = %s", (t["user_email"],)
        ).fetchone()

    if user_row is None or not user_row["is_active"]:
        raise generic_unauth

    user = dict(user_row)
    user["_api_token_id"] = t["id"]
    user["_api_token_service"] = t["service"]
    user["_api_token_name"] = t["name"]
    return user


def consume_api_token_quota(token_id: int) -> None:
    """Atomically charge one unit of quota for the given API token.

    Called by the ASR/TTS submit endpoints (and /asr/export-srt) — the
    only routes that should count toward an API token's billing quota.
    Race-safe: the UPDATE only succeeds if `quota_used < quota_total`
    AND the row is still un-revoked, so two concurrent calls cannot
    overspend.

    Raises 429 when quota is exhausted, 401 if the row was revoked
    between resolve and consume.
    """
    from datetime import datetime as _dt, timezone as _tz

    now_iso = _dt.now(_tz.utc).replace(microsecond=0).isoformat()
    with get_db_connection() as conn:
        cur = conn.execute(
            """
            UPDATE api_tokens
               SET quota_used   = quota_used + 1,
                   last_used_at = %s
             WHERE id = %s
               AND quota_used < quota_total
               AND revoked = FALSE
            """,
            (now_iso, token_id),
        )
        conn.commit()
        if cur.rowcount != 1:
            # Either revoked mid-request or quota exhausted. We need one
            # more SELECT to decide which response to surface.
            row = conn.execute(
                "SELECT quota_used, quota_total, revoked FROM api_tokens WHERE id = %s",
                (token_id,),
            ).fetchone()
            if row is None or row["revoked"]:
                raise HTTPException(status_code=401, detail="API token revoked.")
            raise HTTPException(status_code=429, detail="API token quota exhausted.")


def refund_api_token_quota(token_id: int) -> None:
    """Return one unit of quota to an API token after a downstream failure.

    Mirror of :func:`consume_api_token_quota` for the refund path (engine error
    in the worker). Floors ``quota_used`` at 0 and is best-effort — a failed
    refund logs and returns rather than crashing the worker task.
    """
    import logging as _logging
    try:
        with get_db_connection() as conn:
            conn.execute(
                "UPDATE api_tokens SET quota_used = MAX(quota_used - 1, 0) WHERE id = %s",
                (token_id,),
            )
            conn.commit()
    except Exception as exc:
        _logging.getLogger(__name__).error("api token quota refund failed for %s: %s", token_id, exc)

def check_role(required_roles: List[str]):
    async def role_checker(user: dict = Depends(get_current_user)):
        # Audit H1: API tokens (`gunj_*`) are scoped to ASR / TTS inference.
        # They should never be accepted on admin / training / mlops routes
        # even if the owning user happens to be super_admin — a leaked key
        # otherwise grants full admin powers. The asr/tts routers check
        # the service scope themselves and *do* allow API tokens.
        if user.get("_api_token_id") is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="API tokens cannot access administrative endpoints. Use a session login.",
            )

        # super_admin always has access to everything
        if user["role"] == "super_admin":
            return user

        if user["role"] not in required_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient laboratory clearance. This operation requires higher authorization.",
            )
        return user
    return role_checker

# --- Models ---
class LoginRequest(BaseModel):
    email: str
    password: str

class SettingsUpdate(BaseModel):
    key: str
    value: str | bool

class UserCreate(BaseModel):
    email: str
    password: str
    role: str = "staff"


class RoleChange(BaseModel):
    """Audit C6: role used to arrive as a query string parameter, which made
    /users/{id}/role trivially CSRF-able via a cross-origin POST. Now bound
    to a JSON body so accidental browser navigation cannot trigger it."""
    role: str


class TierChange(BaseModel):
    """Body model for /users/{id}/tier — same hardening as RoleChange."""
    tier: str

class BlockIPRequest(BaseModel):
    ip: str
    reason: Optional[str] = "Manual restriction"

# --- Routes ---
@router.get("/blocked-ips", dependencies=[Depends(check_role(["super_admin", "researcher"]))])
async def list_blocked_ips():
    with get_db_connection() as conn:
        ips = conn.execute("SELECT * FROM blocked_ips ORDER BY blocked_at DESC").fetchall()
    return [dict(i) for i in ips]

@router.post("/blocked-ips", dependencies=[Depends(check_role(["super_admin"]))])
async def block_ip(data: BlockIPRequest, request: Request, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        conn.execute("INSERT INTO blocked_ips (ip, reason) VALUES (%s, %s) ON CONFLICT (ip) DO UPDATE SET reason = EXCLUDED.reason", (data.ip, data.reason))
        conn.commit()
    save_audit_log_to_db(user["email"], "BLOCK_IP", "None", data.ip, get_real_ip(request))
    return {"status": "restricted", "ip": data.ip}

@router.delete("/blocked-ips/{ip}", dependencies=[Depends(check_role(["super_admin"]))])
async def unblock_ip(ip: str, request: Request, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        conn.execute("DELETE FROM blocked_ips WHERE ip = %s", (ip,))
        conn.commit()
    save_audit_log_to_db(user["email"], "UNBLOCK_IP", ip, "None", get_real_ip(request))
    return {"status": "restored", "ip": ip}

@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, data: LoginRequest):
    with get_db_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = %s", (data.email,)).fetchone()

    if not row:
        raise HTTPException(status_code=401, detail="Invalid laboratory credentials")

    # sqlite3.Row does not implement .get(); convert to dict for safe lookups.
    user = dict(row)

    if LaboratorySecurity.verify_password(data.password, user["password_hash"]):
        # Check if 2FA is enabled
        if user.get("totp_secret"):
            return {
                "status": "pending_2fa",
                "message": "Step 1 verified. Provide 2FA token."
            }

        # Bypass 2FA if not established
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        token = jwt.encode(
            {
                "sub": user["email"],
                "role": user["role"],
                "full_name": user.get("full_name"),
                # profile_picture omitted: base64 avatar bloats the JWT past
                # proxy header limits (Cloudflare 520). UI reads /auth/me.
                "exp": expire,
                "jti": str(uuid.uuid4()),
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        return {"status": "success", "access_token": token, "role": user["role"]}

    raise HTTPException(status_code=401, detail="Invalid laboratory credentials")

@router.get("/settings", dependencies=[Depends(check_role(["super_admin", "researcher"]))])
async def get_settings():
    return load_system_settings()

@router.get("/settings/public")
async def get_public_settings():
    """Public settings consumed by Dashboard/Profile to render limits + status.
    Excludes sensitive governance flags (rate_limiting, ip_blocking, file_validation)."""
    s = load_system_settings()
    return {
        "asr_enabled": s.get("asr_enabled", True),
        "tts_enabled": s.get("tts_enabled", True),
        "maintenance_mode": s.get("maintenance_mode", False),
        "asr_max_file_size_mb": s.get("asr_max_file_size_mb", 10),
        "asr_max_duration_seconds": s.get("asr_max_duration_seconds", 180),
        "tts_max_chars": s.get("tts_max_chars", 2000),
        "tts_max_words": s.get("tts_max_words", 350),
    }

@router.post("/settings/update", dependencies=[Depends(check_role(["super_admin"]))])
async def update_settings(update: SettingsUpdate, request: Request, user: dict = Depends(get_current_user)):
    current_settings = load_system_settings()

    # Whitelist of valid governance keys (incl. resource caps)
    allowed_keys = [
        "asr_enabled", "tts_enabled", "maintenance_mode",
        "rate_limiting_enabled", "ip_blocking_enabled", "file_validation_enabled",
        "asr_max_file_size_mb", "asr_max_duration_seconds",
        "tts_max_chars", "tts_max_words"
    ]

    if update.key not in allowed_keys:
        raise HTTPException(status_code=404, detail="Governance key not recognized")
    
    old_val = current_settings.get(update.key, "N/A")
    update_setting_in_db(update.key, update.value)
    
    save_audit_log_to_db(
        admin_id=user["email"], 
        action=f"Update {update.key}", 
        old_val=old_val, 
        new_val=update.value, 
        ip=get_real_ip(request)
    )
    return {"message": "Setting synchronized"}

@router.get("/users", dependencies=[Depends(check_role(["super_admin", "researcher"]))])  # researcher = read-only
async def get_all_users():
    with get_db_connection() as conn:
        users = conn.execute("SELECT id, email, role, is_active, auth_provider, full_name, created_at FROM users").fetchall()
    return [{**dict(u), "is_active": bool(u["is_active"])} for u in users]

@router.post("/users/{user_id}/toggle", dependencies=[Depends(check_role(["super_admin"]))])
async def toggle_user_status(user_id: int, request: Request, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        target = conn.execute("SELECT is_active, email FROM users WHERE id = %s", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Identity not found")

        new_state = 0 if target["is_active"] else 1
        conn.execute("UPDATE users SET is_active = %s WHERE id = %s", (new_state, user_id))
        conn.commit()

    save_audit_log_to_db(user["email"], "TOGGLE_USER", target["email"], str(bool(new_state)), get_real_ip(request))
    return {"status": "success", "is_active": bool(new_state)}

@router.post("/users/{user_id}/role", dependencies=[Depends(check_role(["super_admin"]))])
async def change_user_role(user_id: int, data: RoleChange, request: Request, user: dict = Depends(get_current_user)):
    role = data.role
    if role not in ["super_admin", "model_trainer", "researcher", "staff", "user"]:
        raise HTTPException(status_code=400, detail="Invalid laboratory role")

    with get_db_connection() as conn:
        target = conn.execute("SELECT role, email FROM users WHERE id = %s", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Identity not found")

        # Refuse to demote the seeded default admin row regardless of count.
        # Combined with the last-super_admin guard below this prevents lockout
        # AND prevents someone with super_admin from stripping the canonical
        # support address (mirrors the client-side guard in Admin.tsx).
        if target["email"] == "admin@arclogi.com" and role != "super_admin":
            raise HTTPException(
                status_code=400,
                detail="The default super_admin cannot be demoted from this UI; rotate its credentials instead.",
            )

        # Refuse to demote the last remaining super_admin — prevents lockout.
        if target["role"] == "super_admin" and role != "super_admin":
            remaining = conn.execute(
                "SELECT COUNT(*) FROM users WHERE role = 'super_admin' AND is_active = TRUE AND id != %s",
                (user_id,)
            ).fetchone()[0]
            if remaining == 0:
                raise HTTPException(status_code=400, detail="Cannot demote the last active super_admin.")

        conn.execute("UPDATE users SET role = %s WHERE id = %s", (role, user_id))
        conn.commit()

    save_audit_log_to_db(user["email"], "CHANGE_ROLE", target["email"], role, get_real_ip(request))
    return {"status": "success", "role": role}


@router.post("/users/{user_id}/tier", dependencies=[Depends(check_role(["super_admin"]))])
async def change_user_tier(user_id: int, data: TierChange, request: Request, user: dict = Depends(get_current_user)):
    """Promote/demote a user between billing tiers.

    Free users can't mint API tokens; Builder/Scale/Enterprise can. This
    endpoint exists so the admin team can flip a customer's tier without
    DB surgery once a payment lands. Audit-logged like any other privileged
    mutation.
    """
    valid_tiers = {"free", "builder", "scale", "enterprise"}
    if data.tier not in valid_tiers:
        raise HTTPException(status_code=400, detail=f"Tier must be one of {sorted(valid_tiers)}.")

    with get_db_connection() as conn:
        target = conn.execute("SELECT email, tier FROM users WHERE id = %s", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Identity not found")
        old_tier = target["tier"]
        if old_tier == data.tier:
            return {"status": "noop", "tier": data.tier}
        conn.execute("UPDATE users SET tier = %s WHERE id = %s", (data.tier, user_id))
        conn.commit()

    save_audit_log_to_db(user["email"], "CHANGE_TIER", f"{target['email']}:{old_tier}", data.tier, get_real_ip(request))
    return {"status": "success", "tier": data.tier}

@router.post("/users", dependencies=[Depends(check_role(["super_admin"]))])
async def create_user(data: UserCreate, request: Request, user: dict = Depends(get_current_user)):
    from api.utils.security import LaboratorySecurity
    
    with get_db_connection() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = %s", (data.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Identity already exists in registry.")
            
        hashed_pw = LaboratorySecurity.hash_password(data.password)
        # 2FA NOT enabled by default
        totp_secret = None

        conn.execute(
            "INSERT INTO users (email, password_hash, role, totp_secret, is_active, full_name, bio, profile_picture) VALUES (?, ?, ?, ?, 1, ?, ?, ?)",
            (data.email, hashed_pw, data.role, totp_secret, None, None, None)
        )
        conn.commit()
    save_audit_log_to_db(user["email"], "CREATE_USER", "None", data.email, get_real_ip(request))
    
    return {
        "status": "success", 
        "message": f"Identity {data.email} established. 2FA is disabled by default."
    }

@router.delete("/users/{user_id}", dependencies=[Depends(check_role(["super_admin"]))])
async def delete_user(user_id: int, request: Request, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        target = conn.execute("SELECT email, role FROM users WHERE id = %s", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Identity not found")

        if target["email"] == user["email"]:
            raise HTTPException(status_code=400, detail="Cannot delete your own account from the dashboard.")

        if target["role"] == "super_admin":
            remaining = conn.execute(
                "SELECT COUNT(*) FROM users WHERE role = 'super_admin' AND is_active = TRUE AND id != %s",
                (user_id,)
            ).fetchone()[0]
            if remaining == 0:
                raise HTTPException(status_code=400, detail="Cannot delete the last active super_admin.")

        conn.execute("DELETE FROM users WHERE id = %s", (user_id,))
        conn.commit()
        
    save_audit_log_to_db(user["email"], "DELETE_USER", target["email"], "None", get_real_ip(request))
    return {"status": "success", "message": "Identity purged from registry."}

@router.get("/audit-logs", dependencies=[Depends(check_role(["super_admin", "researcher"]))])
async def get_logs():
    with get_db_connection() as conn:
        logs = conn.execute("SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100").fetchall()
    return [dict(l) for l in logs]

@router.get("/system-logs", dependencies=[Depends(check_role(["super_admin", "researcher"]))])
async def get_system_logs():
    with get_db_connection() as conn:
        logs = conn.execute("SELECT * FROM system_logs ORDER BY timestamp DESC LIMIT 100").fetchall()
    return [dict(l) for l in logs]

@router.get("/analytics", dependencies=[Depends(check_role(["super_admin", "staff", "researcher", "model_trainer"]))])
async def get_analytics():
    with get_db_connection() as conn:
        # 1. Requests Today
        requests_today = conn.execute(
            "SELECT COUNT(*) FROM api_requests WHERE timestamp > date('now')"
        ).fetchone()[0]

        # 2. Avg Latency (Real) - ASR and TTS requests only
        latency_result = conn.execute(
            "SELECT AVG(latency_ms) FROM api_requests WHERE path LIKE '/api/asr%' OR path LIKE '/api/tts%'"
        ).fetchone()[0]
        avg_latency = round(latency_result or 0, 2)

        # 3. Real WER from model metrics (via model_versions)
        wer_result = conn.execute(
            "SELECT metrics_json FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE"
        ).fetchone()
        
        avg_wer = None
        if wer_result and wer_result[0]:
            try:
                import json
                metrics = json.loads(wer_result[0])
                wer_val = metrics.get("wer")
                if wer_val is not None:
                    avg_wer = round(float(wer_val), 4)
            except Exception:
                pass

        # 4. Success Rate (2xx status codes / total requests)
        total_requests = conn.execute("SELECT COUNT(*) FROM api_requests").fetchone()[0]
        successful_requests = conn.execute(
            "SELECT COUNT(*) FROM api_requests WHERE status_code >= 200 AND status_code < 300"
        ).fetchone()[0]
        success_rate = round((successful_requests / total_requests * 100) if total_requests > 0 else 100.0, 2)

        # 5. Traffic Data (Last 24 hours bucketed by hour)
        traffic_rows = conn.execute('''
            SELECT strftime('%H', timestamp) as hr, COUNT(*)
            FROM api_requests
            WHERE timestamp > datetime('now', '-1 day')
            GROUP BY hr ORDER BY hr ASC
        ''').fetchall()

        traffic_map = {row["hr"]: row[1] for row in traffic_rows}
        traffic_data = [traffic_map.get(f"{i:02d}", 0) for i in range(24)]

        # 6. Active User Sessions (Heartbeat within last 5 minutes)
        active_users = conn.execute(
            "SELECT COUNT(DISTINCT user_email) FROM user_sessions WHERE last_heartbeat > datetime('now', '-5 minutes')"
        ).fetchone()[0]

        # 7. Model Statistics from modern registry
        asr_model_count = conn.execute("SELECT COUNT(*) FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE").fetchone()[0]
        tts_model_count = conn.execute("SELECT COUNT(*) FROM model_versions WHERE model_type = 'tts' AND is_active = TRUE").fetchone()[0]

        return {
            "requests_today": requests_today,
            "avg_wer": avg_wer,
            "avg_latency": avg_latency,
            "success_rate": success_rate,
            "active_users": active_users,
            "traffic_data": traffic_data,
            "model_stats": {
                "asr_active": asr_model_count,
                "tts_active": tts_model_count
            }
        }

@router.get("/models/asr", dependencies=[Depends(check_role(["model_trainer", "super_admin", "researcher"]))])
async def get_asr_models():
    with get_db_connection() as conn:
        models = conn.execute("SELECT * FROM asr_models").fetchall()
    return [{**dict(m), "is_active": bool(m["is_active"])} for m in models]

@router.get("/models/tts", dependencies=[Depends(check_role(["model_trainer", "super_admin", "researcher"]))])
async def get_tts_models():
    with get_db_connection() as conn:
        models = conn.execute("SELECT * FROM tts_models").fetchall()
    return [{**dict(m), "is_active": bool(m["is_active"])} for m in models]

class ModelRegisterRequest(BaseModel):
    model_type: str
    version_tag: str
    file_path: str
    config_path: Optional[str] = None
    provider: str = "default"

class ShadowRequest(BaseModel):
    percentage: int

class RollbackRequest(BaseModel):
    model_type: str

@router.post("/models/register", dependencies=[Depends(check_role(["super_admin", "model_trainer"]))])
async def register_model(data: ModelRegisterRequest, request: Request, user: dict = Depends(get_current_user)):
    import uuid
    import json
    model_id = str(uuid.uuid4())
    with get_db_connection() as conn:
        conn.execute(
            """INSERT INTO model_versions 
            (id, model_type, version_tag, file_path, config_path, provider, status) 
            VALUES (?, ?, ?, ?, ?, ?, 'staged')""",
            (model_id, data.model_type, data.version_tag, data.file_path, data.config_path, data.provider)
        )
        conn.commit()
    save_audit_log_to_db(user["email"], "REGISTER_MODEL", "None", model_id, get_real_ip(request))
    return {"status": "success", "model_id": model_id}

@router.post("/models/{model_id}/activate", dependencies=[Depends(check_role(["super_admin", "model_trainer"]))])
async def activate_model(model_id: str, request: Request, user: dict = Depends(get_current_user)):
    from api.ml.registry import registry
    success = registry.activate(model_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to activate model.")
    save_audit_log_to_db(user["email"], "ACTIVATE_MODEL", "None", model_id, get_real_ip(request))
    return {"status": "success"}

@router.post("/models/{model_id}/shadow", dependencies=[Depends(check_role(["super_admin", "model_trainer"]))])
async def shadow_model(model_id: str, data: ShadowRequest, request: Request, user: dict = Depends(get_current_user)):
    from api.ml.registry import registry
    success = registry.set_shadow(model_id, data.percentage)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to configure shadow routing.")
    save_audit_log_to_db(user["email"], f"SHADOW_MODEL_{data.percentage}%", "None", model_id, get_real_ip(request))
    return {"status": "success"}

@router.post("/models/rollback", dependencies=[Depends(check_role(["super_admin", "model_trainer"]))])
async def rollback_model(data: RollbackRequest, request: Request, user: dict = Depends(get_current_user)):
    from api.ml.registry import registry
    success = registry.rollback(data.model_type)
    if not success:
        raise HTTPException(status_code=500, detail=f"Failed to rollback {data.model_type} model.")
    save_audit_log_to_db(user["email"], "ROLLBACK_MODEL", "None", data.model_type, get_real_ip(request))
    return {"status": "success"}

@router.get("/models/registry", dependencies=[Depends(check_role(["super_admin", "model_trainer", "researcher"]))])
async def get_model_registry():
    with get_db_connection() as conn:
        versions = conn.execute("SELECT * FROM model_versions ORDER BY created_at DESC").fetchall()
    return [dict(v) for v in versions]

@router.get("/models/{model_id}/metrics", dependencies=[Depends(check_role(["super_admin", "model_trainer", "researcher"]))])
async def get_model_metrics(model_id: str):
    with get_db_connection() as conn:
        metrics = conn.execute("SELECT * FROM model_metrics WHERE model_id = %s ORDER BY created_at DESC", (model_id,)).fetchall()
    return [dict(m) for m in metrics]

@router.get("/user-tracking", dependencies=[Depends(check_role(["super_admin", "researcher", "staff"]))])
async def get_user_tracking():
    with get_db_connection() as conn:
        # ── Last 1 hour counts (increased from 5min to capture realistic usage) ──

        # ASR anonymous users (last 1 hour)
        asr_anon = conn.execute(
            "SELECT COUNT(DISTINCT ip_address) FROM api_requests "
            "WHERE (path LIKE '%/asr/%') "
            "AND (user_email = 'anonymous' OR user_email IS NULL) "
            "AND timestamp > datetime('now', '-1 hour')"
        ).fetchone()[0]

        # ASR registered users (last 1 hour)
        asr_reg = conn.execute(
            "SELECT COUNT(DISTINCT user_email) FROM api_requests "
            "WHERE (path LIKE '%/asr/%') "
            "AND user_email != 'anonymous' AND user_email IS NOT NULL AND user_email != '' "
            "AND timestamp > datetime('now', '-1 hour')"
        ).fetchone()[0]

        # TTS anonymous users (last 1 hour)
        tts_anon = conn.execute(
            "SELECT COUNT(DISTINCT ip_address) FROM api_requests "
            "WHERE (path LIKE '%/tts/%') "
            "AND (user_email = 'anonymous' OR user_email IS NULL) "
            "AND timestamp > datetime('now', '-1 hour')"
        ).fetchone()[0]

        # TTS registered users (last 1 hour)
        tts_reg = conn.execute(
            "SELECT COUNT(DISTINCT user_email) FROM api_requests "
            "WHERE (path LIKE '%/tts/%') "
            "AND user_email != 'anonymous' AND user_email IS NOT NULL AND user_email != '' "
            "AND timestamp > datetime('now', '-1 hour')"
        ).fetchone()[0]

        # Total active (all services, last 1 hour)
        total_active = conn.execute(
            "SELECT COUNT(DISTINCT CASE "
            "  WHEN user_email = 'anonymous' OR user_email IS NULL OR user_email = '' "
            "    THEN ip_address "
            "  ELSE user_email "
            "END) FROM api_requests WHERE timestamp > datetime('now', '-1 hour')"
        ).fetchone()[0]

        # ── All-time totals ──
        asr_anon_total = conn.execute(
            "SELECT COUNT(*) FROM api_requests "
            "WHERE path LIKE '%/asr/transcribe%' "
            "AND (user_email = 'anonymous' OR user_email IS NULL)"
        ).fetchone()[0]

        asr_reg_total = conn.execute(
            "SELECT COUNT(*) FROM api_requests "
            "WHERE path LIKE '%/asr/transcribe%' "
            "AND user_email != 'anonymous' AND user_email IS NOT NULL AND user_email != ''"
        ).fetchone()[0]

        tts_anon_total = conn.execute(
            "SELECT COUNT(*) FROM api_requests "
            "WHERE path LIKE '%/tts/synthesize%' "
            "AND (user_email = 'anonymous' OR user_email IS NULL)"
        ).fetchone()[0]

        tts_reg_total = conn.execute(
            "SELECT COUNT(*) FROM api_requests "
            "WHERE path LIKE '%/tts/synthesize%' "
            "AND user_email != 'anonymous' AND user_email IS NOT NULL AND user_email != ''"
        ).fetchone()[0]

        # ── Recent activity (last 50 ASR/TTS requests) ──
        recent = conn.execute(
            "SELECT user_email, method, path, timestamp, ip_address "
            "FROM api_requests "
            "WHERE path LIKE '%/asr/%' OR path LIKE '%/tts/%' "
            "ORDER BY timestamp DESC LIMIT 50"
        ).fetchall()

        recent_activity = []
        for r in recent:
            row = dict(r)
            is_asr = '/asr/' in row['path']
            is_anon = (not row['user_email']) or row['user_email'] == 'anonymous'
            recent_activity.append({
                "user_email": row['user_email'] if not is_anon else f"anon_{row.get('ip_address', 'unknown')[:8]}",
                "service": "asr" if is_asr else "tts",
                "method": row['method'],
                "path": row['path'],
                "timestamp": row['timestamp'],
                "is_anonymous": is_anon
            })

        return {
            "asr_anonymous": asr_anon,
            "asr_registered": asr_reg,
            "tts_anonymous": tts_anon,
            "tts_registered": tts_reg,
            "total_active": total_active,
            "total_stats": {
                "asr_anonymous_total": asr_anon_total,
                "asr_registered_total": asr_reg_total,
                "tts_anonymous_total": tts_anon_total,
                "tts_registered_total": tts_reg_total,
            },
            "recent_activity": recent_activity,
            "window_hours": 1
        }

