import asyncio
import time
import logging
import threading
import psutil
from typing import List, Dict
from fastapi import WebSocket
from starlette.websockets import WebSocketState
from api.utils.redis_client import get_redis_client

# torch is heavy (~600 MB on CPU wheels) and is only needed to report GPU
# metrics. Importing it at module load forced the API gateway, smoke tests,
# and CI to install/import torch even though they never serve inference.
# We import lazily inside _get_gpu_metrics so a torch-less environment can
# still run the gateway and tests.

logger = logging.getLogger(__name__)

# Redis client with retry logic
redis_client = get_redis_client()

class TelemetryService:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self._lock = asyncio.Lock()
        self._counter_lock = threading.Lock()
        self._request_count = 0
        self._latency_samples: List[float] = []
        self._last_reset = time.time()

    async def connect(self, websocket: WebSocket):
        async with self._lock:
            self.active_connections.append(websocket)
        logger.info(f"Neural telemetry link established. Active: {len(self.active_connections)}")

    async def disconnect(self, websocket: WebSocket):
        async with self._lock:
            if websocket in self.active_connections:
                self.active_connections.remove(websocket)
        logger.info(f"Telemetry link severed. Active: {len(self.active_connections)}")
        
        # Ensure WebSocket is actually closed
        try:
            if websocket.client_state != WebSocketState.DISCONNECTED:
                await websocket.close()
        except Exception:
            pass  # Already closed or closing

    def record_request(self, latency_ms: float):
        """Record a request for telemetry aggregation."""
        with self._counter_lock:
            self._request_count += 1
            self._latency_samples.append(latency_ms)
            # Keep only last 1000 samples to prevent memory bloat
            if len(self._latency_samples) > 1000:
                self._latency_samples = self._latency_samples[-1000:]

    def _get_gpu_metrics(self) -> Dict[str, int]:
        """Get real GPU metrics if available, fallback to zeros.

        torch is imported lazily so a gateway-only environment without the
        torch wheel installed can still serve telemetry — the GPU panel just
        renders zeros, which matches the CPU-only deployment shape.
        """
        gpu_util = 0
        vram_used = 0
        vram_total = 0

        try:
            import torch  # noqa: PLC0415 — deliberately lazy
        except ImportError:
            return {"gpu_utilization": 0, "vram_usage": 0, "vram_total": 0}

        if torch.cuda.is_available():
            try:
                gpu_util = torch.cuda.utilization(0) if hasattr(torch.cuda, 'utilization') else 0
                vram_used = torch.cuda.memory_allocated(0) // (1024 * 1024)
                vram_total = torch.cuda.get_device_properties(0).total_memory // (1024 * 1024)
            except Exception:
                pass
        elif hasattr(torch.backends, 'mps') and torch.backends.mps.is_available():
            # MPS doesn't expose detailed metrics, estimate from allocated memory
            try:
                vram_used = torch.mps.current_allocated_memory() // (1024 * 1024) if hasattr(torch.mps, 'current_allocated_memory') else 0
                vram_total = 8192  # Assume 8GB for Apple Silicon (common config)
            except Exception:
                pass

        return {
            "gpu_utilization": gpu_util,
            "vram_usage": vram_used,
            "vram_total": vram_total
        }

    async def broadcast_stats(self):
        logger.info("Initializing laboratory telemetry loop...")
        while True:
            try:
                current_time = time.time()
                elapsed = current_time - self._last_reset

                if self.active_connections:
                    # 1. Real System Metrics
                    cpu_usage = psutil.cpu_percent(interval=None)
                    ram_usage = psutil.virtual_memory().percent

                    # 2. Redis Queue Depth (Backlog)
                    try:
                        queue_depth = redis_client.llen("celery")
                    except Exception:
                        queue_depth = 0

                    # 3. Real GPU Metrics
                    gpu_metrics = self._get_gpu_metrics()

                    # 4. Calculate real requests per second and avg latency
                    # Do this BEFORE reset logic to ensure the last broadcast of the minute is accurate
                    if elapsed > 0:
                        requests_per_sec = round(self._request_count / elapsed, 1)
                        avg_latency = round(sum(self._latency_samples) / len(self._latency_samples), 2) if self._latency_samples else 0.0
                    else:
                        requests_per_sec = 0.0
                        avg_latency = 0.0

                    stats = {
                        "type": "TELEMETRY",
                        "data": {
                            "timestamp": current_time,
                            "cpu_usage": cpu_usage,
                            "memory_usage": ram_usage,
                            "queue_depth": queue_depth,
                            # Real GPU metrics
                            "gpu_utilization": gpu_metrics["gpu_utilization"],
                            "vram_usage": gpu_metrics["vram_usage"],
                            "vram_total": gpu_metrics["vram_total"],
                            "request_rate": requests_per_sec,
                            "avg_latency": avg_latency
                        }
                    }

                    async with self._lock:
                        targets = list(self.active_connections)

                    for connection in targets:
                        try:
                            await connection.send_json(stats)
                        except Exception:
                            await self.disconnect(connection)

                # Reset counters every 60 seconds (even if no active connections)
                if elapsed > 60:
                    with self._counter_lock:
                        self._request_count = 0
                        self._latency_samples = []
                        self._last_reset = current_time

                await asyncio.sleep(1)
            except Exception as e:
                logger.error(f"Telemetry loop error: {e}")
                await asyncio.sleep(5)

telemetry_service = TelemetryService()
