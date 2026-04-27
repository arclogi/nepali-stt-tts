"""Lightweight SMTP mailer used for password-reset OTPs.

If SMTP credentials are not configured, the message is logged instead of
sent — keeps local dev frictionless without silently failing in prod.
"""
from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr

from api.utils.config import settings

logger = logging.getLogger(__name__)


def _build_message(to_email: str, subject: str, plain: str, html: str | None) -> EmailMessage:
    msg = EmailMessage()
    sender_addr = settings.SMTP_FROM or settings.SMTP_USER
    msg["From"] = formataddr((settings.SMTP_FROM_NAME, sender_addr))
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(plain)
    if html:
        msg.add_alternative(html, subtype="html")
    return msg


def send_email(to_email: str, subject: str, plain: str, html: str | None = None) -> bool:
    """Send an email; return True on success.

    Failures are logged and swallowed — callers should not surface SMTP
    errors verbatim to end-users (avoids leaking server topology).
    """
    if not (settings.SMTP_USER and settings.SMTP_PASSWORD):
        logger.warning(
            "SMTP not configured. Mail to %s suppressed. Subject=%r body=%r",
            to_email, subject, plain,
        )
        return False

    msg = _build_message(to_email, subject, plain, html)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        logger.info("Mail dispatched to %s subject=%r", to_email, subject)
        return True
    except Exception as exc:
        logger.error("SMTP send failed for %s: %s", to_email, exc)
        return False


def send_password_reset_otp(to_email: str, otp: str, ttl_minutes: int) -> bool:
    """Render and send a password-reset OTP email."""
    subject = "ArcLogi · Password Reset Code"
    plain = (
        f"Your ArcLogi password reset code is: {otp}\n\n"
        f"This code expires in {ttl_minutes} minutes. If you did not request a reset, "
        "you can ignore this message — your account will remain unchanged.\n\n"
        "— ArcLogi Neural"
    )
    html = (
        "<div style=\"font-family:Helvetica,Arial,sans-serif;background:#161616;"
        "color:#f4f4f4;padding:32px;border-radius:6px;max-width:480px;margin:auto\">"
        "<p style=\"font-size:11px;letter-spacing:0.32em;text-transform:uppercase;"
        "color:#78a9ff;margin-bottom:16px\">ArcLogi Neural</p>"
        "<h1 style=\"font-size:22px;font-weight:600;margin:0 0 16px;color:#ffffff\">"
        "Password reset code</h1>"
        f"<p style=\"font-size:14px;line-height:1.6;color:#c6c6c6\">Use the code below "
        "to reset your password. It expires in "
        f"{ttl_minutes} minutes.</p>"
        "<div style=\"font-family:'IBM Plex Mono',Menlo,Courier,monospace;"
        "font-size:32px;letter-spacing:8px;color:#0f62fe;background:#262626;"
        "padding:18px;text-align:center;border-radius:4px;margin:24px 0\">"
        f"{otp}</div>"
        "<p style=\"font-size:12px;color:#8d8d8d;line-height:1.6\">If you did not "
        "request a password reset, ignore this email. Your account will remain "
        "unchanged.</p></div>"
    )
    return send_email(to_email, subject, plain, html)
