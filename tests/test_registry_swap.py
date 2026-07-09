"""Failure-safe hot-swap tests (NST-115, Description 3).

`ModelRegistry.activate` must keep the currently active model in place unless a
replacement Loads, Warms, and *Validates* successfully. These tests drive the
swap with fake providers (no real weights) covering:

  * a load failure leaves the prior active model untouched;
  * a warmup that returns an error dict (providers don't raise) aborts the swap;
  * a clean load+warmup swaps in the new provider and *retires* the old one by
    dropping the registry's reference to it (NOT calling unload() synchronously)
    so an in-flight request mid-infer() can't be use-after-unloaded (audit H10);
  * rollback re-activates the most recently archived model.
"""
import os
import sys
import uuid

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import api.ml.registry as registry_mod
from api.ml.registry import ModelRegistry
from api.utils.db import get_db_connection


# --- fakes -------------------------------------------------------------------

class _OldProvider:
    """Stand-in for the model already in production."""
    def __init__(self):
        self.model_id = "old-model"
        self.unloaded = False

    def unload(self):
        self.unloaded = True


def _make_provider_class(*, load_fail=False, infer_result=None):
    """Return a fresh provider class with configurable load/warmup behavior."""
    default = {"audio_content": b"RIFF-fake-wav", "error": None, "sample_rate": 22050}

    class _FakeProvider:
        def __init__(self):
            self.model_id = None
            self.unloaded = False

        def load(self, config):
            if load_fail:
                raise RuntimeError("simulated load failure")

        def infer(self, *args, **kwargs):
            return default if infer_result is None else infer_result

        def unload(self):
            self.unloaded = True

    return _FakeProvider


# --- fixtures ----------------------------------------------------------------

@pytest.fixture
def tts_row():
    """Insert a TTS model_versions row and clean it up afterwards."""
    model_id = str(uuid.uuid4())
    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO model_versions (id, model_type, version_tag, file_path, config_path, status) "
            "VALUES (?, 'tts', 'v-test-swap', ?, ?, 'staged')",
            (model_id, "tts/model/fake/model.pth", "tts/model/fake/config.json"),
        )
        conn.commit()
    yield model_id
    with get_db_connection() as conn:
        conn.execute("DELETE FROM model_versions WHERE id = ?", (model_id,))
        conn.commit()


@pytest.fixture
def reg(monkeypatch):
    """The registry singleton with a known old provider and stubbed artifact
    resolution. Restores active_models after the test."""
    r = ModelRegistry()
    old = _OldProvider()
    saved = r.active_models.get("tts")
    r.active_models["tts"] = old
    # Artifact resolution is filesystem-bound; bypass it for the fake paths.
    monkeypatch.setattr(registry_mod.ArtifactStorage, "resolve_path",
                        staticmethod(lambda uri: uri or None))
    yield r, old
    r.active_models["tts"] = saved


# --- tests -------------------------------------------------------------------

@pytest.mark.unit
def test_failed_load_keeps_active_model(reg, tts_row, monkeypatch):
    r, old = reg
    monkeypatch.setattr(r, "_get_provider_class",
                        lambda pn, mt: _make_provider_class(load_fail=True))

    assert r.activate(tts_row) is False
    assert r.active_models["tts"] is old
    assert old.unloaded is False


@pytest.mark.unit
def test_failed_warmup_keeps_active_model(reg, tts_row, monkeypatch):
    r, old = reg
    bad_warmup = {"audio_content": None, "error": "synthesis blew up"}
    monkeypatch.setattr(r, "_get_provider_class",
                        lambda pn, mt: _make_provider_class(infer_result=bad_warmup))

    assert r.activate(tts_row) is False
    assert r.active_models["tts"] is old
    assert old.unloaded is False
    # DB must not have been flipped to active for a model that never swapped in.
    with get_db_connection() as conn:
        row = conn.execute("SELECT is_active FROM model_versions WHERE id = ?", (tts_row,)).fetchone()
    assert row["is_active"] in (0, None)


@pytest.mark.unit
def test_successful_swap_replaces_and_retires_old(reg, tts_row, monkeypatch):
    r, old = reg
    monkeypatch.setattr(r, "_get_provider_class",
                        lambda pn, mt: _make_provider_class())

    assert r.activate(tts_row) is True
    assert r.active_models["tts"] is not old
    assert r.active_models["tts"].model_id == tts_row
    # H10: the old provider is retired by dropping the registry's reference, NOT
    # by calling unload() synchronously (which would null weights under an
    # in-flight infer()). So unload() must NOT have been invoked on swap.
    assert old.unloaded is False
    with get_db_connection() as conn:
        row = conn.execute("SELECT is_active FROM model_versions WHERE id = ?", (tts_row,)).fetchone()
    assert row["is_active"] == 1


@pytest.mark.unit
def test_rollback_reactivates_archived_model(reg, monkeypatch):
    r, old = reg
    archived_id = str(uuid.uuid4())
    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO model_versions (id, model_type, version_tag, file_path, config_path, status) "
            "VALUES (?, 'tts', 'v-archived', ?, ?, 'archived')",
            (archived_id, "tts/model/fake/model.pth", "tts/model/fake/config.json"),
        )
        conn.commit()
    monkeypatch.setattr(r, "_get_provider_class", lambda pn, mt: _make_provider_class())
    try:
        assert r.rollback("tts") is True
        assert r.active_models["tts"].model_id == archived_id
    finally:
        with get_db_connection() as conn:
            conn.execute("DELETE FROM model_versions WHERE id = ?", (archived_id,))
            conn.commit()


@pytest.mark.unit
def test_validate_warmup_rejects_bad_results():
    with pytest.raises(RuntimeError):
        ModelRegistry._validate_warmup("tts", None)
    with pytest.raises(RuntimeError):
        ModelRegistry._validate_warmup("tts", {"error": "boom"})
    with pytest.raises(RuntimeError):
        ModelRegistry._validate_warmup("tts", {"audio_content": None, "error": None})
    with pytest.raises(RuntimeError):
        ModelRegistry._validate_warmup("asr", {"transcription": "Error: Model not loaded."})
    # Good results must not raise.
    ModelRegistry._validate_warmup("tts", {"audio_content": b"x", "error": None})
    ModelRegistry._validate_warmup("asr", {"transcription": "नमस्ते", "error": None})
