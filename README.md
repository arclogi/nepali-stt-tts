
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
unter this code in terminal to get the whisper model
pip install -U openai-whisper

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
streamlit run prototype.py
```
Also required:

FFmpeg (for audio preprocessing)
Download from: https://ffmpeg.org/download.html
Add its /bin directory to system PATH or specify it manually in prototype.py.
Output
Transcribed text will be displayed on the screen

A .txt file can be downloaded

Converted speech will play in-browser and saved as user_speech.mp3



