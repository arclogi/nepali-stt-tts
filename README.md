
# Whisper Transcription & Text-to-Speech Demo

A simple Streamlit app that:

- Transcribes audio files using OpenAI's Whisper (Tiny model, CPU-only)
- Converts user-input text to speech using `pyttsx3`
- Works fully offline (with local FFmpeg and TTS support)

## Features

- Audio file upload and language detection
- Accurate audio-to-text transcription
- Text-to-speech conversion and audio playback
- Download transcription as `.txt`

## Setup

```bash
git clone https://github.com/KritishDhital/whisper-transcription-demo.git
cd whisper-transcription-demo
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
````

Ensure FFmpeg is installed and its `/bin` path is added in `app.py`:

```python
os.environ["PATH"] += os.pathsep + r"C:/Path/To/ffmpeg/bin"
```

## Run

```bash
streamlit run app.py
```
