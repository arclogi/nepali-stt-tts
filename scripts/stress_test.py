import asyncio
import httpx
import time
import base64
import random
import sys
from tqdm.asyncio import tqdm

# Updated to V1 endpoints
API_BASE = "http://localhost:8000/api/v1"
TTS_URL = f"{API_BASE}/tts/synthesize"
ASR_URL = f"{API_BASE}/asr/transcribe"

# Nepali test data
TTS_TEXTS = [
    "नेपाल दक्षिण एशियामा अवस्थित एक सुन्दर देश हो।",
    "प्रविधिले संसारलाई परिवर्तन गरिरहेको छ।",
    "हामीले हाम्रो भाषा र संस्कृतिलाई माया गर्नुपर्छ।",
    "सगरमाथा नेपालको गौरव हो।"
]

async def stress_tts(client, pbar):
    try:
        text = random.choice(TTS_TEXTS)
        resp = await client.post(TTS_URL, json={"text": text, "voice": random.choice(["Sita", "Gita", "Bibek", "Prakash"])})
        if resp.status_code == 200:
            job_id = resp.json().get("job_id")
            # Poll for completion
            for _ in range(120): # 60 seconds max
                status_resp = await client.get(f"{API_BASE}/tts/status/{job_id}")
                # TTS status returns binary on success (audio/wav)
                if status_resp.status_code == 200 and status_resp.headers.get("content-type") == "audio/wav":
                    return True
                
                status_data = status_resp.json()
                if status_data.get("status") == "FAILURE":
                    print(f"TTS Job {job_id} failed: {status_data.get('error')}")
                    return False
                await asyncio.sleep(0.5)
            return False
        else:
            print(f"TTS Request failed: {resp.status_code} {resp.text}")
            return False
    except Exception as e:
        conn.rollback()
        print(f"TTS Stress Exception: {e}")
        return False
    finally:
        pbar.update(1)

async def stress_asr(client, pbar):
    try:
        # Create a valid 1-second sine wave WAV in memory
        import struct
        import math
        import io
        import wave
        
        audio_data = bytearray()
        for i in range(16000):
            sample = int(32767.0 * math.sin(2.0 * math.pi * 440.0 * i / 16000.0))
            audio_data.extend(struct.pack('<h', sample))
        
        wav_io = io.BytesIO()
        with wave.open(wav_io, 'wb') as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(16000)
            wav_file.writeframes(audio_data)
        
        files = {"file": ("test.wav", wav_io.getvalue(), "audio/wav")}
        resp = await client.post(ASR_URL, files=files)
        if resp.status_code == 200:
            job_id = resp.json().get("job_id")
            for _ in range(120):
                status_resp = await client.get(f"{API_BASE}/asr/status/{job_id}")
                status_data = status_resp.json()
                if status_data.get("status") == "SUCCESS":
                    return True
                elif status_data.get("status") == "FAILURE":
                    print(f"ASR Job {job_id} failed: {status_data.get('error')}")
                    return False
                await asyncio.sleep(0.5)
            return False
        else:
            print(f"ASR Request failed: {resp.status_code} {resp.text}")
            return False
    except Exception as e:
        conn.rollback()
        print(f"ASR Stress Exception: {e}")
        return False
    finally:
        pbar.update(1)

async def main(concurrency=5):
    async with httpx.AsyncClient(timeout=60.0) as client:
        print(f"Starting Laboratory Stress Test (Concurrency: {concurrency})...")
        pbar = tqdm(total=concurrency * 2)
        
        tasks = []
        for _ in range(concurrency):
            tasks.append(stress_tts(client, pbar))
            tasks.append(stress_asr(client, pbar))
            
        results = await asyncio.gather(*tasks)
        pbar.close()
        
        success_count = results.count(True)
        fail_count = results.count(False)
        total = len(results)
        success_rate = (success_count / total * 100) if total > 0 else 0
        
        print(f"\nTest Complete.")
        print(f"Total Tasks: {total}")
        print(f"Success: {success_count}")
        print(f"Failures: {fail_count}")
        print(f"Success Rate: {success_rate:.2f}%")

if __name__ == "__main__":
    conc = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    asyncio.run(main(concurrency=conc))
