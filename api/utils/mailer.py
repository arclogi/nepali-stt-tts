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


def send_upgrade_approval(to_email: str, tier: str, billing_cycle: str) -> bool:
    """Send tier upgrade approval confirmation."""
    tier_label = tier.capitalize()
    subject = f"Gunj · Your {tier_label} plan is now active"
    plain = (
        f"Great news — your Gunj {tier_label} plan has been approved and activated.\n\n"
        f"Billing cycle: {billing_cycle}\n\n"
        "You can now access all features included in your plan. Log in to the "
        "workspace to get started.\n\n"
        "— ArcLogi Team\n"
        "info@arclogi.com"
    )
    html = (
        "<div style=\"font-family:Helvetica,Arial,sans-serif;background:#161616;"
        "color:#f4f4f4;padding:32px;max-width:520px;margin:auto\">"
        "<p style=\"font-size:11px;letter-spacing:0.32em;text-transform:uppercase;"
        "color:#78a9ff;margin-bottom:16px\">ArcLogi · Gunj</p>"
        f"<h1 style=\"font-size:22px;font-weight:600;margin:0 0 12px;color:#ffffff\">"
        f"{tier_label} plan activated</h1>"
        "<p style=\"font-size:14px;line-height:1.7;color:#c6c6c6\">"
        f"Your <strong style=\"color:#ffffff\">{tier_label}</strong> plan ({billing_cycle}) "
        "has been reviewed and is now live on your account.</p>"
        "<div style=\"background:#262626;border-left:3px solid #0f62fe;"
        "padding:16px 20px;margin:24px 0;border-radius:2px\">"
        "<p style=\"margin:0;font-size:13px;color:#f4f4f4\">You can now log in and "
        "use all features included in your tier.</p></div>"
        "<a href=\"https://gunj.arclogi.com/dashboard\" "
        "style=\"display:inline-block;background:#0f62fe;color:#ffffff;"
        "padding:12px 24px;font-size:13px;font-weight:600;text-decoration:none;"
        "letter-spacing:0.04em\">Open Workspace →</a>"
        "<p style=\"font-size:11px;color:#6f6f6f;margin-top:32px\">"
        "Questions? Reply to this email or write to info@arclogi.com</p></div>"
    )
    return send_email(to_email, subject, plain, html)
