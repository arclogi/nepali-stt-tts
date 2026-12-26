# Gunj backend on Cloudflare, without a GPU

Runs the API, Nepali speech-to-text, the four VITS voices and Redis in one
[Cloudflare Container](https://developers.cloudflare.com/containers/). The web
app stays on its existing Worker (`wrangler.toml` in the repository root).

Not included: VoxCPM2 (voice cloning and other languages) and model training.
Both need a GPU. Requests for VoxCPM2 return an error, and training jobs stay
queued, so keep those switched off for users.

## What you need

- The Workers Paid plan. Containers are not on the free plan.
- Docker, Node.js 22 or later, and `npx wrangler login`.
- The model weights in `asr/model/` and `tts/model/`, laid out as in the main
  [README](../README.md#model-assets). They are baked into the image, which goes
  to your private Cloudflare registry.
- A Postgres database and new secrets. The values committed to this repository
  are public; do not reuse them.

Remove weights you don't use from those two folders first. Everything in them
ends up in the image, which has to fit the 16 GB disk set in `src/index.js`.

## Prepare the database

`model_versions` stores absolute paths. In this image the models are under
`/app`, so a database seeded on RunPod (`/workspace/...`) will not match, and
the container stops with a `PREFLIGHT:` message. Start with a separate, empty
database, such as a new Neon project:

```bash
docker build --platform linux/amd64 -f cloudflare/Dockerfile -t gunj-api .
docker run --rm -e DATABASE_URL='postgresql://...' -e ADMIN_PASSWORD='...' \
  gunj-api /app/cloudflare/prepare_db.sh
```

## Deploy

```bash
cd cloudflare
npm install
npx wrangler deploy --secrets-file .dev.vars   # DATABASE_URL and SECRET_KEY
```

`.dev.vars` is ignored by git. Optional secrets: `REDIS_URL`,
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and the `SMTP_*` settings.

Check it on the `gunj-api.<your-subdomain>.workers.dev` address: `/health`
answers first, and `/ready` turns 200 once both models are loaded.

## Go live

Uncomment `routes` in `wrangler.jsonc` and deploy again. Requests to
`gunj.arclogi.com/api/*` and `/ws/*` then go to this backend, and everything else
still goes to the web app. Remove the routes to undo it.

## Cost

List prices in December 2026, for the 8 GiB, 16 GB disk instance in
`src/index.js`, on top of the $5 plan:

| Awake | Memory and disk per month |
| --- | --- |
| All day | about $54 |
| 4 hours a day | about $9 |

CPU is extra, at $0.072 per vCPU-hour actually used. The container sleeps after
15 minutes without requests (`IDLE_TIMEOUT_MS`).

## Limits to know about

- **Waking up.** The first request after a sleep waits for the API, and the
  first speech job also waits for its model to load.
- **One container.** Jobs and results live in the Redis inside it, so it cannot
  be scaled out as is. Speech-to-text and text-to-speech each run one job at a
  time; others queue.
- **Nothing on disk survives a sleep.** That includes payment receipts, which
  `api/routers/billing.py` writes to disk. Move those to R2 before taking
  payments through this backend.
- **Redis is wiped too:** queued jobs, guest limits, and the cutoff that ends old
  sessions after a password reset. Set `REDIS_URL` to a hosted Redis to keep them.

## Running the same image on AWS

The image is an ordinary container. On a server with Docker, 4 vCPU and 8 GB of
free memory:

```bash
docker run -d --name gunj-api --restart unless-stopped \
  -p 127.0.0.1:8000:8000 --env-file .env gunj-api
```

Put nginx or a load balancer with HTTPS in front, have it set
`X-Forwarded-For`, and list its address in `TRUSTED_PROXY_IPS`.
