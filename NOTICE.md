# Notices

Required Notice: Copyright 2026 Arclogi Pvt. Ltd. (https://www.arclogi.com)

## What the license covers

Arclogi's own source code and documentation in this repository are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Any commercial use needs a separate license from Arclogi: info@arclogi.com.

## What the license does not cover

The material below belongs to others and stays under its own terms. The PolyForm license does not add restrictions to it or grant rights in it.

| Material | Where | Terms |
|---|---|---|
| Nepali speech recordings and transcripts from [OpenSLR SLR54](https://openslr.org/54/), Copyright 2016, 2017, 2018 Google, Inc. | `data/`, `utt_spk_text.tsv`, and the subsets in `filtered.tsv`, `asr/filtered.tsv` and `bench/refs.tsv` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `data/` and the subset files hold a selection of the original set, and the audio is stored as FLAC. |
| Fonts (Chillax, Basier Square Mono), third-party icons and logos | `web/public/`, `web/src/assets/`, and fonts embedded in `web/src/index.css` | Their owners' terms |
| Python and npm dependencies | Installed separately | Each package's own license |

## Models

Model weights are not included in this repository, and this license does not cover them. The speech-recognition model is fine-tuned from [facebook/mms-300m](https://huggingface.co/facebook/mms-300m), which is licensed CC BY-NC 4.0 (noncommercial). A commercial license from Arclogi for this code does not grant commercial rights to that base model.
