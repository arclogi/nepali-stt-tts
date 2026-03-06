from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from api.services.telemetry_service import telemetry_service
import random

router = APIRouter()

# Mock settings storage
system_settings = {
    "asr_enabled": True,
    "tts_enabled": False,
    "model_version": "wav2vec2-nepali-v1.0",
    "maintenance_mode": False,
    "max_upload_size": "10MB"
}

class SettingsUpdate(BaseModel):
    key: str
    value: str | bool

@router.get("/settings")
async def get_settings():
    return system_settings

@router.get("/stats")
async def get_system_stats():
    return {
        "uptime": "1d 2h 30m",
        "requests": random.randint(100, 1000),
        "cpu_usage": f"{random.randint(10, 80)}%",
        "memory_usage": f"{random.randint(20, 60)}%"
    }

@router.get("/users")
async def get_users():
    return [
        {"id": 1, "username": "admin", "role": "admin", "status": "active"},
        {"id": 2, "username": "user1", "role": "user", "status": "active"},
        {"id": 3, "username": "user2", "role": "user", "status": "inactive"}
    ]

@router.get("/audit-logs")
async def get_audit_logs():
    return telemetry_service.audit_logs

@router.post("/settings/update")
async def update_settings(update: SettingsUpdate, request: Request):
    if update.key not in system_settings:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    old_val = system_settings[update.key]
    system_settings[update.key] = update.value
    
    # Log the action
    telemetry_service.log_action(
        admin_id="admin_01", 
        action=f"Update {update.key}", 
        old_val=old_val, 
        new_val=update.value, 
        ip=request.client.host
    )
    
    return {"message": f"Setting {update.key} updated successfully", "new_value": update.value}
