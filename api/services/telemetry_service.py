import asyncio
import random
import time
import logging
from typing import List, Dict
from fastapi import WebSocket

logger = logging.getLogger(__name__)

class TelemetryService:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.audit_logs: List[Dict] = []
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        async with self._lock:
            self.active_connections.append(websocket)
        logger.info(f"New telemetry link established. Total active: {len(self.active_connections)}")

    async def disconnect(self, websocket: WebSocket):
        async with self._lock:
            if websocket in self.active_connections:
                self.active_connections.remove(websocket)
        logger.info(f"Telemetry link severed. Total active: {len(self.active_connections)}")

    async def broadcast_stats(self):
        logger.info("Initializing neural telemetry broadcast loop...")
        while True:
            try:
                if self.active_connections:
                    stats = {
                        "type": "TELEMETRY",
                        "data": {
                            "timestamp": time.time(),
                            "cpu_usage": random.randint(15, 35),
                            "memory_usage": random.randint(42, 48),
                            "gpu_utilization": random.randint(5, 92),
                            "gpu_temp": random.randint(50, 68),
                            "vram_usage": random.randint(1024, 4096),
                            "inference_queue": random.randint(0, 3),
                            "avg_latency": round(random.uniform(0.12, 0.28), 2),
                            "requests_per_sec": round(random.uniform(10, 40), 1)
                        }
                    }
                    
                    # Create a copy to iterate safely
                    async with self._lock:
                        targets = list(self.active_connections)
                    
                    for connection in targets:
                        try:
                            await connection.send_json(stats)
                        except Exception:
                            await self.disconnect(connection)
                
                await asyncio.sleep(1) # Frequency: 1Hz
            except Exception as e:
                logger.error(f"Telemetry broadcast error: {e}")
                await asyncio.sleep(5)

    def log_action(self, admin_id: str, action: str, old_val: any, new_val: any, ip: str):
        log_entry = {
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "admin_id": admin_id,
            "action": action,
            "old_value": old_val,
            "new_value": new_val,
            "ip": ip
        }
        self.audit_logs.insert(0, log_entry)
        if len(self.audit_logs) > 50:
            self.audit_logs.pop()

telemetry_service = TelemetryService()
