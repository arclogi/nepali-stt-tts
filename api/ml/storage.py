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
            # Map docker /app/ paths to local directory for bare-metal execution
            if uri.startswith("/app/") and not os.environ.get("DOCKER_ENV"):
                uri = uri.replace("/app/", os.path.abspath(os.getcwd()) + "/")

            # Enforce strict path checking for local filesystem
            # Target path must reside within the application root /app or local cwd
            root_dir = os.path.abspath(os.getcwd())
            target_path = os.path.abspath(uri)
            
            if not target_path.startswith(root_dir):
                # For Docker environments, /app is the root.
                if not target_path.startswith("/app") and not os.environ.get("DOCKER_ENV"):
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
