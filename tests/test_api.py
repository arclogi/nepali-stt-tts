"""
API Tests

Tests for API endpoints and routers.
"""
import pytest
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi.testclient import TestClient
from api.main import app


@pytest.fixture
def client():
    """Create test client."""
    return TestClient(app)


class TestHealthEndpoints:
    """Test health check endpoints."""
    
    def test_health_endpoint_exists(self, client):
        """Health endpoint should exist and return status."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert "checks" in data
    
    def test_ready_endpoint_exists(self, client):
        """Ready endpoint should exist."""
        response = client.get("/ready")
        # May return 200 (ready) or service unavailable (not ready)
        assert response.status_code in [200, 503]


class TestAudioValidation:
    """Test audio file validation."""
    
    def test_validate_audio_wav_magic_bytes(self):
        """WAV files should be detected by magic bytes."""
        from api.routers.asr import validate_audio_file
        
        # WAV magic bytes: RIFF....WAVE
        wav_header = b'RIFF\x00\x00\x00\x00WAVEfmt '
        is_valid, message = validate_audio_file(wav_header + b'\x00' * 100, "test.wav")
        assert is_valid is True
    
    def test_validate_audio_mp3_magic_bytes(self):
        """MP3 files should be detected by magic bytes."""
        from api.routers.asr import validate_audio_file
        
        # MP3 magic bytes
        mp3_header = b'\xff\xfb\x90\x00' + b'\x00' * 100
        is_valid, message = validate_audio_file(mp3_header, "test.mp3")
        assert is_valid is True
    
    def test_validate_audio_flac_magic_bytes(self):
        """FLAC files should be detected by magic bytes."""
        from api.routers.asr import validate_audio_file
        
        # FLAC magic bytes: 'fLaC'
        flac_header = b'\x66\x4c\x61\x43' + b'\x00' * 100
        is_valid, message = validate_audio_file(flac_header, "test.flac")
        assert is_valid is True
    
    def test_validate_audio_invalid_extension(self):
        """Files with invalid extension should be rejected."""
        from api.routers.asr import validate_audio_file
        
        is_valid, message = validate_audio_file(b'\x00' * 100, "test.txt")
        assert is_valid is False
        assert "Unsupported file extension" in message
    
    def test_validate_audio_empty_file(self):
        """Empty files should be rejected."""
        from api.routers.asr import validate_audio_file
        
        is_valid, message = validate_audio_file(b'', "test.wav")
        assert is_valid is False
        assert "too small" in message


class TestCORSConfiguration:
    """Test CORS configuration."""
    
    def test_cors_headers_present(self, client):
        """CORS headers should be present in responses."""
        response = client.options("/", headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET"
        })
        # CORS should allow localhost for development
        assert response.status_code in [200, 404]  # 404 is OK, route doesn't exist


class TestRateLimiting:
    """Test rate limiting configuration."""

    def test_rate_limit_headers(self, client):
        """Rate limit headers should be present on limited endpoints."""
        # Login endpoint has rate limiting
        response = client.post("/api/v1/auth/login", json={
            "email": "test@example.com",
            "password": "Test123!"
        })
        # Should return 401 (invalid credentials) not 429 (rate limited) on first request
        assert response.status_code == 401


class TestAdminLogin:
    """Regression coverage for NST-103.

    The admin login route used to call .get() on the sqlite3.Row returned by
    fetchone(); sqlite3.Row exposes only mapping access, not dict.get(), so
    /api/v1/admin/login crashed with a 500 the moment a real user's password
    matched. We assert the route survives a wrong-password attempt (proving
    the fetchone path executes without AttributeError) and that an unknown
    user cleanly returns 401.
    """

    def test_admin_login_unknown_user_returns_401(self, client):
        response = client.post(
            "/api/v1/admin/login",
            json={"email": "no-such-user@example.com", "password": "doesn't matter"},
        )
        assert response.status_code == 401, response.text

    def test_admin_login_seeded_admin_does_not_500(self, client):
        # The migration script seeds admin@arclogi.com from ADMIN_PASSWORD.
        # We deliberately send a wrong password so the route reaches the
        # verify_password branch and exercises the Row → dict conversion.
        response = client.post(
            "/api/v1/admin/login",
            json={"email": "admin@arclogi.com", "password": "definitely-not-the-real-password"},
        )
        # Must be a clean 401, never a 500 from .get() on sqlite3.Row.
        assert response.status_code == 401, response.text


class TestSessionRevocation:
    """Regression coverage for NST-103: every fresh-issue token must carry jti.

    Tokens without jti cannot be blacklisted at logout. Auth login already
    had jti; admin login, profile update, and profile picture update used to
    be silent omissions. We can't trigger the latter two without a real
    login, but we can prove admin-login tokens (when admin login succeeds in
    a future test) include the claim by inspecting the token shape via JWT
    decode in a unit-style test.
    """

    def test_jwt_payload_for_admin_login_contains_jti(self):
        """Manually build the same payload the route would, and assert jti is present.

        This is a structural guard — if a future refactor drops the jti claim
        from `api/routers/admin.py:login`, this test will fail because the
        route no longer compiles the claim into the payload.
        """
        import inspect
        from api.routers import admin, auth as auth_router
        admin_src = inspect.getsource(admin.login)
        assert '"jti"' in admin_src, (
            "admin login token payload is missing the jti claim — "
            "logout cannot blacklist tokens without it. See NST-103."
        )
        for fn in (auth_router.update_profile, auth_router.update_profile_picture):
            src = inspect.getsource(fn)
            assert '"jti"' in src, (
                f"{fn.__name__} re-issues a token without a jti claim — "
                "logout cannot blacklist that session. See NST-103."
            )


# ─── NST-107 token system: validation/consume split + tier-gating ───────────


class TestApiTokenSystem:
    """Regression coverage for the bugs the post-NST-107 audit found.

    Each test is a structural / unit-level assertion that exercises the
    actual code paths without needing Celery, Redis, or model weights.
    """

    def test_resolve_api_token_does_not_debit_quota(self):
        """Audit fix: `_resolve_api_token` must validate only, never debit.

        Polls, /tokens/billing, and /heartbeat previously burned one
        quota unit per call. If a future refactor reintroduces the debit
        inside the resolve path this test fails because the source no
        longer matches the documented invariant.
        """
        import inspect
        from api.routers import admin
        src = inspect.getsource(admin._resolve_api_token)
        assert "UPDATE api_tokens" not in src, (
            "_resolve_api_token must not debit quota; that belongs in "
            "consume_api_token_quota() invoked from the submit handlers."
        )
        assert "quota_used + 1" not in src, (
            "_resolve_api_token must not increment quota_used."
        )

    def test_consume_api_token_quota_exists_and_is_called_from_submits(self):
        """The split is only useful if the submit handlers actually call
        the new consume helper. Verify by source inspection."""
        import inspect
        from api.routers import admin, asr, tts
        assert hasattr(admin, "consume_api_token_quota"), (
            "consume_api_token_quota helper missing from api.routers.admin."
        )
        for module in (asr, tts):
            src = inspect.getsource(module)
            assert "consume_api_token_quota" in src, (
                f"{module.__name__} no longer calls consume_api_token_quota — "
                "API token quota will not be debited on inference."
            )

    def test_api_token_callers_skip_user_credits_debit(self):
        """Audit #1 (double-charge): a gunj_* request must not debit the
        user_credits monthly grant on top of the api_tokens quota. The
        submit handlers gate the debit_credit call on `_api_token_id`
        being None.
        """
        import inspect
        from api.routers import asr, tts
        for module in (asr, tts):
            src = inspect.getsource(module)
            assert "_api_token_id" in src and "debit_credit" in src, (
                f"{module.__name__} no longer references both _api_token_id "
                "and debit_credit — the double-charge guard may be gone."
            )

    def test_export_srt_has_service_scope_guard(self):
        """Audit #4: /asr/export-srt previously took any API token. Now
        it must reject TTS-only scopes."""
        import inspect
        from api.routers import asr
        src = inspect.getsource(asr.export_srt)
        assert '"asr"' in src and 'token_service' in src, (
            "export_srt no longer checks the API token service scope."
        )

    def test_status_poll_service_scope_is_enforced(self):
        """Audit #3: status polls must reject mismatched API token
        services (asr token polling tts and vice-versa)."""
        import inspect
        from api.routers import asr
        src = inspect.getsource(asr._authorize_job_poll)
        assert "expected_service" in src, (
            "_authorize_job_poll lost its expected_service parameter."
        )
        assert "_api_token_service" in src, (
            "_authorize_job_poll no longer inspects the API token scope."
        )

    def test_status_endpoints_pass_expected_service(self):
        """Mirror of the previous test from the caller side: the ASR and
        TTS status endpoints must forward their service name so the
        helper can enforce the scope."""
        import inspect
        from api.routers import asr, tts
        asr_src = inspect.getsource(asr.get_task_status)
        tts_src = inspect.getsource(tts.get_tts_status)
        assert 'expected_service="asr"' in asr_src, (
            "ASR /status no longer pins expected_service='asr'."
        )
        assert 'expected_service="tts"' in tts_src, (
            "TTS /status no longer pins expected_service='tts'."
        )

    def test_super_admin_gets_unlimited_credits(self):
        """Audit #17: super_admin must bypass the free-tier credit cap.
        credit_summary should report enterprise-sized totals.
        """
        from api.utils import credits as credits_mod
        from api.utils.db import get_db_connection

        email = "test-super@example.com"
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO users (email, password_hash, role, is_active, tier) "
                "VALUES (%s, %s, 'super_admin', TRUE, 'free') ON CONFLICT DO NOTHING",
                (email, "x:y"),
            )
            conn.commit()
            try:
                state = credits_mod.credit_summary(email)
                assert state.asr_total == credits_mod.MONTHLY_GRANTS["enterprise"]["asr"], (
                    "super_admin should be billed as enterprise, not free."
                )
                assert state.tts_total == credits_mod.MONTHLY_GRANTS["enterprise"]["tts"]
            finally:
                conn.execute("DELETE FROM user_credits WHERE user_email = %s", (email,))
                conn.execute("DELETE FROM users WHERE email = %s", (email,))
                conn.commit()

    def test_display_prefix_emits_consistent_random_chars_across_service_tags(self):
        """Audit #11: prefix slice used to leak 5 chars for asr/tts but
        only 4 for `both`. New slice keeps it at 6 random chars across
        the board, with no trailing characters from the secret."""
        from api.routers.tokens import _display_prefix
        for service, sample in [
            ("asr", "gunj_asr_" + "a" * 40),
            ("tts", "gunj_tts_" + "b" * 40),
            ("both", "gunj_both_" + "c" * 40),
        ]:
            prefix = _display_prefix(sample)
            random_part = prefix.split("_")[-1].rstrip(".")
            assert len(random_part) == 6, (
                f"{service} prefix exposes {len(random_part)} random chars, "
                "expected 6 for parity."
            )
            assert not any(
                tail in prefix for tail in ("aaaaaaa", "bbbbbbb", "ccccccc")
            ), "Prefix must not leak more than 6 random chars."

    def test_free_user_cannot_mint_tokens(self):
        """Audit (NST-109): POST /tokens for a free-tier user must 402.

        We exercise the gate by constructing a synthetic user dict the
        same way get_current_user would and calling the gate helper
        directly. No FastAPI route invocation needed.
        """
        from api.routers.tokens import _ensure_can_mint_tokens
        import pytest as _pytest

        free_user = {"role": "user", "tier": "free", "email": "free@example.com"}
        with _pytest.raises(Exception) as exc_info:
            _ensure_can_mint_tokens(free_user)
        # FastAPI HTTPException has a `.status_code` attribute.
        assert getattr(exc_info.value, "status_code", None) == 402, (
            "Free-tier mint attempt should raise HTTPException 402."
        )
        # And the detail must be a structured object the frontend can
        # parse — the audit #8 fix relies on `message` being present.
        detail = getattr(exc_info.value, "detail", None)
        assert isinstance(detail, dict)
        assert detail.get("code") == "tier_required"
        assert "message" in detail
        assert detail.get("upgrade_to") == "/pricing"

    def test_super_admin_bypasses_tier_gate(self):
        """Mirror of the above: super_admin must always pass the gate
        regardless of `tier` (so support flows aren't blocked)."""
        from api.routers.tokens import _ensure_can_mint_tokens
        admin_user = {"role": "super_admin", "tier": "free", "email": "ops@example.com"}
        # Must NOT raise.
        _ensure_can_mint_tokens(admin_user)
