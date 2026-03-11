from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from api.routers.admin import get_current_user, check_role, get_db_connection
from api.celery_worker import train_model_task
import uuid
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

class TrainingRequest(BaseModel):
    model_type: str # 'asr' or 'tts'
    dataset_path: str
    epochs: int = 50
    batch_size: int = 8
    learning_rate: float = 0.0002
    optimizer: str = "adamw"
    device: str = "auto"

@router.post("/start", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def start_training(data: TrainingRequest, user: dict = Depends(get_current_user)):
    job_id = str(uuid.uuid4())

    # 1. Register Job in DB
    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO training_jobs (id, model_type, dataset_path, total_epochs, created_by) VALUES (?, ?, ?, ?, ?)",
            (job_id, data.model_type, data.dataset_path, data.epochs, user["email"])
        )
        conn.commit()

    # 2. Enqueue Task
    try:
        task_params = data.dict()
        task_params["job_id"] = job_id
        train_model_task.delay(**task_params)
        return {"status": "queued", "job_id": job_id, "message": f"Initializing {data.model_type.upper()} training sequence."}
    except Exception as e:
        logger.error(f"Training enqueue failed: {e}")
        with get_db_connection() as conn:
            conn.execute("UPDATE training_jobs SET status = 'failed', logs = ? WHERE id = ?", (str(e), job_id))
            conn.commit()
        raise HTTPException(status_code=500, detail="Failed to start training process.")

@router.post("/stop/{job_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def stop_training(job_id: str):
    with get_db_connection() as conn:
        job = conn.execute("SELECT pid, status FROM training_jobs WHERE id = ?", (job_id,)).fetchone()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if job["status"] not in ["training", "pending"]:
        return {"status": "ignored", "message": f"Job is already in {job['status']} state."}

    # Celery task ID was stored in 'pid' column in celery_worker.py
    task_id = job["pid"]
    if task_id:
        from api.celery_worker import celery
        celery.control.revoke(task_id, terminate=True, signal='SIGTERM')
        
        with get_db_connection() as conn:
            conn.execute("UPDATE training_jobs SET status = 'stopped', end_time = CURRENT_TIMESTAMP WHERE id = ?", (job_id,))
            conn.commit()
            
        return {"status": "stopped", "message": f"Training job {job_id} terminated."}
    
    return {"status": "failed", "message": "Could not find active task ID for this job."}

@router.get("/jobs", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_training_jobs():
    with get_db_connection() as conn:
        jobs = conn.execute("SELECT * FROM training_jobs ORDER BY start_time DESC LIMIT 20").fetchall()
    return [dict(j) for j in jobs]

@router.get("/job/{job_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def get_job_details(job_id: str):
    with get_db_connection() as conn:
        job = conn.execute("SELECT * FROM training_jobs WHERE id = ?", (job_id,)).fetchone()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return dict(job)
