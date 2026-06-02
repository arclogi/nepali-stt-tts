"""TTS determinism tests (NST-115, Description 1).

VITS sampling is stochastic, so the provider seeds the torch RNG from a stable
hash of (normalized text, speaker id) before each sentence. These tests cover:

  * the seed-derivation helper is stable and input-sensitive (unit, no weights);
  * seeding actually makes torch sampling reproducible (unit, no weights);
  * end-to-end: the same (text, voice) renders byte-identical audio
    (integration, requires the real VITS weights — skipped if absent).
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import torch

from api.ml.providers.vits import _stable_seed, _seed_rng
from api.utils.config import settings


class TestSeedDerivation:
    """`_stable_seed` must be deterministic, in-range, and input-sensitive."""

    @pytest.mark.unit
    def test_stable_across_calls(self):
        a = _stable_seed("नमस्ते संसार", "f_mfd_female")
        b = _stable_seed("नमस्ते संसार", "f_mfd_female")
        assert a == b

    @pytest.mark.unit
    def test_within_torch_seed_range(self):
        seed = _stable_seed("कुनै पनि पाठ", "m_chitwan")
        assert 0 <= seed <= 0x7FFFFFFF

    @pytest.mark.unit
    def test_text_changes_seed(self):
        assert _stable_seed("पाठ एक", "f_mfd_female") != _stable_seed("पाठ दुई", "f_mfd_female")

    @pytest.mark.unit
    def test_voice_changes_seed(self):
        assert _stable_seed("उही पाठ", "f_mfd_female") != _stable_seed("उही पाठ", "m_chitwan")


class TestSeedRng:
    """Seeding must make torch sampling reproducible."""

    @pytest.mark.unit
    def test_reseed_reproduces_samples(self):
        seed = _stable_seed("परीक्षण", "f_nepf_0546")
        _seed_rng(seed)
        first = torch.randn(8)
        _seed_rng(seed)
        second = torch.randn(8)
        assert torch.equal(first, second)

    @pytest.mark.unit
    def test_different_seed_differs(self):
        _seed_rng(1)
        a = torch.randn(8)
        _seed_rng(2)
        b = torch.randn(8)
        assert not torch.equal(a, b)


@pytest.mark.slow
@pytest.mark.integration
class TestEndToEndDeterminism:
    """Identical requests render byte-identical audio (needs real weights)."""

    @pytest.fixture(scope="class")
    def provider(self):
        if not (os.path.isfile(settings.TTS_CHECKPOINT_PATH)
                and os.path.isfile(settings.TTS_CONFIG_PATH)):
            pytest.skip("VITS weights not present; skipping end-to-end determinism test.")
        from api.ml.providers.vits import VITSProvider
        p = VITSProvider()
        p.load({
            "model_path": settings.TTS_CHECKPOINT_PATH,
            "config_path": settings.TTS_CONFIG_PATH,
            "device": "cpu",
        })
        return p

    def test_same_input_same_audio(self, provider):
        text, voice = "नमस्ते, यो परीक्षण हो।", "Sita"
        first = provider.infer(text, voice=voice)
        second = provider.infer(text, voice=voice)
        assert first["error"] is None and second["error"] is None
        assert first["audio_content"] == second["audio_content"]

    def test_different_voice_differs(self, provider):
        text = "नमस्ते, यो परीक्षण हो।"
        sita = provider.infer(text, voice="Sita")
        bibek = provider.infer(text, voice="Bibek")
        assert sita["audio_content"] != bibek["audio_content"]
