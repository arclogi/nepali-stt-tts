import os
import shutil
import logging
from typing import Optional
from pathlib import Path
from api.utils.config import settings

logger = logging.getLogger(__name__)

class ArtifactStorage:
    @staticmethod
    def resolve_path(uri: str) -> Optional[str]:
        """Resolves S3 URI or local path, enforcing strict project boundary constraints."""
        if uri.startswith("s3://"):
            logger.info(f"Storage Layer: S3-compatible URI detected ({uri}).")
            # In a full deployment, fetch via boto3 to a local cache.
            # Simulated download path:
            local_cache = f"/tmp/arclogi_cache/{uri.replace('s3://', '')}"
            logger.warning(f"S3 fetching is mocked. Assuming artifact is cached at {local_cache}.")
            return local_cache
        else:
            # Map docker /app/ paths to the local working directory for bare-metal runs.
            if uri.startswith("/app/") and not os.environ.get("DOCKER_ENV"):
                uri = uri.replace("/app/", os.path.abspath(os.getcwd()) + "/")

            # Enforce a strict project boundary in EVERY environment. The target
            # must live under the project root (cwd) or the Docker app root (/app).
            # This is deliberately NOT gated on DOCKER_ENV: in production
            # DOCKER_ENV is always set, so the previous `not DOCKER_ENV` guard
            # disabled the check entirely (audit C1) — turning save_artifact's
            # rmtree into an arbitrary-file-delete primitive. Anchor each root
            # with os.sep so sibling paths like `/appdata` or `<root>-evil`
            # cannot slip past a bare startswith.
            target_path = os.path.abspath(uri)
            allowed_roots = {os.path.abspath(os.getcwd()), "/app"}
            if not any(
                target_path == root or target_path.startswith(root + os.sep)
                for root in allowed_roots
            ):
                logger.error(f"Storage Layer: Security violation. Path traversal detected: {target_path}")
                raise ValueError(f"Path traversal detected: {uri}")

            if not os.path.exists(target_path):
                logger.warning(f"Storage Layer: Local artifact not found at {target_path}")
                return target_path  # Might be an output path for saving

            return target_path

    @staticmethod
    def save_artifact(source_path: str, dest_uri: str) -> None:
        """Saves an artifact (file or dir) to the designated destination."""
        resolved_dest = ArtifactStorage.resolve_path(dest_uri)
        if not resolved_dest:
            raise ValueError(f"Invalid destination URI: {dest_uri}")

        if dest_uri.startswith("s3://"):
            logger.info(f"Storage Layer: Uploading {source_path} to {dest_uri} (S3)")
            # Simulated boto3 upload
            return

        # Local copy
        os.makedirs(os.path.dirname(resolved_dest), exist_ok=True)
        if os.path.isdir(source_path):
            if os.path.exists(resolved_dest):
                shutil.rmtree(resolved_dest)
            shutil.copytree(source_path, resolved_dest)
        else:
            shutil.copy2(source_path, resolved_dest)
        logger.info(f"Storage Layer: Artifact secured at {resolved_dest}")
