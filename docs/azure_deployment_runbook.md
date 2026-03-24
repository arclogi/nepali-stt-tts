# Azure Deployment Runbook

## Recommended Azure Architecture

- Frontend website: Azure Static Web Apps
- Backend API + model inference: Azure Ubuntu VM
- Domain + DNS: Azure DNS
- TLS:
  - frontend: Static Web Apps managed certificate
  - backend: Caddy on the VM
- Model artifacts: Azure Blob Storage or manual copy to the VM

## Why This Is The Best Current Option

- Best fit for the current codebase
- Lowest refactor effort
- Easy domain setup
- Easy rollback
- Easier GPU upgrade later

## Do Not Use First

- Do not start with AKS
- Do not start with App Service for the backend
- Do not deploy training datasets to the production server

## Server Choice

### Staging / internal demo

- Backend VM: `Standard_D8s_v5`

### Production without GPU

- Backend VM: `Standard_D16s_v5`

### Production with real-time ASR/TTS inference

- Preferred GPU VM: `Standard_NC8as_T4_v3` or `Standard_NC16as_T4_v3`
- If T4 series is not available in your region: `Standard_NV12ads_A10_v5`

## Domain Plan

- `www.yourdomain.com` -> frontend
- `api.yourdomain.com` -> backend
- `yourdomain.com` -> redirect to `www.yourdomain.com`

## Step 0: Blockers To Finish Before Deployment

1. Fix the frontend/backend TTS API mismatch.
2. Change the frontend API base URL to environment-based config.
3. Make `npm run build` pass.
4. Make the backend smoke test pass.
5. Prepare the final model files:
   - `asr/model/wav2vec2-xlsr-nepali/final`
   - `tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000`
6. Create a production env file with all required secrets.

## Step 1: Choose Region

1. Pick one Azure region close to users.
2. If GPU is required, choose a region where your selected GPU VM size is available.
3. Keep frontend, VM, storage, and DNS in the same subscription.
4. Check SKU availability before creating the VM:

```bash
az vm list-skus \
  --location <REGION> \
  --resource-type virtualMachines \
  --output table
```

## Step 2: Create Azure Resources

Create these resources:

1. Resource Group
2. Azure Static Web App
3. Azure Ubuntu 22.04 LTS VM
4. Public IP for the VM
5. Network Security Group
6. Azure DNS Zone
7. Azure Storage Account for model files

## Step 3: Create The Resource Group

```bash
az group create \
  --name arclogi-prod-rg \
  --location <REGION>
```

## Step 4: Create The DNS Zone

```bash
az network dns zone create \
  --resource-group arclogi-prod-rg \
  --name yourdomain.com
```

If the domain is with another registrar, update the registrar nameservers to Azure DNS.

## Step 5: Create The Backend VM

Use Ubuntu 22.04 LTS.

```bash
az vm create \
  --resource-group arclogi-prod-rg \
  --name arclogi-api-vm \
  --image Ubuntu2204 \
  --size <VM_SIZE> \
  --admin-username azureuser \
  --generate-ssh-keys
```

Open only these ports:

- 22
- 80
- 443

Commands:

```bash
az vm open-port --resource-group arclogi-prod-rg --name arclogi-api-vm --port 80
az vm open-port --resource-group arclogi-prod-rg --name arclogi-api-vm --port 443
```

Restrict port 22 to your office IP later.

## Step 6: Point DNS To The Backend

Get the VM public IP:

```bash
az vm list-ip-addresses \
  --resource-group arclogi-prod-rg \
  --name arclogi-api-vm \
  --output table
```

Create DNS records:

- `A` record: `api.yourdomain.com` -> VM public IP
- `CNAME` or redirect for apex -> `www.yourdomain.com`

## Step 7: Create The Frontend Static Web App

Create the Static Web App in the Azure portal or via CLI.

Connect it to the GitHub repository.

Build settings:

- App location: `web`
- Output location: `dist`

Use Node 22 for the frontend build pipeline.

## Step 8: Point DNS To The Frontend

Add the frontend domain in Static Web Apps:

- `www.yourdomain.com`

Use Azure DNS validation and let Static Web Apps issue the managed certificate.
For new custom domains, follow the current Static Web Apps validation flow shown in the portal. Azure now uses DNS validation tokens for some domain flows.

## Step 9: Prepare The Backend VM

SSH into the VM:

```bash
ssh azureuser@api.yourdomain.com
```

Install packages:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin git curl unzip
```

Enable Docker:

```bash
sudo systemctl enable docker
sudo systemctl start docker
sudo usermod -aG docker $USER
```

Log out and SSH in again.

## Step 10: Install Caddy On The VM

Use Caddy as the reverse proxy for `api.yourdomain.com`.

Install:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

## Step 11: Install GPU Support If Using A GPU VM

Do this only on the GPU VM option.

1. Install Azure-supported NVIDIA drivers.
2. Install NVIDIA Container Toolkit.
3. Confirm the GPU is visible:

```bash
nvidia-smi
```

## Step 12: Upload Model Files

Recommended:

1. Upload model files to Azure Blob Storage.
2. On the VM, download only the inference artifacts.

Target layout on the VM:

```text
/opt/arclogi/asr/model/wav2vec2-xlsr-nepali/final
/opt/arclogi/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000
```

Do not upload the `data/` training dataset to the production VM.

## Step 13: Deploy The Backend Code

On the VM:

```bash
sudo mkdir -p /opt/arclogi
sudo chown -R $USER:$USER /opt/arclogi
cd /opt/arclogi
git clone <YOUR_REPO_URL> app
cd app
```

Create the production env file:

```bash
cp .env.example .env.production
```

Set at least:

- `ALLOWED_ORIGINS=https://www.yourdomain.com`
- `FRONTEND_URL=https://www.yourdomain.com`
- `DEVICE=cpu` or `DEVICE=cuda`

## Step 14: Place Models In The Repo Paths

Put the model files in:

```text
/opt/arclogi/app/asr/model/wav2vec2-xlsr-nepali/final
/opt/arclogi/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000
```

This keeps the current Docker setup working with the least changes.

## Step 15: Run The Backend Container

Run only the backend service on the VM:

```bash
docker compose up -d --build backend
```

Check:

```bash
docker compose ps
docker compose logs -f backend
```

## Step 16: Configure Caddy

Create `/etc/caddy/Caddyfile`:

```caddy
api.yourdomain.com {
    reverse_proxy 127.0.0.1:8000
}
```

Reload:

```bash
sudo systemctl reload caddy
```

This gives:

- HTTPS
- automatic certificate renewal

## Step 17: Configure Frontend API URL

Before deploying the frontend, use an environment variable for the API base:

- `VITE_API_BASE_URL=https://api.yourdomain.com/api`

Do not keep `localhost` in the production frontend build.

## Step 18: Deploy The Frontend

Use the Static Web App deployment pipeline.

Required result:

- frontend is built in Azure
- static files are published
- website is available at `https://www.yourdomain.com`

## Step 19: Validation Checklist

Run these checks after deployment:

1. Open `https://www.yourdomain.com`
2. Open `https://api.yourdomain.com/docs`
3. Test login page load
4. Test dashboard load
5. Test ASR upload
6. Test TTS synthesis
7. Test telemetry websocket
8. Check model load logs on backend start
9. Restart the backend container and confirm auto-recovery

## Step 20: Hardening

1. Restrict SSH port 22 to your office IP only
2. Disable password auth, use SSH keys only
3. Enable automatic security updates
4. Enable VM backup / snapshots
5. Enable Azure Monitor alerts for:
   - CPU
   - memory
   - disk
   - container restart
   - HTTPS downtime

## Step 21: Recommended Next Upgrade After First Stable Release

Move only the backend to a more managed platform later:

- Azure Container Apps + Azure Container Registry

Do this only after:

- repo is the source of truth
- health checks exist
- build is green
- model artifact handling is standardized

## Final Recommendation

For the current project state:

- Best current deployment path: **Azure Static Web Apps + Azure Ubuntu VM**
- Best backend VM for first production inference: **NCasT4_v3**
- Best simple CPU-only starting VM: **D16s_v5**
- Move to **NCadsH100_v5** only if real production traffic proves T4 is insufficient and the budget supports it.
- Do not start with AKS
