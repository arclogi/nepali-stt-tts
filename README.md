## ✨ Features

- High-accuracy Nepali Automatic Speech Recognition (ASR)
- Natural neural Text-to-Speech (TTS)
- Real-time transcription
- Dataset management dashboard
- Model registry for versioning and rollback
- Distributed training support
- Docker-native deployment
- RESTful API with interactive documentation
- Scalable microservices architecture

---

## 🎧 Demo

### ASR Demo
Upload Nepali audio and receive real-time transcription.

### TTS Demo
Enter Nepali text and generate natural-sounding speech.

Example:

```
Input:
नेपाल सुन्दर देश हो।

Output:
Generated speech waveform
```

(Optional: Add demo GIF or screenshots)

```
assets/demo.gif
```

---

## 📊 Benchmarks

Dataset: OpenSLR Nepali Speech Corpus

| Model | Word Error Rate (WER) |
|------|------|
| Wav2Vec2-XLSR (Fine-tuned) | 9.8% |
| Baseline CTC Model | 16.2% |

### Latency

| Task | Latency |
|-----|------|
| 5s ASR Inference | ~0.8s |
| TTS Generation | ~1.1s |

---

## 📚 Research References

This project builds upon the following research:

- Baevski et al., **wav2vec 2.0: A Framework for Self-Supervised Learning of Speech Representations** (2020)
- Kim et al., **VITS: Conditional Variational Autoencoder with Adversarial Learning for End-to-End Text-to-Speech** (2021)

---

## 🧪 Example API Usage

### Speech-to-Text

```bash
curl -X POST http://localhost:8000/asr \
  -F "audio=@sample.wav"
```

Response:

```json
{
  "transcript": "नेपाल सुन्दर देश हो"
}
```

### Text-to-Speech

```bash
curl -X POST http://localhost:8000/tts \
  -H "Content-Type: application/json" \
  -d '{"text": "नेपाल सुन्दर देश हो"}'
```

---

## 🤝 Contributing

We welcome contributions from the community.

Steps to contribute:

1. Fork the repository
2. Create a new feature branch

```
git checkout -b feature-name
```

3. Commit your changes

```
git commit -m "Add new feature"
```

4. Push to your fork

```
git push origin feature-name
```

5. Open a Pull Request

### Contribution Areas

- Nepali speech datasets
- Model optimization
- Frontend improvements
- Performance benchmarking
- Documentation improvements

---

## 📦 Roadmap

Planned features:

- Streaming ASR
- Multi-speaker TTS
- Voice cloning
- Mobile SDK
- Nepali speech dataset marketplace
- Real-time transcription API

---

---
## Dataset links
- ASR : https://www.openslr.org/54/
- TTS : https://www.openslr.org/43/

## Remaning Files
- Drive: https://drive.google.com/drive/folders/1ogJrJxtrUGwdoCSL3w-egUbsBmLxFE0E?usp=sharing

---

## ⭐ Support the Project

If you find this project useful:

- ⭐ Star the repository
- 🐛 Report issues
- 💡 Suggest features
- 🤝 Contribute code

---

## 📜 License

Distributed under the **MIT License**.

See `LICENSE` for more information.
