from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Literal, Optional
from api.routers.admin import get_current_user, check_role, get_db_connection
from api.celery_worker import train_model_task
import uuid
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


class TrainingRequest(BaseModel):
    model_type: Literal["asr", "tts"]
    # NST audit H3: previously accepted an arbitrary on-disk path from the
    # client, which let any trainer point training at /etc/, /root/.ssh,
    # etc. Now the caller passes the dataset row id (returned by
    # /mlops/datasets/upload or /datasets/register) and we resolve the
    # path server-side after validating ownership / containment.
    dataset_id: str = Field(min_length=1)
    epochs: int = Field(default=50, ge=1, le=10_000)
    batch_size: int = Field(default=8, ge=1, le=512)
    learning_rate: float = Field(default=0.0002, gt=0, le=1.0)
    optimizer: str = Field(default="adamw", min_length=1, max_length=32)
    device: str = Field(default="auto", min_length=1, max_length=32)


def _ensure_job_owner(job_id: str, user: dict) -> dict:
    """Return the row if `user` owns it or is super_admin; else raise."""
    with get_db_connection() as conn:
        row = conn.execute(
            "SELECT * FROM training_jobs WHERE id = %s", (job_id,)
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Job not found")
    job = dict(row)
    is_super = (user.get("role") or "").lower() == "super_admin"
    if not is_super and job.get("created_by") != user["email"]:
        raise HTTPException(status_code=403, detail="Access denied: this job belongs to another user.")
    return job


@router.post("/start", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def start_training(data: TrainingRequest, user: dict = Depends(get_current_user)):
    # Resolve dataset_id → on-disk path. We do this server-side so the
    # caller never picks the path; the dataset row was created earlier by
    # /mlops/datasets/upload (which already enforces the managed root) or
    # /mlops/datasets/register (which now also enforces containment).
    with get_db_connection() as conn:
        dataset_row = conn.execute(
            "SELECT id, path, uploaded_by FROM datasets WHERE id = %s", (data.dataset_id,)
        ).fetchone()
    if not dataset_row:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    dataset = dict(dataset_row)

    # Trainers can only train on their own datasets; super_admin can train on any.
    is_super = (user.get("role") or "").lower() == "super_admin"
    if not is_super and dataset.get("uploaded_by") != user["email"]:
        raise HTTPException(status_code=403, detail="Access denied: this dataset belongs to another user.")

    job_id = str(uuid.uuid4())
    with get_db_connection() as conn:
        conn.execute(
            "INSERT INTO training_jobs (id, model_type, dataset_path, total_epochs, created_by) VALUES (%s, %s, %s, %s, %s)",
            (job_id, data.model_type, dataset["path"], data.epochs, user["email"]),
        )
        conn.commit()

    try:
        task_params = data.dict()
        # The worker contract still takes `dataset_path`; we resolved it above.
        task_params.pop("dataset_id", None)
        task_params["dataset_path"] = dataset["path"]
        task_params["job_id"] = job_id
        train_model_task.delay(**task_params)
        return {
            "status": "queued",
            "job_id": job_id,
            "message": f"Initializing {data.model_type.upper()} training sequence.",
        }
    except Exception as e:
        logger.error(f"Training enqueue failed: {e}")
        with get_db_connection() as conn:
            conn.execute(
                "UPDATE training_jobs SET status = 'failed', logs = %s WHERE id = %s",
                (str(e), job_id),
            )
            conn.commit()
        raise HTTPException(status_code=500, detail="Failed to start training process.")


@router.post("/stop/{job_id}", dependencies=[Depends(check_role(["model_trainer", "super_admin"]))])
async def stop_training(job_id: str, user: dict = Depends(get_current_user)):
    # Audit H4: previously any trainer could stop any other trainer's job.
    job = _ensure_job_owner(job_id, user)

    if job["status"] not in ["training", "pending"]:
        return {"status": "ignored", "message": f"Job is already in {job['status']} state."}

    task_id = job["pid"]
    if task_id:
        from api.celery_worker import celery
        celery.control.revoke(task_id, terminate=True, signal="SIGTERM")

        with get_db_connection() as conn:
            conn.execute(
                "UPDATE training_jobs SET status = 'stopped', end_time = CURRENT_TIMESTAMP WHERE id = %s",
                (job_id,),
            )
            conn.commit()

        return {"status": "stopped", "message": f"Training job {job_id} terminated."}

    return {"status": "failed", "message": "Could not find active task ID for this job."}


@router.get("/jobs", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def list_training_jobs(user: dict = Depends(get_current_user)):
    """List jobs visible to the caller.

    super_admin and researcher see everything; model_trainers only see jobs
    they created themselves. Researchers retain read-only cluster visibility.
    """
    role = (user.get("role") or "").lower()
    with get_db_connection() as conn:
        if role in {"super_admin", "researcher"}:
            jobs = conn.execute(
                "SELECT * FROM training_jobs ORDER BY start_time DESC LIMIT 50"
            ).fetchall()
        else:
            jobs = conn.execute(
                "SELECT * FROM training_jobs WHERE created_by = %s ORDER BY start_time DESC LIMIT 50",
                (user["email"],),
            ).fetchall()
    return [dict(j) for j in jobs]


@router.get("/job/{job_id}", dependencies=[Depends(check_role(["model_trainer", "researcher", "super_admin"]))])
async def get_job_details(job_id: str, user: dict = Depends(get_current_user)):
    role = (user.get("role") or "").lower()
    with get_db_connection() as conn:
        job = conn.execute("SELECT * FROM training_jobs WHERE id = %s", (job_id,)).fetchone()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    job = dict(job)
    if role not in {"super_admin", "researcher"} and job.get("created_by") != user["email"]:
        raise HTTPException(status_code=403, detail="Access denied: this job belongs to another user.")
    return job
