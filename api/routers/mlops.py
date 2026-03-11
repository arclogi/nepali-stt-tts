from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from api.routers.admin import get_current_user, check_role, get_db_connection
from api.services.telemetry_service import redis_client
import uuid
import json
import os
import logging
import shutil
import zipfile
import tempfile

router = APIRouter()

class DatasetRegister(BaseModel):
    name: str
    path: str
    description: str = "Imported via MLOps"

class ModelAction(BaseModel):
    action: str # 'promote', 'discard', 'archive', 'shadow', 'rollback'
    shadow_percentage: int = 0

@router.get("/datasets", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_datasets():
    with get_db_connection() as conn:
        datasets = conn.execute("SELECT * FROM datasets ORDER BY created_at DESC").fetchall()
    return [dict(d) for d in datasets]

@router.post("/datasets/upload", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form("Uploaded via MLOps Dashboard"),
    user: dict = Depends(get_current_user)
):
    if not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Only ZIP files are supported.")
    
    dataset_id = str(uuid.uuid4())
    upload_base = "/app/datasets/uploads" if os.path.exists("/app") else os.path.join(os.getcwd(), "datasets", "uploads")
    extract_path = os.path.join(upload_base, dataset_id)
    os.makedirs(extract_path, exist_ok=True)
    
    zip_path = os.path.join(extract_path, file.filename)
    try:
        # Save zip
        with open(zip_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Extract zip
        with zipfile.ZipFile(zip_path, 'r') as zip_ref:
            # Prevent path traversal
            for member in zip_ref.namelist():
                member_path = os.path.abspath(os.path.join(extract_path, member))
                if not member_path.startswith(os.path.abspath(extract_path)):
                    raise HTTPException(status_code=400, detail="Path traversal detected in ZIP.")
            zip_ref.extractall(extract_path)
            
        # Remove zip to save space
        os.remove(zip_path)
        
        # Calculate size and samples (assuming audio files in the folder)
        size_bytes = 0
        sample_count = 0
        for root, dirs, files in os.walk(extract_path):
            for f in files:
                filepath = os.path.join(root, f)
                size_bytes += os.path.getsize(filepath)
                if f.lower().endswith(('.wav', '.mp3', '.flac', '.ogg')):
                    sample_count += 1

        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO datasets (id, name, description, path, format, sample_count, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (dataset_id, name, description, extract_path, "wav_folder", sample_count, size_bytes, user["email"])
            )
            conn.commit()
            
        return {
            "status": "success",
            "id": dataset_id,
            "message": f"Dataset extracted. {sample_count} samples found."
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

@router.post("/datasets/register", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def register_dataset(data: DatasetRegister, user: dict = Depends(get_current_user)):
    # Validate path exists
    if not os.path.exists(data.path):
        raise HTTPException(status_code=400, detail="Path does not exist on server filesystem.")

    dataset_id = str(uuid.uuid4())
    size = 0
    # Simple size calc
    for root, dirs, files in os.walk(data.path):
        for f in files:
            size += os.path.getsize(os.path.join(root, f))

    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO datasets (id, name, description, path, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)",
            (dataset_id, data.name, data.description, data.path, size, user["email"])
        )
        conn.commit()
    return {"status": "registered", "id": dataset_id}

@router.delete("/datasets/{dataset_id}", dependencies=[Depends(check_role(["researcher", "super_admin"]))])
async def delete_dataset(dataset_id: str, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        target = conn.execute("SELECT path FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Dataset not found")
        
        # Security: Only delete if path is in /app/datasets/uploads
        allowed_base = "/app/datasets/uploads" if os.path.exists("/app") else os.path.join(os.getcwd(), "datasets", "uploads")
        if os.path.abspath(target["path"]).startswith(os.path.abspath(allowed_base)):
            shutil.rmtree(target["path"], ignore_errors=True)
            
        conn.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
        conn.commit()
    return {"status": "success", "message": "Dataset and associated files removed."}

@router.get("/versions/{model_type}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_model_versions(model_type: str):
    with get_db_connection() as conn:
        versions = conn.execute(
            "SELECT * FROM model_versions WHERE model_type = ? ORDER BY created_at DESC",
            (model_type,)
        ).fetchall()

    results = []
    for v in versions:
        d = dict(v)
        if d["metrics_json"]:
            d["metrics"] = json.loads(d["metrics_json"])
        results.append(d)
    return results

@router.post("/versions/{version_id}/action", dependencies=[Depends(check_role(["researcher", "super_admin"]))])
async def model_action(version_id: str, data: ModelAction, user: dict = Depends(get_current_user)):
    with get_db_connection() as conn:
        target = conn.execute("SELECT * FROM model_versions WHERE id = ?", (version_id,)).fetchone()

        if not target and data.action != "rollback":
            raise HTTPException(status_code=404, detail="Model version not found")

        from api.ml.registry import registry
        msg = "Unknown action."

        if data.action == "promote":
            success = registry.activate(version_id)
            if not success:
                logger = logging.getLogger(__name__)
                logger.error(f"MLOps {target['model_type'].upper()} hot-swap failed via registry.")
                raise HTTPException(status_code=500, detail="Failed to promote model via registry.")
            msg = f"Promoted {target['version_tag']} to PRODUCTION."

        elif data.action == "shadow":
            success = registry.set_shadow(version_id, data.shadow_percentage)
            if not success:
                raise HTTPException(status_code=500, detail="Failed to activate shadow deployment.")
            msg = f"Shadow deployment active at {data.shadow_percentage}% traffic."

        elif data.action == "rollback":
            # If version_id is provided, it's just a routing hint, rollback uses DB order
            model_type = target["model_type"] if target else version_id # If version_id is just 'asr' or 'tts'
            success = registry.rollback(model_type)
            if not success:
                raise HTTPException(status_code=400, detail="Rollback failed. No previous production candidate found.")
            msg = f"System rollback for {model_type.upper()} complete."

        elif data.action == "discard":
            if target["is_active"]:
                raise HTTPException(status_code=400, detail="Cannot discard active production model.")
            
            # Delete files if in managed directory
            artifact_path = target["file_path"]
            allowed_base = "/app/models" if os.path.exists("/app") else os.path.join(os.getcwd(), "models")
            if os.path.abspath(artifact_path).startswith(os.path.abspath(allowed_base)):
                shutil.rmtree(artifact_path, ignore_errors=True)

            conn.execute("DELETE FROM model_versions WHERE id = ?", (version_id,))
            conn.commit()
            msg = "Model candidate permanently removed."

    return {"status": "success", "message": msg}

@router.get("/artifacts/download/{version_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def download_artifacts(version_id: str):
    with get_db_connection() as conn:
        target = conn.execute("SELECT * FROM model_versions WHERE id = ?", (version_id,)).fetchone()
    
    if not target:
        raise HTTPException(status_code=404, detail="Model version not found")
        
    artifact_path = target["file_path"]
    if not os.path.exists(artifact_path):
        raise HTTPException(status_code=404, detail="Artifacts not found on disk.")
    
    # Security: Ensure we are only zipping within /app/models or current models dir
    allowed_base = "/app/models" if os.path.exists("/app") else os.path.join(os.getcwd(), "models")
    if not os.path.abspath(artifact_path).startswith(os.path.abspath(allowed_base)):
        raise HTTPException(status_code=403, detail="Access denied to this artifact path.")

    # Create a temporary zip file
    temp_zip = tempfile.NamedTemporaryFile(delete=False, suffix=".zip")
    temp_zip_path = temp_zip.name
    temp_zip.close()
    
    try:
        shutil.make_archive(temp_zip_path.replace(".zip", ""), 'zip', artifact_path)
        return FileResponse(
            path=temp_zip_path,
            filename=f"{target['model_type']}_{target['version_tag']}_artifacts.zip",
            media_type='application/zip'
        )
    except Exception as e:
        if os.path.exists(temp_zip_path):
            os.remove(temp_zip_path)
        logger = logging.getLogger(__name__)
        logger.error(f"Download failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to package artifacts for download.")

@router.get("/logs/{job_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def get_training_logs(job_id: str):
    # Fetch from Redis list or DB fallback
    # Assuming Celery pushes to list "logs:{job_id}"
    logs = redis_client.lrange(f"logs:{job_id}", 0, -1)
    if not logs:
        # Fallback to DB
        with get_db_connection() as conn:
            job = conn.execute("SELECT logs FROM training_jobs WHERE id = ?", (job_id,)).fetchone()
        return {"logs": [job["logs"]] if job and job["logs"] else ["Initializing log stream..."]}

    return {"logs": [l.decode('utf-8') for l in logs]}
