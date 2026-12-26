import asyncio
import contextlib
import logging
import json
import pathlib
import time
import os
import redis
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.openapi.utils import get_openapi
from jose import jwt, JWTError

from api.routers import asr, tts, admin, auth, training, mlops, google_auth, tokens
from api.routers import billing
from api.routers.admin import get_real_ip, limiter
from api.services import asr_service, tts_service, telemetry_service
from api.utils.config import settings
from api.utils.logger import access_logger
from api.utils.db import get_db_connection
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


_DEV_SECRET = "arclogi-lab-neural-secret-key-2026-default-dev"


def _validate_model_paths() -> None:
    """Validate configured model artifact paths at startup.

    Paths are env-driven (``TTS_CHECKPOINT_PATH`` / ``TTS_CONFIG_PATH`` /
    ``ASR_MODEL_PATH``), so a deployment can point at any on-disk layout. The
    gateway itself does not load weights (the Celery inference workers do, and
    ``/ready`` gates on a successful preload), so a missing path here is a loud
    warning rather than a hard-fail — the API still serves health, auth, and
    admin while weights are being placed. Misconfiguration surfaces at boot
    instead of silently as a 503 from ``/ready`` later.
    """
    expected = {
        "ASR_MODEL_PATH": os.path.join(settings.ASR_MODEL_PATH, "model.safetensors"),
        "TTS_CHECKPOINT_PATH": settings.TTS_CHECKPOINT_PATH,
        "TTS_CONFIG_PATH": settings.TTS_CONFIG_PATH,
    }
    missing = {name: path for name, path in expected.items() if not os.path.isfile(path)}
    if missing:
        for name, path in missing.items():
            logger.warning(
                "Model path validation: %s -> %s is missing. Inference will be "
                "unavailable until the weights are placed; /ready will report 503.",
                name, path,
            )
    else:
        logger.info("Model path validation: all configured ASR/TTS artifacts present.")


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing API Gateway...")
    if settings.SECRET_KEY == _DEV_SECRET:
        # Hard-fail in every environment — the dev placeholder is committed to
        # the public repo, so any deployment running with it has trivially
        # forgeable JWTs. Previously this only blocked DOCKER_ENV=production,
        # which made every other deployment silently insecure (see security
        # audit C2).
        raise RuntimeError(
            "SECRET_KEY is the public dev placeholder; refusing to start. "
            "Set a real key in .env: `python -c \"import secrets; print(secrets.token_urlsafe(32))\"` "
            "and re-run."
        )
    _validate_model_paths()
    broadcast_task = asyncio.create_task(telemetry_service.broadcast_stats())
    yield
    logger.info("Shutting down API Gateway...")
    broadcast_task.cancel()


app = FastAPI(
    title=settings.API_TITLE,
    description="API for Nepali ASR and TTS",
    version=settings.API_VERSION,
    lifespan=lifespan,
    swagger_ui_parameters={"persistAuthorization": True},
    # Define Security Schemes for 'Locked' icons in Swagger
    swagger_ui_oauth2_redirect_url="/api/auth/login",
    docs_url="/api/docs",  # Versioned docs path
    redoc_url="/api/redoc",
)


# Global Security Scheme (Locks)
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }
    }
    # Apply lock to all endpoints except public auth ones
    public_routes = ["/api/auth/login", "/api/auth/signup", "/api/admin/login"]
    for path in openapi_schema["paths"]:
        if path in public_routes:
            continue
        for method in openapi_schema["paths"][path]:
            openapi_schema["paths"][path][method]["security"] = [{"BearerAuth": []}]

    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi

# Attach limiter to app state and register error handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# --- Global Middleware ---

# --- Middleware Helpers ---


def check_ip_blocking(client_ip: str) -> bool:
    """Look up `client_ip` in the blocked_ips table using canonical form.

    Previously compared with `LOWER(ip) = LOWER(%s)`, which is meaningless
    for IPv4 and unreliable for IPv6 (`::ffff:1.2.3.4` vs `0:0:0:0:0:ffff:
    0102:0304`). We now normalize both sides to ipaddress.ip_address.compressed
    in Python and walk the table. The table is tiny (admin-curated) so the
    linear scan is fine. See audit finding H19.
    """
    try:
        settings_data = admin.load_system_settings()
        if not settings_data.get("ip_blocking_enabled"):
            return False
        normalized = admin._normalize_ip(client_ip)
        if not normalized:
            return False
        with get_db_connection() as conn:
            rows = conn.execute("SELECT ip FROM blocked_ips").fetchall()
        return any(admin._normalize_ip(r["ip"]) == normalized for r in rows)
    except Exception as e:
        logger.error(f"Governance Check Failure: {e}")
    return False


def log_request_to_db(
    user_email: str, method: str, path: str, status_code: int, duration: float, ip: str
):
    try:
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO api_requests (user_email, method, path, status_code, latency_ms, ip_address) "
                "VALUES (%s, %s, %s, %s, %s, %s)",
                (user_email, method, path, status_code, duration, ip)
            )
            conn.commit()
    except Exception as e:
        logger.error(f"DB Logging Error: {e}")


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()

    # 0. Check IP Blocking (Security Protocol) - Offloaded to thread pool
    client_ip = get_real_ip(request)
    loop = asyncio.get_event_loop()
    is_blocked = await loop.run_in_executor(None, check_ip_blocking, client_ip)

    if is_blocked:
        access_logger.warning(f"RESTRICTED_ACCESS_ATTEMPT IP:{client_ip} PATH:{request.url.path}")
        return Response(content="Forbidden: Identity restricted by laboratory governance.", status_code=403)

    # Extract user from JWT if present
    user_email = "anonymous"
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        try:
            token = auth_header.split(" ")[1]
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            user_email = payload.get("sub", "anonymous")
        except Exception:
            pass

    response = await call_next(request)

    duration = (time.time() - start_time) * 1000

    # Update real-time telemetry
    telemetry_service.record_request(duration)

    # 1. Physical File Log (Synchronous is fine for file-buffered I/O)
    access_logger.info(
        f"USER:{user_email} METHOD:{request.method} PATH:{request.url.path} "
        f"STATUS:{response.status_code} LATENCY:{duration:.2f}ms"
    )

    # 2. Database Log (Offloaded to prevent thread-blocking)
    if not request.url.path.startswith("/ws") and request.method != "OPTIONS":
        loop = asyncio.get_event_loop()
        loop.run_in_executor(
            None,
            log_request_to_db,
            user_email,
            request.method,
            request.url.path,
            response.status_code,
            duration,
            client_ip
        )

    return response


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# CORS Configuration - Configurable via environment variable
# Default to localhost for development, override with ALLOWED_ORIGINS env var
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "")
origins = []

if allowed_origins_env:
    # Parse comma-separated origins from environment
    origins = [origin.strip() for origin in allowed_origins_env.split(",")]
else:
    # Default development origins
    origins = [
        "http://localhost",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:80",
        "http://localhost:3000",
    ]

# Add common production patterns (exact origins only — wildcards not supported by CORSMiddleware)
production_origins = [
    "https://arclogi.com",
    "https://gunj.arclogi.com",
    "http://gunj.arclogi.com",
]

# Merge if not explicitly set
if not allowed_origins_env:
    origins.extend(production_origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    # Anchored and dot-escaped — previously `https://.*\.arclogi.com` matched
    # any string with "arclogiX.com" substring, e.g. `evilXarclogiYcom.tld`.
    # Audit C4. Sub-domain takeover anywhere under arclogi.com still grants
    # credentialed access, so prefer pinning exact origins in `origins` above.
    allow_origin_regex=r"^https://[a-z0-9-]+\.arclogi\.com$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "PUT", "PATCH", "OPTIONS"],
    # Explicit allow-list instead of '*'. With credentials=True browsers
    # reject the wildcard anyway, but stating the actual headers makes the
    # contract obvious and rejects surprise headers from JS.
    allow_headers=[
        "Accept",
        "Accept-Language",
        "Authorization",
        "Content-Language",
        "Content-Type",
        "X-API-Token",
        "X-Requested-With",
    ],
    expose_headers=["X-Latency-MS", "X-Request-ID", "X-Sample-Rate"],
)


# --- WebSocket Endpoints ---


@app.websocket("/ws/telemetry")
async def websocket_endpoint(websocket: WebSocket):
    # Check IP blocking before accepting connection
    client_ip = get_real_ip(websocket)
    loop = asyncio.get_event_loop()
    is_blocked = await loop.run_in_executor(None, check_ip_blocking, client_ip)

    if is_blocked:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    try:
        # 1. Enforce Handshake Timeout
        data = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
        message = json.loads(data)
        if message.get("type") != "AUTH" or not message.get("token"):
            await websocket.close(code=1008)
            return

        token = message["token"]
        # Audit C7: previously admitted "any valid laboratory identity",
        # including self-signup `staff` accounts and `user`s. Now restrict
        # to the operations roles that actually own the metrics. Also reject
        # `gunj_*` API tokens — those are for server-to-server calls, not
        # for a human watching dashboards.
        if token.startswith("gunj_"):
            await websocket.close(code=1008)
            return
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            if "sub" not in payload:
                raise JWTError("Missing identity claim")
            if not payload.get("jti"):
                # Pre-jti tokens cannot be revoked; treat as untrusted.
                raise JWTError("Missing jti")
            from api.utils.security import LaboratorySecurity
            if LaboratorySecurity.is_token_blacklisted(token):
                raise JWTError("Token blacklisted")
            role = (payload.get("role") or "").lower()
            if role not in {"super_admin", "researcher"}:
                logger.warning("WebSocket Telemetry: role %r not authorised", role)
                await websocket.close(code=1008)
                return
        except JWTError as je:
            logger.warning(f"WebSocket Auth Failed: {je}")
            await websocket.close(code=1008)
            return

        await telemetry_service.connect(websocket)
        while True:
            # Just keep connection alive, telemetry is pushed from service
            await websocket.receive_text()
    except (asyncio.TimeoutError, JWTError, json.JSONDecodeError, WebSocketDisconnect):
        await telemetry_service.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await telemetry_service.disconnect(websocket)

@app.get("/health", tags=["Health"], include_in_schema=False)
async def health_check():
    """
    Health check endpoint for container orchestration.
    Returns 200 OK if the process is alive.
    """
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "version": settings.API_VERSION,
        "checks": {"api": "ok"}
    }


@app.get("/ready", tags=["Health"], include_in_schema=False)
async def readiness_check():
    """
    Readiness check - returns 200 only if service can handle requests.

    Layered checks:
      1. Active rows exist in `model_versions` (DB registry).
      2. The artifacts a worker would load are on disk (file-existence guard).
      3. Database and Redis are reachable from the API gateway.
      4. At least one inference worker has *successfully preloaded* each
         model — proven by a TTL'd Redis flag the worker writes from
         `worker_ready` and refreshes via the heartbeat beat task. Without
         this, file-existence alone could pass while weights fail to parse.
    """
    checks = {
        "asr_registry": "not_ready",
        "tts_registry": "not_ready",
        "asr_weights": "missing",
        "asr_vocab": "missing",
        "asr_lm": "missing",
        "tts_weights": "missing",
        "tts_config": "missing",
        "database": "ok",
        "redis": "ok",
        "asr_worker": "not_ready",
        "tts_worker": "not_ready",
    }

    # Verify every file that a worker needs to load — DB rows alone are not sufficient.
    asr_weights_path = os.path.join(settings.ASR_MODEL_PATH, "model.safetensors")
    checks["asr_weights"] = "ready" if os.path.isfile(asr_weights_path) else "missing"

    checks["asr_vocab"] = "ready" if os.path.isfile(settings.ASR_VOCAB_PATH) else "missing"

    # KenLM: prefer .bin (faster startup), fall back to .arpa; informational only — greedy
    # decode still works without it but quality degrades significantly.
    lm_bin = os.path.splitext(settings.ASR_LM_BINARY)[0] + ".bin"
    if os.path.isfile(lm_bin):
        checks["asr_lm"] = "ready"
    elif os.path.isfile(settings.ASR_LM_BINARY):
        checks["asr_lm"] = "ready"
    else:
        checks["asr_lm"] = "missing"

    checks["tts_weights"] = "ready" if os.path.isfile(settings.TTS_CHECKPOINT_PATH) else "missing"
    checks["tts_config"] = "ready" if os.path.isfile(settings.TTS_CONFIG_PATH) else "missing"

    # Check DB
    try:
        with get_db_connection() as conn:
            asr_active = conn.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE").fetchone()
            tts_active = conn.execute("SELECT id FROM model_versions WHERE model_type = 'tts' AND is_active = TRUE").fetchone()

            checks["asr_registry"] = "ready" if asr_active else "no_active_model"
            checks["tts_registry"] = "ready" if tts_active else "no_active_model"
    except Exception as e:
        checks["database"] = f"error: {str(e)}"

    # Check Redis + active inference workers (proves model preload succeeded).
    try:
        from api.utils.redis_client import get_redis_client
        from api.celery_worker import WORKER_READY_KEY_FMT
        rc = get_redis_client()
        rc.ping()
        if rc.get(WORKER_READY_KEY_FMT.format(model_type="asr")) is not None:
            checks["asr_worker"] = "ready"
        if rc.get(WORKER_READY_KEY_FMT.format(model_type="tts")) is not None:
            checks["tts_worker"] = "ready"
    except Exception as e:
        checks["redis"] = f"error: {str(e)}"

    # asr_lm is informational — greedy decode works without it.
    is_ready = (
        checks["asr_registry"] == "ready"
        and checks["tts_registry"] == "ready"
        and checks["asr_weights"] == "ready"
        and checks["asr_vocab"] == "ready"
        and checks["tts_weights"] == "ready"
        and checks["tts_config"] == "ready"
        and checks["database"] == "ok"
        and checks["redis"] == "ok"
        and checks["asr_worker"] == "ready"
        and checks["tts_worker"] == "ready"
    )

    if not is_ready:
        return Response(
            content=json.dumps({"status": "not_ready", "checks": checks}),
            status_code=503,
            media_type="application/json",
        )

    return {"status": "ready", "checks": checks}


# Router registration with versioning
API_V1_PREFIX = "/api/v1"

app.include_router(asr.router, prefix=f"{API_V1_PREFIX}/asr", tags=["ASR v1"])
app.include_router(tts.router, prefix=f"{API_V1_PREFIX}/tts", tags=["TTS v1"])
app.include_router(admin.router, prefix=f"{API_V1_PREFIX}/admin", tags=["Admin v1"])
app.include_router(auth.router, prefix=f"{API_V1_PREFIX}/auth", tags=["Auth v1"])
app.include_router(google_auth.router, prefix=f"{API_V1_PREFIX}/auth", tags=["Google Auth v1"])
app.include_router(training.router, prefix=f"{API_V1_PREFIX}/training", tags=["Training v1"])
app.include_router(mlops.router, prefix=f"{API_V1_PREFIX}/mlops", tags=["MLOps v1"])
app.include_router(tokens.router, prefix=f"{API_V1_PREFIX}/tokens", tags=["API Tokens v1"])
app.include_router(billing.router, prefix=f"{API_V1_PREFIX}", tags=["Billing v1"])


@app.middleware("http")
async def api_version_redirect(request: Request, call_next):
    """Redirect /api/{service} to /api/v1/{service} for backward compatibility."""
    path = request.url.path
    if (
        path.startswith("/api/")
        and not path.startswith("/api/v")
        and not path.startswith("/api/docs")
        and not path.startswith("/api/redoc")
    ):
        # Extract service from path
        parts = path.split("/")
        if len(parts) >= 3:
            service = parts[2]
            if service in ["asr", "tts", "admin", "auth", "training", "mlops", "tokens", "billing"]:
                # Rewrite path internally instead of 307 redirect to preserve request body
                request.scope["path"] = path.replace(f"/api/{service}", f"/api/v1/{service}", 1)
    return await call_next(request)


@app.get("/", include_in_schema=False)
async def root():
    """Serve the React SPA index if dist exists, otherwise redirect to API docs."""
    _dist = pathlib.Path(__file__).parent.parent / "web" / "dist"
    if (_dist / "index.html").exists():
        from fastapi.responses import FileResponse
        return FileResponse(str(_dist / "index.html"))
    return RedirectResponse(url="/api/docs")


# ---------------------------------------------------------------------------
# SPA static asset serving — mounted last so all /api/... routes take priority.
# Activated only when the React build output (web/dist) is present on disk.
# On RunPod: upload web/dist to /workspace/nepali-stt-tts/web/dist after build.
# ---------------------------------------------------------------------------
_frontend_dist = pathlib.Path(__file__).parent.parent / "web" / "dist"
if _frontend_dist.exists():
    from fastapi.staticfiles import StaticFiles as _SF
    # Mount named asset sub-directories first so they resolve before the catch-all.
    _assets_dir = _frontend_dist / "assets"
    if _assets_dir.exists():
        app.mount("/assets", _SF(directory=str(_assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def _spa_fallback(full_path: str):
        """Return the SPA shell for any path not matched by an API route."""
        from fastapi.responses import FileResponse
        # `full_path` may hold `..` segments or an absolute path (`//etc/passwd`),
        # so only serve files that resolve to somewhere inside the build output.
        root = os.path.realpath(_frontend_dist)
        candidate = os.path.realpath(os.path.join(root, full_path))
        if candidate.startswith(root + os.sep) and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(root, "index.html"))
