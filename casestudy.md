Completed
AI / Speech Technology
Gunj — Nepali Speech Intelligence Platform
Bridging the Nepali language gap with production-grade speech recognition and neural voice synthesis

Client

Arclogi Pvt. Ltd.

Category

AI / Speech Technology

Engagement

Custom AI platform development

Stack

Python · FastAPI · Celery · Redis · React

Discuss a Similar Project
Gunj — Nepali Speech Intelligence Platform by Arc Logi
Project Overview

Bridging the Nepali language gap with a production-grade speech platform that combines fine-tuned automatic speech recognition and neural text-to-speech, giving researchers, institutions, and the public reliable access to Nepali speech AI for the first time.

Challenge, Solution & Result
The problem that needed solving, what Arc Logi built, and what changed.

Challenge
Nepali, spoken by over 17 million people, was critically underserved by mainstream speech AI — no accurate, production-ready ASR or TTS existed for the language.

Solution
Built Gunj end-to-end: fine-tuned Wav2Vec2 MMS-300M on Nepali speech corpora with a KenLM 4-gram language model, trained a multi-speaker VITS neural TTS engine with four selectable Nepali voices, and delivered both behind a scalable queue-based inference platform with a polished web interface.

Result
A fully operational Nepali speech platform live on cloud infrastructure, handling concurrent users with real-time job polling, rate limiting, and administrator controls.

Key Features
Core functionalities that made this project successful

Nepali ASR (Wav2Vec2 + KenLM)

Neural TTS (VITS Multi-Speaker · 4 Voices)

Async Queue-based Inference

MLOps & Model Versioning

Role-based Access Control

SRT Subtitle Export

Technology Stack
Core technologies and implementation layers used for this delivery.

ML & Backend
Python 3.10
FastAPI
Celery
Wav2Vec2 MMS-300M
VITS Neural TTS
KenLM 4-gram LM
Database & Cache
SQLite (WAL mode)
Redis
Frontend
React 19
TypeScript
Tailwind CSS 4
Infrastructure
Docker
Azure VM
Nginx (SSL)
Project Preview
Selected interface views from the product and current implementation.


Gunj speech platform product preview
Gunj speech platform product preview

Project Outcomes
Operational improvements and delivery outcomes from this work.

300M-param ASR model fine-tuned for Nepali

86M-param multi-speaker VITS neural TTS engine (4 voices)

<3 s typical inference latency

24/7 cloud-hosted with SSL

Dual access model: guest + authenticated
