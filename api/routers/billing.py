"""Billing — tier upgrade request submission and admin review."""
from __future__ import annotations

import logging
import os
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from api.routers.auth import get_current_user
from api.utils.db import get_db_connection

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/billing", tags=["billing"])

RECEIPT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "data", "receipts")


def _admin_required(user: dict = Depends(get_current_user)):
    # API tokens (`gunj_*`) are inference-scoped and must never reach billing
    # admin actions — even when the owning user is super_admin, a leaked
    # inference key would otherwise be able to approve tier upgrades (audit H5).
    if user.get("_api_token_id") is not None:
        raise HTTPException(
            status_code=403,
            detail="API tokens cannot access administrative endpoints. Use a session login.",
        )
    # `admin` is a dead role here (real roles: super_admin / model_trainer /
    # researcher / staff), so gate strictly on super_admin.
    if user.get("role") != "super_admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user


# ── Submit upgrade request ────────────────────────────────────────────────────

@router.post("/upgrade-request")
async def submit_upgrade_request(
    tier: str = Form(...),
    billing_cycle: str = Form(...),
    amount_npr: int = Form(...),
    payment_method: str = Form(...),
    wallet_number: str | None = Form(None),
    transaction_id: str | None = Form(None),
    depositor_name: str | None = Form(None),
    voucher_number: str | None = Form(None),
    reference_id: str | None = Form(None),
    note: str | None = Form(None),
    receipt: UploadFile | None = File(None),
    user: dict = Depends(get_current_user),
):
    if tier not in ("builder", "scale"):
        raise HTTPException(400, "Invalid tier")
    if billing_cycle not in ("monthly", "annual"):
        raise HTTPException(400, "Invalid billing_cycle")
    if payment_method not in ("esewa", "khalti", "bank"):
        raise HTTPException(400, "Invalid payment_method")

    receipt_path = None
    if receipt and receipt.filename:
        os.makedirs(RECEIPT_DIR, exist_ok=True)
        safe_name = f"{user['email'].replace('@','_')}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{receipt.filename}"
        receipt_path = os.path.join(RECEIPT_DIR, safe_name)
        with open(receipt_path, "wb") as f:
            f.write(await receipt.read())

    with get_db_connection() as conn:
        # Check for an existing pending request from this user
        existing = conn.execute(
            "SELECT id FROM upgrade_requests WHERE user_email=? AND status='pending'",
            (user["email"],)
        ).fetchone()
        if existing:
            raise HTTPException(409, "You already have a pending upgrade request.")

        conn.execute(
            """INSERT INTO upgrade_requests
               (user_email,tier,billing_cycle,amount_npr,payment_method,
                wallet_number,transaction_id,depositor_name,voucher_number,
                reference_id,note,receipt_path)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (user["email"], tier, billing_cycle, amount_npr, payment_method,
             wallet_number, transaction_id, depositor_name, voucher_number,
             reference_id, note, receipt_path),
        )
        conn.commit()

    return {"status": "submitted", "message": "Upgrade request received. You'll be notified by email."}


# ── Admin: list pending requests ──────────────────────────────────────────────

@router.get("/upgrade-requests")
async def list_upgrade_requests(
    status: str = "pending",
    admin: dict = Depends(_admin_required),
):
    with get_db_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM upgrade_requests WHERE status=? ORDER BY created_at DESC",
            (status,)
        ).fetchall()
    return {"requests": [dict(r) for r in rows]}


# ── Admin: approve ────────────────────────────────────────────────────────────

@router.post("/upgrade-requests/{req_id}/approve")
async def approve_upgrade_request(
    req_id: int,
    admin: dict = Depends(_admin_required),
):
    from api.utils.mailer import send_upgrade_approval
    with get_db_connection() as conn:
        req = conn.execute(
            "SELECT * FROM upgrade_requests WHERE id=?", (req_id,)
        ).fetchone()
        if not req:
            raise HTTPException(404, "Request not found")
        if req["status"] != "pending":
            raise HTTPException(409, f"Request is already {req['status']}")

        # Promote user tier
        conn.execute(
            "UPDATE users SET tier=? WHERE email=?",
            (req["tier"], req["user_email"])
        )
        # Mark request done
        conn.execute(
            "UPDATE upgrade_requests SET status='approved', reviewed_at=?, reviewed_by=? WHERE id=?",
            (datetime.utcnow().isoformat(), admin["email"], req_id)
        )
        conn.commit()

    send_upgrade_approval(req["user_email"], req["tier"], req["billing_cycle"])
    logger.info("Upgrade approved: %s -> %s by %s", req["user_email"], req["tier"], admin["email"])
    return {"status": "approved"}


# ── Admin: reject ─────────────────────────────────────────────────────────────

@router.post("/upgrade-requests/{req_id}/reject")
async def reject_upgrade_request(
    req_id: int,
    admin: dict = Depends(_admin_required),
):
    with get_db_connection() as conn:
        req = conn.execute(
            "SELECT * FROM upgrade_requests WHERE id=?", (req_id,)
        ).fetchone()
        if not req:
            raise HTTPException(404, "Request not found")
        conn.execute(
            "UPDATE upgrade_requests SET status='rejected', reviewed_at=?, reviewed_by=? WHERE id=?",
            (datetime.utcnow().isoformat(), admin["email"], req_id)
        )
        conn.commit()
    return {"status": "rejected"}
