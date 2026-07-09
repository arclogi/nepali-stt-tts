"""Per-user, per-service credit accounting for /asr and /tts.

How this is structured to scale like a large-tenant API:

1.  **Tier-driven monthly grants.** Each row in `user_credits` tracks how
    many calls a user has used this period. The cap is derived from
    `users.tier` via `MONTHLY_GRANTS` at debit time — so changing a user's
    tier instantly changes their ceiling (no backfill cron required).

2.  **Lazy period refresh.** No background worker resets period counters.
    Whenever a request arrives, we run a single conditional UPDATE that
    zeroes `*_credits_used` and bumps `period_started_at` if the previous
    period is over. This is idempotent and race-safe.

3.  **Atomic debit.** The debit itself is one SQL UPDATE with a `WHERE
    used < cap` predicate. If two concurrent calls race past the cap,
    only one sees `rowcount == 1`; the other gets 0 → 429. No SELECT
    needed between check and write.

4.  **Anonymous traffic stays in Redis.** Guest calls never touch SQLite.
    `ensure_anonymous_call(ip, service)` does a single INCR+EXPIRE pair
    keyed by `anon_credit:{service}:{ip}` with a 24h TTL. Cheap and
    purely in-memory; if Redis is down we fail closed (503) rather than
    silently allowing unlimited free traffic.

5.  **One number, two surfaces.** `credit_summary(email)` is the source
    of truth for both the API (`GET /tokens/billing`) and the UI badge
    on the workspace, so the dashboard and the gate can never disagree.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import HTTPException

from api.utils.db import get_db_connection
from api.utils.redis_client import get_redis_client

logger = logging.getLogger(__name__)

Service = Literal["asr", "tts"]

# Per-tier monthly grants. Free is "very limited" by design (per NST-110);
# Builder / Scale are sized to match the headline numbers on /pricing, and
# Enterprise is large enough to behave as effectively unlimited without
# special-casing.
MONTHLY_GRANTS: dict[str, dict[Service, int]] = {
    "free": {"asr": 5, "tts": 5},
    "builder": {"asr": 3_000, "tts": 5_000},
    "scale": {"asr": 20_000, "tts": 50_000},
    "enterprise": {"asr": 1_000_000, "tts": 1_000_000},
}

# Anonymous (no Bearer at all) callers get exactly one try per service
# per IP every 24h. Was 25 / 2h. The strictness is by design — anonymous
# is for "let me hear the demo voice", not for an integration sandbox.
ANONYMOUS_PER_SERVICE_LIMIT = 1
ANONYMOUS_WINDOW_SECONDS = 24 * 3600

# Per-tier refresh cadence. Free users get a monthly window (small grant,
# slow reset). Paid tiers get a weekly window so credits refill four times
# as often — the perk of paying. The number on the grant doesn't shrink
# when we switch them to weekly, so a Builder customer effectively gets
# 4× the monthly credit headroom they used to.
PERIOD_DAYS_BY_TIER: dict[str, int] = {
    "free": 30,
    "builder": 7,
    "scale": 7,
    "enterprise": 7,
}
DEFAULT_PERIOD_DAYS = 30

# Back-compat alias used by tests / callers that don't pass a tier.
PERIOD_DAYS = DEFAULT_PERIOD_DAYS
PERIOD_SECONDS = PERIOD_DAYS * 24 * 3600


def _period_days_for(tier: str) -> int:
    return PERIOD_DAYS_BY_TIER.get(tier, DEFAULT_PERIOD_DAYS)


@dataclass(frozen=True)
class CreditState:
    tier: str
    period_started_at: datetime
    period_ends_at: datetime
    asr_used: int
    asr_total: int
    tts_used: int
    tts_total: int

    def asr_remaining(self) -> int:
        return max(0, self.asr_total - self.asr_used)

    def tts_remaining(self) -> int:
        return max(0, self.tts_total - self.tts_used)


def _grant_for(tier: str, service: Service) -> int:
    return MONTHLY_GRANTS.get(tier, MONTHLY_GRANTS["free"])[service]


def _user_tier_and_role(email: str) -> tuple[str, str]:
    """Resolve the live tier + role for a user. Defaults to 'free'/'user'
    on any read failure — applies the Free-tier limits, which is the
    right safe default."""
    try:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT tier, role FROM users WHERE email = %s", (email,)
            ).fetchone()
    except Exception as exc:
        logger.error("credits: tier/role lookup failed for %s: %s", email, exc)
        return "free", "user"
    if row is None:
        return "free", "user"
    return (row["tier"] or "free").lower(), (row["role"] or "user").lower()


def _user_tier(email: str) -> str:
    return _user_tier_and_role(email)[0]


def _effective_tier(email: str) -> str:
    """super_admin is always treated as enterprise so operators never get
    credit-throttled while running support flows — even if their
    `users.tier` row is still 'free'."""
    tier, role = _user_tier_and_role(email)
    if role == "super_admin":
        return "enterprise"
    return tier


def _parse_dt(raw: str | None) -> datetime:
    """Parse a stored period_started_at; treat anything weird as 'now'.

    SQLite returns DATETIME columns as ISO-like strings via the default
    converter. We normalise to UTC-aware so arithmetic against
    `datetime.now(timezone.utc)` is meaningful.
    """
    if not raw:
        return datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(str(raw).replace("Z", ""))
    except ValueError:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _ensure_row_and_period(conn, email: str, period_days: int = DEFAULT_PERIOD_DAYS) -> dict:
    """Make sure the user has a user_credits row, refreshing the period
    counter if the previous one has rolled over. Returns the resulting row
    as a dict.

    `period_days` is the tier-specific cadence — 7 for paid tiers, 30 for
    free. It's passed in by the caller because the user's tier is already
    resolved upstream and we don't want a second DB hit here.

    Two writes:
      1. INSERT OR IGNORE — creates the row on first call only.
      2. UPDATE … WHERE period_ended — zeroes counters atomically if the
         period elapsed since `period_started_at`. The `julianday` math
         keeps everything in the SQLite engine so the decision and the
         write happen in one statement.
    """
    conn.execute(
        "INSERT INTO user_credits (user_email, asr_credits_used, tts_credits_used, period_started_at) "
        "VALUES (%s, 0, 0, CURRENT_TIMESTAMP) ON CONFLICT (user_email) DO NOTHING",
        (email,),
    )
    conn.execute(
        """
        UPDATE user_credits
           SET asr_credits_used = 0,
               tts_credits_used = 0,
               period_started_at = CURRENT_TIMESTAMP
         WHERE user_email = %s
           AND EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - period_started_at)) / 86400 >= %s
        """,
        (email, float(period_days)),
    )
    row = conn.execute(
        "SELECT * FROM user_credits WHERE user_email = %s", (email,)
    ).fetchone()
    return dict(row) if row else {
        "user_email": email,
        "asr_credits_used": 0,
        "tts_credits_used": 0,
        "period_started_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "last_debit_at": None,
    }


def credit_summary(email: str) -> CreditState:
    """Read-only snapshot of a user's credit state. Refreshes the period
    if needed so callers always see a coherent (used, cap, period_end)."""
    tier = _effective_tier(email)
    period_days = _period_days_for(tier)
    with get_db_connection() as conn:
        row = _ensure_row_and_period(conn, email, period_days)
        conn.commit()

    period_started = _parse_dt(row.get("period_started_at"))
    return CreditState(
        tier=tier,
        period_started_at=period_started,
        period_ends_at=period_started + timedelta(days=period_days),
        asr_used=int(row.get("asr_credits_used") or 0),
        asr_total=_grant_for(tier, "asr"),
        tts_used=int(row.get("tts_credits_used") or 0),
        tts_total=_grant_for(tier, "tts"),
    )


def debit_credit(email: str, service: Service) -> CreditState:
    """Atomically charge one credit for `service` against `email`.

    Raises HTTPException(429) when the user is out of credits for that
    service. The check + write happen in a single UPDATE so two parallel
    calls can never both succeed past the cap.
    """
    tier = _effective_tier(email)
    period_days = _period_days_for(tier)
    cap = _grant_for(tier, service)
    used_col = "asr_credits_used" if service == "asr" else "tts_credits_used"

    with get_db_connection() as conn:
        _ensure_row_and_period(conn, email, period_days)
        cur = conn.execute(
            f"""
            UPDATE user_credits
               SET {used_col} = {used_col} + 1,
                   last_debit_at = CURRENT_TIMESTAMP
             WHERE user_email = %s
               AND {used_col} < %s
            """,
            (email, cap),
        )
        conn.commit()

        if cur.rowcount != 1:
            state = _ensure_row_and_period(conn, email, period_days)
            conn.commit()
            period_started = _parse_dt(state.get("period_started_at"))
            reset_at = period_started + timedelta(days=period_days)
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "quota_exhausted",
                    "service": service,
                    "tier": tier,
                    "grant": cap,
                    "period_days": period_days,
                    "resets_at": reset_at.isoformat(),
                    "upgrade_to": "/pricing",
                },
            )

        # Return the post-debit snapshot.
        row = conn.execute(
            "SELECT * FROM user_credits WHERE user_email = %s", (email,)
        ).fetchone()

    row_d = dict(row) if row else {}
    period_started = _parse_dt(row_d.get("period_started_at"))
    return CreditState(
        tier=tier,
        period_started_at=period_started,
        period_ends_at=period_started + timedelta(days=period_days),
        asr_used=int(row_d.get("asr_credits_used") or 0),
        asr_total=_grant_for(tier, "asr"),
        tts_used=int(row_d.get("tts_credits_used") or 0),
        tts_total=_grant_for(tier, "tts"),
    )


def refund_credit(email: str, service: Service) -> None:
    """Return one previously-charged credit to ``email`` for ``service``.

    Used when a request that already debited a credit fails downstream (e.g.
    an engine error in the Celery worker) so the user is never billed for a
    call that produced nothing. Floors the used counter at 0 so a double
    refund — or a refund that lands after a period reset zeroed the counter —
    can never drive it negative (which would silently hand out free calls).
    Best-effort: a failed refund logs and returns rather than raising, because
    the caller is usually an error path that must not itself crash.
    """
    used_col = "asr_credits_used" if service == "asr" else "tts_credits_used"
    try:
        with get_db_connection() as conn:
            conn.execute(
                f"UPDATE user_credits SET {used_col} = MAX({used_col} - 1, 0) "
                f"WHERE user_email = %s",
                (email,),
            )
            conn.commit()
    except Exception as exc:
        logger.error("credits: refund failed for %s/%s: %s", email, service, exc)


# ─── Anonymous (no Bearer) ────────────────────────────────────────────────


def ensure_anonymous_call(ip: str, service: Service) -> None:
    """Enforce the strict 1-call-per-service-per-IP-per-24h anonymous rule.

    Fails closed on Redis errors (503) so we never silently grant
    unlimited free traffic to bots when the broker is degraded. The
    debit is a single INCR; TTL is set only the first time a key is
    created so a continuously-pinging client cannot refresh its own
    window indefinitely.
    """
    if not ip:
        # Refuse if we can't tell who's calling — better than crediting a
        # bare TCP peer with everyone's "first try".
        raise HTTPException(
            status_code=400,
            detail="Could not determine client IP for the anonymous quota.",
        )

    redis = get_redis_client()
    key = f"anon_credit:{service}:{ip}"
    new_count: Optional[int]
    try:
        new_count = redis.incr(key)
    except Exception as exc:
        logger.error("credits: anon INCR failed: %s", exc)
        new_count = None

    if new_count is None:
        raise HTTPException(
            status_code=503,
            detail="Rate-limit service unavailable; please retry shortly.",
        )

    if new_count == 1:
        # First call in this window: bind the TTL. The race is benign — a
        # second client INCR before the EXPIRE lands just means the second
        # gets the same window, which is the strict-but-fair behaviour.
        try:
            redis.expire(key, ANONYMOUS_WINDOW_SECONDS)
        except Exception:
            pass

    if new_count > ANONYMOUS_PER_SERVICE_LIMIT:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "anonymous_limit",
                "service": service,
                "limit": ANONYMOUS_PER_SERVICE_LIMIT,
                "window_seconds": ANONYMOUS_WINDOW_SECONDS,
                "message": (
                    "Anonymous users get one free {svc} call every 24 hours. "
                    "Sign in for a small monthly grant or pick a paid tier."
                ).format(svc=service.upper()),
                "sign_up": "/signup",
                "upgrade_to": "/pricing",
            },
        )


def refund_anonymous_call(ip: str, service: Service) -> None:
    """Return the single anonymous slot for ``ip``/``service`` after a
    downstream (worker) failure. Best-effort and TTL-preserving: we only DECR
    when the counter is above zero so the window can't go negative, and we
    never reset the key (which would drop its 24h expiry). A Redis hiccup just
    means the guest keeps a slot consumed — fail-safe, not fail-open."""
    if not ip:
        return
    try:
        redis = get_redis_client()
        key = f"anon_credit:{service}:{ip}"
        current = redis.get(key)
        if current is not None and int(current) > 0:
            redis.decr(key)
    except Exception as exc:
        logger.error("credits: anon refund failed: %s", exc)


__all__ = [
    "MONTHLY_GRANTS",
    "ANONYMOUS_PER_SERVICE_LIMIT",
    "ANONYMOUS_WINDOW_SECONDS",
    "PERIOD_DAYS",
    "PERIOD_DAYS_BY_TIER",
    "DEFAULT_PERIOD_DAYS",
    "CreditState",
    "credit_summary",
    "debit_credit",
    "refund_credit",
    "ensure_anonymous_call",
    "refund_anonymous_call",
]
