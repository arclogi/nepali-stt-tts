from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask
from pydantic import BaseModel
from api.routers.admin import get_current_user, check_role, get_db_connection
from api.services.telemetry_service import redis_client
import asyncio
import uuid
import json
import os
import logging
import shutil
import zipfile
import tempfile

router = APIRouter()

# Hard caps for dataset upload — see audit C5. These are conservative; raise
# only after profiling typical legitimate datasets.
MAX_DATASET_ZIP_BYTES = 500 * 1024 * 1024          # 500 MB compressed
MAX_DATASET_UNCOMPRESSED_BYTES = 5 * 1024 ** 3      # 5 GB uncompressed
MAX_DATASET_ENTRIES = 100_000

# Artifact download cap — bigger than dataset to allow multi-GB model dirs,
# but still bounded so a single request can't blow the disk.
MAX_ARTIFACT_DIR_BYTES = 25 * 1024 ** 3             # 25 GB

class DatasetRegister(BaseModel):
    name: str
    path: str
    description: str = "Imported via MLOps"

class ModelAction(BaseModel):
    action: str # 'promote', 'discard', 'archive', 'shadow', 'rollback'
    shadow_percentage: int = 0

@router.get("/datasets", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_datasets(user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        datasets = conn.execute("SELECT * FROM datasets ORDER BY created_at DESC").fetchall()
    # Don't expose server filesystem paths to non-super_admin trainers (audit
    # H6): a leaked path under the uploads root enables ownership-bypass via
    # /datasets/register. super_admins keep full visibility for ops.
    is_super = (user.get("role") or "").lower() == "super_admin"
    out = []
    for d in datasets:
        row = dict(d)
        if not is_super:
            row.pop("path", None)
        out.append(row)
    return out

def _is_zip_symlink(info: zipfile.ZipInfo) -> bool:
    """Detect a unix symlink entry inside a zip by Unix mode bits."""
    # `external_attr` upper 16 bits hold the unix mode for Unix-created zips.
    # 0o120000 == S_IFLNK.
    return (info.external_attr >> 16) & 0o170000 == 0o120000


def _safe_extract_zip(zf: zipfile.ZipFile, dest: str) -> int:
    """Stream-extract a zip with traversal, symlink, and size guards.

    Returns total bytes written. Raises HTTPException on any policy violation.
    """
    abs_dest = os.path.abspath(dest)
    total_written = 0
    entry_count = 0

    members = zf.infolist()
    if len(members) > MAX_DATASET_ENTRIES:
        raise HTTPException(
            status_code=400,
            detail=f"ZIP has {len(members)} entries, exceeds limit of {MAX_DATASET_ENTRIES}.",
        )

    for info in members:
        entry_count += 1
        # 1. No symlinks. They can point outside dest after extraction.
        if _is_zip_symlink(info):
            raise HTTPException(status_code=400, detail="ZIP contains a symlink entry; rejected.")
        # 2. Strict path-traversal check on the full resolved path.
        name = info.filename
        if "\x00" in name:
            raise HTTPException(status_code=400, detail="ZIP entry name contains a NUL byte.")
        target = os.path.abspath(os.path.join(abs_dest, name))
        if not (target == abs_dest or target.startswith(abs_dest + os.sep)):
            raise HTTPException(status_code=400, detail="Path traversal in ZIP entry.")
        # 3. Per-entry size guard.
        if info.file_size > MAX_DATASET_UNCOMPRESSED_BYTES:
            raise HTTPException(status_code=400, detail="ZIP entry exceeds individual size cap.")
        # 4. Running total guard.
        total_written += info.file_size
        if total_written > MAX_DATASET_UNCOMPRESSED_BYTES:
            raise HTTPException(
                status_code=400,
                detail="ZIP uncompressed size exceeds cap (possible decompression bomb).",
            )

        # Directory entries
        if name.endswith("/"):
            os.makedirs(target, exist_ok=True)
            continue

        os.makedirs(os.path.dirname(target), exist_ok=True)
        # Final defence: stream the entry, abort if it lies about file_size.
        with zf.open(info, "r") as src, open(target, "wb") as out:
            written = 0
            while True:
                chunk = src.read(1024 * 1024)
                if not chunk:
                    break
                written += len(chunk)
                if written > info.file_size + 1:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP entry exceeds declared file_size (possible bomb).",
                    )
                out.write(chunk)
    return total_written


@router.post("/datasets/upload", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form("Uploaded via MLOps Dashboard"),
    user: dict = Depends(get_current_user),
):
    """Upload + extract a dataset ZIP into a server-owned temp directory.

    Hardened per audit C5. Guards:
      - filename: must end with `.zip`; the file is stored under a *server-
        chosen* name (UUID) so the operator cannot smuggle `../foo.zip`.
      - upload size: bounded at MAX_DATASET_ZIP_BYTES while streaming.
      - extraction: refuses symlink entries, traversal entries, NUL-byte
        entries; caps uncompressed size and entry count.
      - on failure or interruption, the dataset directory is wiped.
    """
    # Server-chosen filename. file.filename is informational only.
    original_name = (file.filename or "").lower()
    if not original_name.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Only ZIP files are supported.")

    dataset_id = str(uuid.uuid4())
    upload_base = "/app/datasets/uploads" if os.path.exists("/app") else os.path.join(os.getcwd(), "datasets", "uploads")
    extract_path = os.path.join(upload_base, dataset_id)
    os.makedirs(extract_path, exist_ok=True)

    zip_path = os.path.join(extract_path, "_uploaded.zip")
    try:
        # Stream copy with running size cap.
        total = 0
        with open(zip_path, "wb") as buffer:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > MAX_DATASET_ZIP_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"ZIP upload exceeds {MAX_DATASET_ZIP_BYTES // (1024 * 1024)} MB cap.",
                    )
                buffer.write(chunk)

        # Extraction of a multi-GB ZIP is blocking CPU/I/O — run it off the
        # event loop so the gateway stays responsive (audit H4). HTTPExceptions
        # raised by the policy guards propagate back through to_thread.
        def _extract() -> int:
            with zipfile.ZipFile(zip_path, "r") as zip_ref:
                return _safe_extract_zip(zip_ref, extract_path)

        uncompressed_total = await asyncio.to_thread(_extract)

        os.remove(zip_path)

        # Walk the extracted tree to record sample count. Do NOT follow
        # symlinks — there shouldn't be any (we rejected them above), but
        # belt-and-braces. Also offloaded — a large tree walk is blocking.
        def _walk() -> tuple[int, int]:
            size_b = 0
            samples = 0
            for root, dirs, files in os.walk(extract_path, followlinks=False):
                for f in files:
                    filepath = os.path.join(root, f)
                    try:
                        size_b += os.path.getsize(filepath)
                    except OSError:
                        continue
                    if f.lower().endswith((".wav", ".mp3", ".flac", ".ogg")):
                        samples += 1
            return size_b, samples

        size_bytes, sample_count = await asyncio.to_thread(_walk)

        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO datasets (id, name, description, path, format, sample_count, size_bytes, uploaded_by) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (dataset_id, name, description, extract_path, "wav_folder", sample_count, size_bytes, user["email"]),
            )
            conn.commit()

        return {
            "status": "success",
            "id": dataset_id,
            "message": f"Dataset extracted ({sample_count} audio samples, ~{uncompressed_total // (1024 * 1024)} MB).",
        }

    except zipfile.BadZipFile:
        shutil.rmtree(extract_path, ignore_errors=True)
        raise HTTPException(status_code=400, detail="Invalid ZIP file.")
    except HTTPException:
        shutil.rmtree(extract_path, ignore_errors=True)
        raise
    except Exception as e:
        shutil.rmtree(extract_path, ignore_errors=True)
        logger = logging.getLogger(__name__)
        logger.error(f"Dataset upload failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to process uploaded dataset.")

@router.post("/datasets/register", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def register_dataset(data: DatasetRegister, user: dict = Depends(get_current_user)):
    """Register an already-extracted dataset directory.

    Constrained per audit H5: the path must live under the project's managed
    uploads root. Otherwise a trainer could register `/etc` and walk it.
    """
    allowed_base = "/app/datasets/uploads" if os.path.exists("/app") else os.path.join(os.getcwd(), "datasets", "uploads")
    resolved = os.path.abspath(data.path)
    if not (resolved == os.path.abspath(allowed_base) or resolved.startswith(os.path.abspath(allowed_base) + os.sep)):
        raise HTTPException(
            status_code=400,
            detail=f"Dataset path must live under {allowed_base!r}.",
        )
    if not os.path.isdir(resolved):
        raise HTTPException(status_code=400, detail="Path does not exist or is not a directory.")

    dataset_id = str(uuid.uuid4())
    size = 0
    for root, dirs, files in os.walk(resolved, followlinks=False):
        for f in files:
            try:
                size += os.path.getsize(os.path.join(root, f))
            except OSError:
                continue

    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO datasets (id, name, description, path, size_bytes, uploaded_by) VALUES (%s, %s, %s, %s, %s, %s)",
            (dataset_id, data.name, data.description, resolved, size, user["email"]),
        )
        conn.commit()
    return {"status": "registered", "id": dataset_id}

@router.delete("/datasets/{dataset_id}", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def delete_dataset(dataset_id: str, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        target = conn.execute(
            "SELECT path, uploaded_by FROM datasets WHERE id = %s", (dataset_id,)
        ).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Dataset not found")

        # Ownership: only the uploader or a super_admin may delete a dataset
        # (audit H6). Without this any trainer could rmtree a colleague's data.
        # NULL uploaded_by (legacy rows) fails closed for non-super_admins.
        is_super = (user.get("role") or "").lower() == "super_admin"
        if not is_super and target["uploaded_by"] != user["email"]:
            raise HTTPException(
                status_code=403,
                detail="Access denied: this dataset belongs to another user.",
            )

        # Security: only delete if path is under /app/datasets/uploads (os.sep
        # anchored so a sibling like `/app/datasets/uploads-evil` can't match).
        allowed_base = "/app/datasets/uploads" if os.path.exists("/app") else os.path.join(os.getcwd(), "datasets", "uploads")
        if os.path.abspath(target["path"]).startswith(os.path.abspath(allowed_base) + os.sep):
            shutil.rmtree(target["path"], ignore_errors=True)

        conn.execute("DELETE FROM datasets WHERE id = %s", (dataset_id,))
        conn.commit()
    return {"status": "success", "message": "Dataset and associated files removed."}

@router.get("/versions/{model_type}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_model_versions(model_type: str):
    with get_db_connection() as conn:
        versions = conn.execute(
            "SELECT * FROM model_versions WHERE model_type = %s ORDER BY created_at DESC",
            (model_type,)
        ).fetchall()

    results = []
    for v in versions:
        d = dict(v)
        if d["metrics_json"]:
            d["metrics"] = json.loads(d["metrics_json"])
        results.append(d)
    return results

@router.post("/versions/{version_id}/action", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def model_action(version_id: str, data: ModelAction, user: dict = Depends(get_current_user)):
    # Fetch the target in a short-lived connection and release it before doing
    # any heavy work — the registry calls below open their own connections and
    # must not run while we hold one from the pool (audit H4).
    with get_db_connection() as conn:
        row = conn.execute("SELECT * FROM model_versions WHERE id = %s", (version_id,)).fetchone()
    target = dict(row) if row else None

    if not target and data.action != "rollback":
        raise HTTPException(status_code=404, detail="Model version not found")

    from api.ml.registry import registry
    logger = logging.getLogger(__name__)
    msg = "Unknown action."

    if data.action == "promote":
        # registry.activate() loads hundreds of MB and runs a warmup inference;
        # running it inline froze the whole event loop for the swap's duration.
        # Offload to a worker thread so other requests keep flowing (audit H4).
        success = await asyncio.to_thread(registry.activate, version_id)
        if not success:
            logger.error(f"MLOps {target['model_type'].upper()} hot-swap failed via registry.")
            raise HTTPException(status_code=500, detail="Failed to promote model via registry.")
        msg = f"Promoted {target['version_tag']} to PRODUCTION."

    elif data.action == "shadow":
        success = await asyncio.to_thread(registry.set_shadow, version_id, data.shadow_percentage)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to activate shadow deployment.")
        msg = f"Shadow deployment active at {data.shadow_percentage}% traffic."

    elif data.action == "rollback":
        # If version_id is provided, it's just a routing hint, rollback uses DB order
        model_type = target["model_type"] if target else version_id # If version_id is just 'asr' or 'tts'
        success = await asyncio.to_thread(registry.rollback, model_type)
        if not success:
            raise HTTPException(status_code=400, detail="Rollback failed. No previous production candidate found.")
        msg = f"System rollback for {model_type.upper()} complete."

    elif data.action == "discard":
        if target["is_active"]:
            raise HTTPException(status_code=400, detail="Cannot discard active production model.")

        # Delete files if in managed directory. rmtree on a multi-GB artifact
        # dir is blocking I/O — offload it too.
        artifact_path = target["file_path"]
        allowed_base = "/app/models" if os.path.exists("/app") else os.path.join(os.getcwd(), "models")
        if os.path.abspath(artifact_path).startswith(os.path.abspath(allowed_base) + os.sep):
            await asyncio.to_thread(shutil.rmtree, artifact_path, ignore_errors=True)

        with get_db_connection() as conn:
            conn.execute("DELETE FROM model_versions WHERE id = %s", (version_id,))
            conn.commit()
        msg = "Model candidate permanently removed."

    return {"status": "success", "message": msg}

def _directory_size_bytes(path: str) -> int:
    total = 0
    for root, _dirs, files in os.walk(path, followlinks=False):
        for f in files:
            try:
                total += os.path.getsize(os.path.join(root, f))
            except OSError:
                continue
    return total


def _run_make_archive_sync(base_path: str, source: str) -> str:
    """Wrapper for asyncio.to_thread; returns the produced zip path."""
    return shutil.make_archive(base_path, "zip", source)


@router.get("/artifacts/download/{version_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def download_artifacts(version_id: str):
    """Stream an artifact directory as a zip.

    Hardened per audit H6:
      - Refuses sources outside the managed models root (unchanged).
      - Caps the source directory size before zipping — multi-GB artifacts
        used to fill /tmp and block the event loop while archiving.
      - Runs make_archive in a worker thread so the loop stays responsive.
      - Cleans up the temp zip via FileResponse(background=…) so successful
        downloads no longer leak temp files (previously only the error path
        deleted the temp file).
    """
    with get_db_connection() as conn:
        target = conn.execute("SELECT * FROM model_versions WHERE id = %s", (version_id,)).fetchone()

    if not target:
        raise HTTPException(status_code=404, detail="Model version not found")

    artifact_path = target["file_path"]
    if not os.path.exists(artifact_path):
        raise HTTPException(status_code=404, detail="Artifacts not found on disk.")

    allowed_base = "/app/models" if os.path.exists("/app") else os.path.join(os.getcwd(), "models")
    if not os.path.abspath(artifact_path).startswith(os.path.abspath(allowed_base)):
        raise HTTPException(status_code=403, detail="Access denied to this artifact path.")

    src_size = _directory_size_bytes(artifact_path)
    if src_size > MAX_ARTIFACT_DIR_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Artifact directory is {src_size // (1024 ** 3)} GB; exceeds {MAX_ARTIFACT_DIR_BYTES // (1024 ** 3)} GB download cap.",
        )

    temp_zip = tempfile.NamedTemporaryFile(delete=False, suffix=".zip")
    temp_zip_path = temp_zip.name
    temp_zip.close()
    base_path = temp_zip_path[:-4]  # strip the trailing .zip — make_archive re-appends it.

    try:
        produced = await asyncio.to_thread(_run_make_archive_sync, base_path, artifact_path)
    except Exception as e:
        if os.path.exists(temp_zip_path):
            os.remove(temp_zip_path)
        logger = logging.getLogger(__name__)
        logger.error(f"Download failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to package artifacts for download.")

    def _cleanup():
        for path in {temp_zip_path, produced}:
            try:
                if os.path.exists(path):
                    os.remove(path)
            except OSError:
                pass

    return FileResponse(
        path=produced,
        filename=f"{target['model_type']}_{target['version_tag']}_artifacts.zip",
        media_type="application/zip",
        background=BackgroundTask(_cleanup),
    )


@router.get("/logs/{job_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def get_training_logs(job_id: str, user: dict = Depends(get_current_user)):
    """Return training logs for a job, scoped to the creator + super_admin.

    Audit H4 / H13: previously any trainer/researcher could read any job's
    logs (which often contain dataset names, sample text, stack traces).
    Now only the creator and super_admins can.
    """
    with get_db_connection() as conn:
        job = conn.execute(
            "SELECT created_by, logs FROM training_jobs WHERE id = %s",
            (job_id,),
        ).fetchone()

    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    is_super = (user.get("role") or "").lower() == "super_admin"
    if not is_super and job["created_by"] != user["email"]:
        raise HTTPException(status_code=403, detail="Access denied: this job belongs to another user.")

    logs = redis_client.lrange(f"logs:{job_id}", 0, -1)
    if not logs:
        return {"logs": [job["logs"]] if job["logs"] else ["Initializing log stream..."]}

    return {"logs": [l.decode("utf-8") for l in logs]}
