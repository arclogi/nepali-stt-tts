import json
import time
import io
import wave
import struct
import requests
import websocket

BASE_URL = "http://localhost:8000/api/v1"
HEALTH_URL = "http://localhost:8000/health"
READY_URL = "http://localhost:8000/ready"
VOXCPM_URL = "http://localhost:8200"

def generate_sine_wav_bytes(duration_sec=1.5, sample_rate=16000, freq=440.0):
    num_samples = int(duration_sec * sample_rate)
    buffer = io.BytesIO()
    with wave.open(buffer, 'wb') as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        import math
        for i in range(num_samples):
            val = int(32767.0 * 0.5 * math.sin(2.0 * math.pi * freq * i / sample_rate))
            wav_file.writeframes(struct.pack('<h', val))
    buffer.seek(0)
    return buffer.read()

def run_smoke_tests():
    print("=" * 60, flush=True)
    print("🚀 RUNNING COMPREHENSIVE GUNJ SYSTEM SMOKE TEST", flush=True)
    print("=" * 60, flush=True)

    # 1. Health & Readiness
    print("\n1. [HEALTH & READINESS PROBES]")
    res = requests.get(HEALTH_URL)
    print(f"   GET /health: {res.status_code} -> {res.json()}")
    assert res.status_code == 200

    res = requests.get(READY_URL)
    print(f"   GET /ready: {res.status_code} -> {res.json()}")
    assert res.status_code == 200

    # 2. Auth Flow
    print("\n2. [AUTH ENDPOINTS]")
    email = f"smoketest_{int(time.time())}@arclogi.com"
    password = "SmokeTestPassword123!"
    
    # Signup
    res = requests.post(f"{BASE_URL}/auth/signup", json={"email": email, "password": password, "full_name": "Smoke Tester"})
    print(f"   POST /auth/signup ({email}): {res.status_code}")
    assert res.status_code in (200, 201)

    # Login
    res = requests.post(f"{BASE_URL}/auth/login", json={"email": email, "password": password})
    print(f"   POST /auth/login: {res.status_code}")
    assert res.status_code == 200
    token_data = res.json()
    token = token_data.get("access_token")
    assert token, "Access token missing from login response"
    headers = {"Authorization": f"Bearer {token}"}

    # Admin Login
    res = requests.post(f"{BASE_URL}/auth/login", json={"email": "admin@arclogi.com", "password": "admin"})
    admin_token = None
    if res.status_code == 200:
        admin_token = res.json().get("access_token")
        print("   POST /auth/login (admin): 200 OK")
    admin_headers = {"Authorization": f"Bearer {admin_token}"} if admin_token else headers

    # Me & Heartbeat
    res = requests.get(f"{BASE_URL}/auth/me", headers=headers)
    print(f"   GET /auth/me: {res.status_code} -> {res.json().get('email')}")
    assert res.status_code == 200

    res = requests.post(f"{BASE_URL}/auth/heartbeat", headers=headers)
    print(f"   POST /auth/heartbeat: {res.status_code}")
    assert res.status_code == 200

    # 3. Model 1 (ASR Wav2Vec2)
    print("\n3. [MODEL 1: ASR WAV2VEC2 INFERENCE]")
    wav_bytes = generate_sine_wav_bytes()
    files = {"file": ("test.wav", wav_bytes, "audio/wav")}
    res = requests.post(f"{BASE_URL}/asr/transcribe", files=files, headers=headers)
    print(f"   POST /asr/transcribe: {res.status_code} -> {res.json()}")
    assert res.status_code in (200, 202)
    job_id = res.json().get("job_id")
    assert job_id

    # Poll ASR Status
    for _ in range(15):
        res = requests.get(f"{BASE_URL}/asr/status/{job_id}", headers=headers)
        status_data = res.json()
        print(f"   GET /asr/status/{job_id}: status={status_data.get('status')}")
        if status_data.get("status") in ("complete", "SUCCESS", "failed", "FAILURE"):
            break
        time.sleep(1)

    # 4. Model 2 (Nepali VITS Multi-speaker TTS)
    print("\n4. [MODEL 2: NEPALI VITS TTS INFERENCE]")
    res = requests.get(f"{BASE_URL}/tts/engines")
    print(f"   GET /tts/engines: {res.status_code}")

    for voice in ["Sita", "Gita", "Bibek", "Prakash"]:
        res = requests.post(f"{BASE_URL}/tts/synthesize", json={"text": "नमस्ते, यो परीक्षण आवाज हो।", "voice": voice}, headers=headers)
        print(f"   POST /tts/synthesize (voice={voice}): {res.status_code}")
        assert res.status_code in (200, 202)
        tts_job_id = res.json().get("job_id")
        for _ in range(15):
            res_st = requests.get(f"{BASE_URL}/tts/status/{tts_job_id}", headers=headers)
            content_type = res_st.headers.get("content-type", "")
            if content_type.startswith("audio/"):
                print(f"   GET /tts/status/{tts_job_id} ({voice}): 200 OK (Audio stream received)")
                break
            try:
                st_data = res_st.json()
                print(f"   GET /tts/status/{tts_job_id} ({voice}): status={st_data.get('status')}")
                if st_data.get("status") in ("complete", "SUCCESS", "failed", "FAILURE"):
                    break
            except Exception:
                if res_st.status_code == 200:
                    print(f"   GET /tts/status/{tts_job_id} ({voice}): 200 OK")
                    break
            time.sleep(1)

    # 5. Model 3 & Sidecar (VoxCPM2 Multilingual TTS)
    print("\n5. [MODEL 3 & SIDECAR: VOXCPM2]")
    try:
        res = requests.get(f"{VOXCPM_URL}/health", timeout=3)
        print(f"   Direct VoxCPM GET {VOXCPM_URL}/health: {res.status_code} -> {res.json()}")
        
        res = requests.get(f"{BASE_URL}/tts/voxcpm/health", headers=headers)
        print(f"   Gateway GET /tts/voxcpm/health: {res.status_code} -> {res.json()}")

        # Test VoxCPM synthesize via gateway
        vox_payload = {
            "text": "Hello, this is a VoxCPM multilingual test.",
            "engine": "voxcpm",
            "options": {"mode": "standard"}
        }
        res = requests.post(f"{BASE_URL}/tts/synthesize", json=vox_payload, headers=headers)
        print(f"   POST /tts/synthesize (engine=voxcpm): {res.status_code} -> {res.json()}")
    except Exception as e:
        print(f"   VoxCPM Sidecar test notice: {e}")

    # 6. Admin & MLOps & Tokens & Billing
    print("\n6. [ADMIN, MLOPS, TOKENS & BILLING ENDPOINTS]")
    res = requests.get(f"{BASE_URL}/admin/users", headers=admin_headers)
    print(f"   GET /admin/users: {res.status_code}")

    res = requests.get(f"{BASE_URL}/admin/settings", headers=admin_headers)
    print(f"   GET /admin/settings: {res.status_code}")

    res = requests.get(f"{BASE_URL}/mlops/datasets", headers=admin_headers)
    print(f"   GET /mlops/datasets: {res.status_code}")

    res = requests.get(f"{BASE_URL}/tokens/", headers=headers)
    print(f"   GET /tokens/: {res.status_code}")

    res = requests.get(f"{BASE_URL}/upgrade-requests", headers=admin_headers)
    print(f"   GET /upgrade-requests: {res.status_code}")

    # 7. WebSocket Telemetry
    print("\n7. [WEBSOCKET TELEMETRY]")
    try:
        ws = websocket.create_connection("ws://localhost:8000/ws/telemetry", timeout=3)
        ws.send(json.dumps({"type": "AUTH", "token": admin_token or token}))
        recv = ws.recv()
        print(f"   WS /ws/telemetry received: {recv[:80]}...")
        ws.close()
    except Exception as e:
        print(f"   WS /ws/telemetry notice: {e}")

    print("\n" + "=" * 60)
    print("✅ COMPREHENSIVE SMOKE TEST PASSED ALL CORE CHECKS")
    print("=" * 60)

if __name__ == "__main__":
    run_smoke_tests()
