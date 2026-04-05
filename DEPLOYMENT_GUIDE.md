# Nepali ASR/TTS (Gunj) — Deployment & Architecture Guide

This document summarizes the key technical configurations, deployment workflows, and branding details for the **Gunj** platform (formerly Arclogi Lab) deployed on the Azure VM.

---

## 1. SSL/TLS Infrastructure (Let's Encrypt)
We use **Let's Encrypt** for free, automated, and trusted SSL certificates. This allows Cloudflare to operate in "Full (strict)" mode.

- **Tools**: `certbot` (installed on the VM).
- **Certificate Path**: `/etc/letsencrypt/live/gunj.arclogi.com/`
- **Method**: Standalone (Nginx/Frontend container must be stopped during renewal if using port 80).
- **Docker Mount**: The certificates are mounted from the host system into the `frontend` container:
  ```yaml
  volumes:
    - "/etc/letsencrypt:/etc/letsencrypt:ro"
  ```

---

## 2. Nginx Configuration (`web/nginx.conf`)
The Nginx server acts as a reverse proxy inside the frontend container.

- **Ports**: Listens on `80` (HTTP) and `443` (HTTPS).
- **SSL Paths**:
  - `ssl_certificate /etc/letsencrypt/live/gunj.arclogi.com/fullchain.pem;`
  - `ssl_certificate_key /etc/letsencrypt/live/gunj.arclogi.com/privkey.pem;`
- **Proxy Logic**:
  - `/api/` requests are proxied to `http://backend:8000`.
  - Static files are served from `/usr/share/nginx/html`.
- **Critical Setting**: `resolver 127.0.0.11` is required for Nginx to resolve the `backend` container name within the Docker network.

---

## 3. Deployment Workflow (Local to VM)
Due to VM storage limitations and source-of-truth management, the follow workflow is recommended:

1.  **Edit Locally**: Make changes in your local workspace.
2.  **Sync Files**: Use `scp` to move modified files to the correct subdirectories on the VM:
    ```bash
    scp web/src/App.tsx azureuser@40.76.248.27:/opt/arclogi/app/web/src/App.tsx
    ```
3.  **Rebuild Image**: SSH into the VM and rebuild the specific image (usually `frontend` for UI changes):
    ```bash
    docker build -t nepali-stt-tts-main-frontend:latest -f Dockerfile.frontend .
    ```
4.  **Restart Containers**:
    ```bash
    docker compose up -d
    ```

---

## 4. Branding & Customization
- **Logo**: Located at `web/public/gunj-logo.png`.
- **Title/Favicon**: Configured in `web/index.html`.
- **Frontend References**: Most branding text is in:
  - `web/src/layouts/Layout.tsx` (Navbar/Footer)
  - `web/src/App.tsx` (Initialization logs)
  - `web/src/pages/Home.tsx` (Hero section)
- **CORS Policies**: Added `https://gunj.arclogi.com` to the allowed origins in `api/main.py`.

---

## 5. VM Metadata
- **IP Address**: `40.76.248.27`
- **Login Command**: `ssh -i /Users/reticlex/.ssh/id_ed25519 azureuser@40.76.248.27`
- **App Root Directory**: `/opt/arclogi/app`
- **GitHub Repository**: `https://github.com/arclogi/nepali-stt-tts`
- **Internal Access**: SSH via local private key (`id_ed25519`).
- **Storage**: The VM has limited space (30GB). Use `docker system prune -a` occasionally to clean up old images.

---

## 6. Future Renewals
Certbot is set up with a timer on the VM, but if automatic renewal fails:
1. Stop the frontend container: `docker stop app-frontend-1`
2. Run: `sudo certbot renew`
3. Start the container: `docker compose up -d`
