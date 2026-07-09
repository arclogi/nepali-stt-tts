"""API-token CRUD for the /tokens workspace page.

Users mint long-lived API keys here that they can drop into a server-side
integration (cURL, Python requests, server SDKs) without juggling JWTs.
Each token has a quota (call count), an expiry, and a service binding
(asr / tts / both). The router only handles management — actual quota
enforcement happens transparently inside
`api.routers.admin.get_current_user`, which recognizes any Bearer header
that starts with `gunj_` and validates / debits the matching row.

OpenAI-style reveal: the plaintext token is returned once at creation
(and once again on regenerate). After that only the prefix is stored.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from api.routers.admin import get_current_user
from api.utils.db import get_db_connection


router = APIRouter()

Service = Literal["asr", "tts", "both"]

# Paid tiers that can mint API tokens. `free` users see an upsell prompt on
# the /tokens page instead of the generate modal. super_admin always passes
# regardless of tier so the operator can issue keys for support cases.
_PAID_TIERS = {"builder", "scale", "enterprise"}


def _ensure_can_mint_tokens(user: dict) -> None:
    role = (user.get("role") or "").lower()
    if role == "super_admin":
        return
    tier = (user.get("tier") or "free").lower()
    if tier in _PAID_TIERS:
        return
    raise HTTPException(
        status_code=402,
        detail={
            "code": "tier_required",
            "message": "API token minting requires a paid plan.",
            "upgrade_to": "/pricing",
        },
    )

# Anything above this and we'd want a real billing pipeline. For now the
# UI offers three plan presets up to 100k; the backend lets a super_admin
# request anything up to this hard ceiling.
MAX_QUOTA_TOTAL = 1_000_000
MIN_QUOTA_TOTAL = 1
MAX_EXPIRY_DAYS = 365
MIN_EXPIRY_DAYS = 1


# ─── DTOs ────────────────────────────────────────────────────────────────────


class CreateTokenRequest(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    service: Service
    quota_total: int = Field(ge=MIN_QUOTA_TOTAL, le=MAX_QUOTA_TOTAL)
    expires_in_days: int = Field(ge=MIN_EXPIRY_DAYS, le=MAX_EXPIRY_DAYS)


class TokenSummary(BaseModel):
    id: int
    name: str
    service: Service
    token_prefix: str
    quota_total: int
    quota_used: int
    quota_remaining: int
    created_at: str
    expires_at: str
    last_used_at: Optional[str]
    revoked: bool
    expired: bool


class TokenCreatedResponse(TokenSummary):
    # Plaintext only ever returned at mint or regenerate.
    token: str


# ─── Helpers ─────────────────────────────────────────────────────────────────


def _mint_plaintext(service: Service) -> str:
    """Generate a Gunj API token: `gunj_<service>_<40-hex-chars>`.

    40 hex chars = 160 bits of entropy, well past collision risk and
    brute-force range. The service tag is purely cosmetic for the user.
    """
    secret = secrets.token_hex(20)  # 40 chars
    return f"gunj_{service}_{secret}"


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _display_prefix(token: str) -> str:
    """Show the service tag and exactly 6 chars of the random secret.

    Previously sliced `token[:14]` which exposed 5 chars for asr/tts
    and only 4 for `both` (since `gunj_both_` is one char longer). Now
    we compute the boundary so all services leak the same amount.
    Audit H16 also tightened this so we no longer leak the trailing 4.
    Example: `gunj_asr_a1b2c3...`, `gunj_both_a1b2c3...`.
    """
    # token format is `gunj_<service>_<40-hex-chars>`. Slice after the
    # second underscore + first 6 random chars.
    parts = token.split("_", 2)
    if len(parts) != 3:
        # Defensive: shouldn't happen for tokens we mint, but if a hand-
        # constructed token ends up here, fall back to a fixed-width view.
        return f"{token[:14]}..."
    prefix, service, secret = parts
    return f"{prefix}_{service}_{secret[:6]}..."


def _row_to_summary(row) -> TokenSummary:
    d = dict(row)
    expires = d["expires_at"]
    try:
        expired = datetime.fromisoformat(expires) < datetime.utcnow()
    except Exception:
        expired = False
    return TokenSummary(
        id=d["id"],
        name=d["name"],
        service=d["service"],
        token_prefix=d["token_prefix"],
        quota_total=d["quota_total"],
        quota_used=d["quota_used"],
        quota_remaining=max(0, d["quota_total"] - d["quota_used"]),
        created_at=str(d["created_at"]),
        expires_at=str(d["expires_at"]),
        last_used_at=str(d["last_used_at"]) if d.get("last_used_at") else None,
        revoked=bool(d["revoked"]),
        expired=expired,
    )


# ─── Routes ──────────────────────────────────────────────────────────────────


@router.get("", response_model=List[TokenSummary])
async def list_tokens(user: dict = Depends(get_current_user)) -> List[TokenSummary]:
    """List every (non-deleted) token the current user owns, newest first."""
    with get_db_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM api_tokens WHERE user_email = %s ORDER BY created_at DESC",
            (user["email"],),
        ).fetchall()
    return [_row_to_summary(r) for r in rows]


@router.post("", response_model=TokenCreatedResponse, status_code=201)
async def create_token(
    data: CreateTokenRequest, user: dict = Depends(get_current_user)
) -> TokenCreatedResponse:
    """Mint a new API token. Plaintext is returned once; never again."""
    _ensure_can_mint_tokens(user)
    plaintext = _mint_plaintext(data.service)
    token_hash = _hash_token(plaintext)
    prefix = _display_prefix(plaintext)
    now = datetime.utcnow()
    expires_at = now + timedelta(days=data.expires_in_days)

    with get_db_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO api_tokens
                (user_email, name, service, token_prefix, token_hash,
                 quota_total, quota_used, created_at, expires_at, revoked)
            VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 0)
            """,
            (
                user["email"],
                data.name.strip(),
                data.service,
                prefix,
                token_hash,
                data.quota_total,
                now.isoformat(timespec="seconds"),
                expires_at.isoformat(timespec="seconds"),
            ),
        )
        conn.commit()
        new_id = cur.lastrowid

        row = conn.execute("SELECT * FROM api_tokens WHERE id = %s", (new_id,)).fetchone()

    summary = _row_to_summary(row)
    return TokenCreatedResponse(token=plaintext, **summary.model_dump())


@router.post("/{token_id}/regenerate", response_model=TokenCreatedResponse)
async def regenerate_token(
    token_id: int, user: dict = Depends(get_current_user)
) -> TokenCreatedResponse:
    _ensure_can_mint_tokens(user)
    """Rotate the secret on an existing token.

    Audit H17: previously also flipped `revoked` back to 0. Now a revoked
    row is terminal — the user must explicitly create a new token. This
    preserves the audit trail when a token is revoked because it leaked.
    """
    with get_db_connection() as conn:
        row = conn.execute(
            "SELECT * FROM api_tokens WHERE id = %s AND user_email = %s",
            (token_id, user["email"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Token not found.")
        existing = dict(row)

        if existing.get("revoked"):
            raise HTTPException(
                status_code=409,
                detail="This token has been revoked; create a new token instead of rotating.",
            )

        plaintext = _mint_plaintext(existing["service"])  # type: ignore[arg-type]
        new_hash = _hash_token(plaintext)
        new_prefix = _display_prefix(plaintext)

        conn.execute(
            """
            UPDATE api_tokens
               SET token_hash = %s,
                   token_prefix = %s,
                   quota_used = 0,
                   last_used_at = NULL
             WHERE id = %s
            """,
            (new_hash, new_prefix, token_id),
        )
        conn.commit()
        refreshed = conn.execute("SELECT * FROM api_tokens WHERE id = %s", (token_id,)).fetchone()

    summary = _row_to_summary(refreshed)
    return TokenCreatedResponse(token=plaintext, **summary.model_dump())


@router.delete("/{token_id}", status_code=204)
async def revoke_token(token_id: int, user: dict = Depends(get_current_user)) -> None:
    """Soft-revoke: keep the row for audit, mark it dead.

    Future calls bearing this token will be rejected by `get_current_user`.
    """
    with get_db_connection() as conn:
        row = conn.execute(
            "SELECT id FROM api_tokens WHERE id = %s AND user_email = %s",
            (token_id, user["email"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Token not found.")

        conn.execute("UPDATE api_tokens SET revoked = TRUE WHERE id = %s", (token_id,))
        conn.commit()


class ServiceCredits(BaseModel):
    used: int
    total: int
    remaining: int


class BillingInfo(BaseModel):
    """What the Tokens UI + workspace credit badge need to decide between
    the upsell card, the generate-token form, and the per-service credit
    counters. One endpoint, one source of truth — the workspace and the
    gate can't disagree on whether a call is allowed."""
    tier: str
    role: str
    can_mint_tokens: bool
    paid_tiers: list[str]
    asr: ServiceCredits
    tts: ServiceCredits
    period_started_at: str
    period_ends_at: str
    period_days: int  # 30 for free, 7 for paid tiers (NST-107: weekly refresh perk)


@router.get("/billing", response_model=BillingInfo)
async def get_billing_info(user: dict = Depends(get_current_user)) -> BillingInfo:
    from api.utils.credits import credit_summary  # local import to keep cold-start lean

    role = (user.get("role") or "").lower()
    tier = (user.get("tier") or "free").lower()
    can_mint = role == "super_admin" or tier in _PAID_TIERS

    from api.utils.credits import _period_days_for  # type: ignore[attr-defined]

    state = credit_summary(user["email"])
    return BillingInfo(
        tier=tier,
        role=role,
        can_mint_tokens=can_mint,
        paid_tiers=sorted(_PAID_TIERS),
        asr=ServiceCredits(used=state.asr_used, total=state.asr_total, remaining=state.asr_remaining()),
        tts=ServiceCredits(used=state.tts_used, total=state.tts_total, remaining=state.tts_remaining()),
        period_started_at=state.period_started_at.isoformat(),
        period_ends_at=state.period_ends_at.isoformat(),
        period_days=_period_days_for(state.tier),
    )


__all__ = [
    "router",
    "MAX_QUOTA_TOTAL",
    "MIN_QUOTA_TOTAL",
    "MAX_EXPIRY_DAYS",
    "MIN_EXPIRY_DAYS",
    "_PAID_TIERS",
]
