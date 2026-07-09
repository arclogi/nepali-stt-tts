"""NST-117 D3 — inference cache unit tests (no real Redis required)."""
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from api.services import inference_cache as cache


class _FakeRedis:
    """Minimal in-memory stand-in for RedisClientWithRetry (get/set)."""
    def __init__(self):
        self.store = {}

    def get(self, key, default=None):
        return self.store.get(key, default)

    def set(self, key, value, ex=None):
        self.store[key] = value
        return True


@pytest.fixture
def fake_redis(monkeypatch):
    fake = _FakeRedis()
    monkeypatch.setattr("api.utils.redis_client.get_redis_client", lambda: fake)
    return fake


# --- key builders ----------------------------------------------------------

@pytest.mark.unit
def test_keys_require_model_id():
    assert cache.asr_key(b"audio", None) is None
    assert cache.tts_key("hi", "Sita", 1.0, 0.0, None) is None


@pytest.mark.unit
def test_asr_key_deterministic_and_content_sensitive():
    a = cache.asr_key(b"same", "m1")
    assert a == cache.asr_key(b"same", "m1")
    assert a != cache.asr_key(b"different", "m1")
    assert a != cache.asr_key(b"same", "m2")          # model_id namespacing


@pytest.mark.unit
def test_tts_key_includes_voice_tempo_pitch():
    base = cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m1")
    assert base == cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m1")
    assert base != cache.tts_key("नमस्ते", "Gita", 1.0, 0.0, "m1")   # voice
    assert base != cache.tts_key("नमस्ते", "Sita", 1.5, 0.0, "m1")   # tempo
    assert base != cache.tts_key("नमस्ते", "Sita", 1.0, 2.0, "m1")   # pitch
    assert base != cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m2")   # model_id


# --- ASR round-trip --------------------------------------------------------

@pytest.mark.unit
def test_asr_roundtrip_marks_cached_and_zeros_latency(fake_redis):
    key = cache.asr_key(b"audio", "m1")
    result = {"transcription": "नमस्ते संसार", "confidence": 0.99, "latency_ms": 1234, "rtf": 0.06}
    cache.set_asr(key, result)
    hit = cache.get_asr(key)
    assert hit["transcription"] == "नमस्ते संसार"
    assert hit["cached"] is True
    assert hit["latency_ms"] == 0
    assert cache.get_asr(cache.asr_key(b"other", "m1")) is None


@pytest.mark.unit
def test_asr_error_results_not_cached(fake_redis):
    key = cache.asr_key(b"audio", "m1")
    cache.set_asr(key, {"transcription": "Error: ASR Model not loaded.", "latency_ms": 0})
    assert cache.get_asr(key) is None
    cache.set_asr(key, {"transcription": "Internal engine error (trace_id=abc).", "trace_id": "abc"})
    assert cache.get_asr(key) is None


# --- TTS round-trip --------------------------------------------------------

@pytest.mark.unit
def test_tts_roundtrip_preserves_audio_and_sample_rate(fake_redis):
    key = cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m1")
    audio = bytes(range(256)) * 4   # arbitrary binary payload
    cache.set_tts(key, {"audio_content": audio, "sample_rate": 22050, "latency_ms": 999, "error": None})
    hit = cache.get_tts(key)
    assert hit["audio_content"] == audio
    assert hit["sample_rate"] == 22050
    assert hit["cached"] is True
    assert hit["latency_ms"] == 0
    assert hit["error"] is None


@pytest.mark.unit
def test_tts_error_results_not_cached(fake_redis):
    key = cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m1")
    cache.set_tts(key, {"audio_content": None, "error": "boom"})
    assert cache.get_tts(key) is None
    cache.set_tts(key, {"audio_content": b"", "error": None})   # empty audio
    assert cache.get_tts(key) is None


# --- poisoned / corrupt entries fall back to compute -----------------------

@pytest.mark.unit
def test_corrupt_cache_entries_return_none_not_crash(fake_redis):
    asr_k = cache.asr_key(b"audio", "m1")
    tts_k = cache.tts_key("नमस्ते", "Sita", 1.0, 0.0, "m1")
    # Non-dict JSON (poison / key collision) must not raise — fall back to compute.
    fake_redis.store[asr_k] = b'["not", "a", "dict"]'
    assert cache.get_asr(asr_k) is None
    fake_redis.store[asr_k] = b'"a string"'
    assert cache.get_asr(asr_k) is None
    fake_redis.store[asr_k] = b'not json at all'
    assert cache.get_asr(asr_k) is None
    # Truncated / garbage TTS frame must not crash.
    fake_redis.store[tts_k] = b'\x00\x00\x00\xffshort'   # header_len far exceeds payload
    assert cache.get_tts(tts_k) is None
    fake_redis.store[tts_k] = b'\x00'                      # < 4 bytes
    assert cache.get_tts(tts_k) is None


# --- enable flag -----------------------------------------------------------

@pytest.mark.unit
def test_enabled_reflects_settings(monkeypatch):
    from api.utils.config import settings
    monkeypatch.setattr(settings, "INFERENCE_CACHE_ENABLED", False, raising=False)
    assert cache.enabled() is False
    monkeypatch.setattr(settings, "INFERENCE_CACHE_ENABLED", True, raising=False)
    assert cache.enabled() is True
