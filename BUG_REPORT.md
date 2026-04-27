# Gunj / ArcLogi — System Bug Report

Generated 2026-04-27. Scope: full-stack audit of `api/`, `web/src/`, database, and supporting scripts.

Severity legend: **P0** = breaks endpoint or security control · **P1** = silent regression / stale path · **P2** = polish / consistency.

---

## P0 — Will fail at runtime

### B01. `Response` referenced but never imported in ASR router
**File:** `api/routers/asr.py:162`
**Symptom:** Calling `POST /api/v1/asr/export-srt` raises `NameError: name 'Response' is not defined` and returns HTTP 500 to the client.
**Root cause:** the import line at the top of the file is
`from fastapi import APIRouter, File, UploadFile, HTTPException, Request, status` — it omits `Response`, but the SRT handler returns a `Response(...)` object.
**Fix:** add `Response` to the import list (already shipped in `api/routers/tts.py`).

### B02. Two functions registered with the same Python name in `auth.py`
**File:** `api/routers/auth.py:220` and `api/routers/auth.py:352`
Both endpoints are declared as `async def get_user_history(...)`. Python silently overwrites the first symbol with the second, which:
- Confuses tracing tools, OpenAPI operation IDs (`get_user_history__api_v1_auth_history_get` collides with `get_user_history__api_v1_auth_me_history_get`), and stack traces.
- Causes the two endpoints to return *different* response shapes (`{history: [...]}` vs `[...]`), so the frontend has to know which to call. `Profile.tsx:68` only works because it calls `/auth/history`. The `/auth/me/history` endpoint is effectively dead code.
**Fix:** rename the second handler to `get_user_history_v2` (or similar) and align the response shape. Recommend deleting the unused duplicate.

### B03. `swagger_ui_oauth2_redirect_url` points at a non-existent route
**File:** `api/main.py:46`
`swagger_ui_oauth2_redirect_url="/api/auth/login"` — the OAuth2 redirect helper expects `/oauth2-redirect`, not the login endpoint. Hitting OAuth2 flows in `/api/docs` will redirect into the login POST endpoint, which is undefined behaviour. This is a misconfiguration, not actively used today, but will surface the moment OAuth2 password flow is configured.

---

## P1 — Stale paths, silent regressions, security gaps

### B04. Maintenance mode bypassed in ASR/TTS routers
**File:** `api/routers/asr.py:78–80`, `api/routers/tts.py:22–24`
Both routers only consult `asr_enabled` / `tts_enabled`. They ignore `maintenance_mode`. The recent commit `53d7adc` works around this by force-flipping the engine flags, but the routers themselves should respect `maintenance_mode` directly so toggling maintenance on/off no longer mutates the engine flags as a side effect.

### B05. `swagger_ui_oauth2_redirect_url` + Bearer-only security scheme mismatch
**File:** `api/main.py:62–75`
OpenAPI declares only `BearerAuth`, yet Swagger's authorize button shows OAuth2 plumbing. Users see a login modal that does nothing. Use a static `HTTPBearer` scheme instead.

### B06. Inconsistent token validation between WebSocket and HTTP middleware
**File:** `api/main.py:140–144`
HTTP middleware silently swallows JWT exceptions and labels the user `"anonymous"`, including for **expired** tokens. WebSocket auth (line 242) rejects bad tokens with code 1008. This means a logged-out, expired-token user keeps showing as anonymous in audit logs and request counts — they are not flagged as "session expired" anywhere.

### B07. Token blacklist not consulted in HTTP middleware
**File:** `api/main.py:138–144`
The middleware decodes JWT but never calls `LaboratorySecurity.is_token_blacklisted(token)`. Only `get_current_user` (auth dependency) does. A revoked token therefore still appears as a valid identity in `api_requests` audit rows, and the heartbeat endpoint at `auth.py:236` accepts it because it does not call `get_current_user` either — sessions of logged-out users continue receiving heartbeat updates until expiry.

### B08. Heartbeat endpoint silently accepts forged or expired tokens
**File:** `api/routers/auth.py:234–258`
`heartbeat` decodes the JWT but on any failure returns `{"status":"error"}` with HTTP 200. It also doesn't check if the user is active or blacklisted. Frontend believes the session is alive and skips re-login.

### B09. `/auth/me/history` returns a bare list while `/auth/history` wraps it
**File:** `api/routers/auth.py:351–360`
The frontend (`Profile.tsx:68`) reads `response.data.history`. If anyone wires up `/auth/me/history` (which the README implies is the canonical "me" path), they will get `undefined` and the Neural Archive will appear empty.

### B10. Audit log query mixes string and integer status codes
**File:** `api/routers/admin.py:361`
The successful-request count uses `WHERE status_code >= 200 AND status_code < 300`. `status_code` is stored as INTEGER in `api_requests` (good) but elsewhere in the codebase it's frequently stringified during logging. Worth a guard or a CAST.

### B11. CORS allows credentials with regex including any subdomain of arclogi.com
**File:** `api/main.py:205–213`
`allow_origin_regex=r"https://.*\.arclogi.com"` + `allow_credentials=True` is acceptable today but the regex does not anchor (`$`) — `https://evil.arclogi.com.attacker.dev` would match. Replace with `r"^https://[a-zA-Z0-9-]+\.arclogi\.com$"`.

### B12. `read_only` flag missing — Celery worker uses bare `INSERT INTO user_history`
**File:** `api/celery_worker.py:104, 140`
There is no UNIQUE or de-dup constraint on `user_history`. A user retrying a transcription on the same audio creates duplicate archive rows. Acceptable for ASR (re-transcribed) but for TTS this floods the archive when users repeatedly synthesize the same text.

### B13. Profile picture upload accepts any base64 string (no MIME / size validation server-side)
**File:** `api/routers/auth.py:310–349`
The frontend caps at 2 MB but the server has no size or MIME check. An attacker who skips the UI can store an arbitrary multi-MB blob (or a JS payload) in the JWT (since the `profile_picture` is embedded into the token). Also embedding a multi-MB base64 picture into the JWT inflates every subsequent request header — practical hard cap is ~8KB before HTTP servers reject it.

### B14. JWT carries oversized profile picture payload
**File:** `api/routers/auth.py:84–95`, `186–217`, `292–308`
Embedding `profile_picture` (a data URL) into the JWT makes tokens enormous and risks `431 Request Header Fields Too Large` on `nginx`. Reference the picture by URL or omit it from the JWT.

### B15. Race condition between admin maintenance toggle and inflight requests
**File:** `api/routers/admin.py` — settings written via `INSERT OR REPLACE`
Comment at line 28 says "no in-memory cache to prevent distributed state issues" but every settings read hits the DB synchronously inside the request middleware. Under load this serializes through SQLite and is the most likely cause of latency spikes when an admin flips a toggle.

### B16. `sqlite3.Row` access mistake in `auth.py:223`
The `/auth/history` endpoint manually sets `conn.row_factory = sqlite3.Row` even though the pool already configures it (`api/utils/db.py:30`). Setting `row_factory` on a pooled connection mutates a shared connection — once the request returns the connection to the pool, subsequent code that explicitly does `dict(row)` keeps working, but anyone who queries the same connection assuming the default tuple behaviour gets `Row` objects unexpectedly. Remove the line.

### B17. Anonymous user treated as `'anonymous'` *string* sentinel
**Files:** `api/routers/asr.py:84`, `api/routers/tts.py:28`, `api/celery_worker.py:100, 136`
Using a magic string `'anonymous'` to mean "no user" is bug-prone — any real user who happened to register with the email "anonymous" (no domain validation prevents it) would skip user_history persistence. Use `None` or an explicit boolean.

### B18. `dump.rdb` (Redis snapshot) committed to repo root
**File:** `dump.rdb`
A Redis dump file at the repo root, 324 bytes. Either intentional (debug fixture) or accidental. Add to `.gitignore` and remove from history.

### B19. Empty `docker-compose.yml` plus presence of `docker-compose.vm.yml` is a footgun
`docker-compose up --build` (per README quickstart) silently does nothing because the file is empty. Users following the README think the stack started. Delete the empty file or print an explicit error.

### B20. `gunj.db` empty stub committed alongside `arclogi.db`
**File:** `database/gunj.db` (0 bytes)
Suggests an incomplete rename. Confusing for new contributors.

### B21. `test_settings.py` left at repo root
Looks like a developer scratch file. Either move to `tests/` or delete.

### B22. `verify_env.py` and `patch_compose.py` are not referenced from `run.sh`
Dead helper scripts at the repo root. Either wire them in or remove.

### B23. Neural Archive history is capped at 50 rows with no pagination
**File:** `api/routers/auth.py:225, 356` and `web/src/pages/Profile.tsx:467` (`max-h-[500px]`)
For active users, only the most recent 50 entries are visible — there is no "load more" or filter. Consider cursor pagination + per-service filter.

---

## P2 — Polish, consistency, dead code

### B24. Duplicate styling — Profile uses both `record.service === 'asr'` branches identically
`web/src/pages/Profile.tsx:483–487` — both branches resolve to the same classes; the ternary is a no-op. Pick distinct colours so the user can visually separate ASR vs TTS in the archive.

### B25. `web/public/site.webmanifest` has empty `name`/`short_name`
Browsers report the site as nameless when "Add to Home Screen" is used. Set `"name": "Gunj — Nepali Voice"`.

### B26. Manifest references `/android-chrome-192x192.png` and `/android-chrome-512x512.png` that do not exist in `web/public/`
The manifest declares those icons but only `favicon.png`, `apple-touch-icon.png`, `browser_tab.png`, `header-logo.png` exist. Mobile install will fail to fetch icons.

### B27. `favicon.png` is 132 KB
Way too large for a favicon — it should be a 16×16/32×32 multi-resolution PNG or a small SVG. Currently every page load ships ~130 KB of icon.

### B28. `apple-touch-icon.png` — 11 KB but no MIME hints in `<link>`
Add `sizes="180x180"` so iOS picks the right one.

### B29. `browser_tab_new_cropped.png`, `new browser image.png`, `new webiste logo.png` at repo root
Three loose marketing PNGs (one is 2 MB) committed to the repo. Move under `docs/brand/` or delete.

### B30. `API_BASE_URL` decoding helper logs token errors to console
`web/src/utils/config.ts` (referenced) — JWT decode errors leak via `console.error` to the browser console which is fine in dev but noisy in production. Wrap in `if (import.meta.env.DEV)`.

### B31. `Dashboard.tsx` polling uses fixed 1500ms `setTimeout`
`web/src/pages/Dashboard.tsx:490` — should use exponential backoff. With the audio queue feature, a busy worker can keep clients polling for minutes.

### B32. `asr_service` and `tts_service` are imported eagerly inside `worker_ready` even though `preload_models` already gates by queue
`api/celery_worker.py:60–75` — imports are inside `if`, good. But the inference call sites at `tts_synthesize_task` and `asr_transcribe_task` re-check `if not asr_service.model:` — the registry already auto-loads, so the explicit check is redundant.

### B33. README quickstart says `docker-compose up --build` but agent guidelines say "Do NOT use `docker-compose.yml`" (the file is empty). Pick one source of truth.

### B34. Mixed branding — README says "ArcLogi", agent guidelines say "Gunj" is the project name, frontend shows "Gunj" header but profile says "ArcLogi Lab".

### B35. `senior_project_review_2026-03-24.md` and similar review docs reference a future date in 2026 — fine as a planning aid, but ensure these aren't being treated as historical context by other agents.

---

## Database / data integrity

### B36. `users` table allows arbitrary role strings
**Schema:** `role TEXT DEFAULT 'staff'`
No CHECK constraint enforcing the documented enum (`super_admin | model_trainer | researcher | staff | user`). A typo like `super-admin` (hyphen) silently breaks RBAC.

### B37. `user_sessions` has no foreign key to `users`
Orphaned rows accumulate when a user is deleted. Combined with the daily cleanup task (`api/celery_worker.py:153`) which only purges by `last_heartbeat`, deleted-user sessions stay forever.

### B38. `token_blacklist` has no automatic expiry purge
**Schema referenced in `api/utils/security.py`** — entries with `expires_at < now()` are never deleted. Table grows unboundedly. The `cleanup_stale_logs` Celery task purges `api_requests` and `audit_logs` but skips `token_blacklist`.

### B39. WAL files committed to git
`database/arclogi.db-shm`, `database/arclogi.db-wal` are present in the working tree. These should be in `.gitignore`. Anyone cloning will inherit a stale SHM and may see "database disk image is malformed" until SQLite recovers.

---

## Summary

| Severity | Count |
|----------|-------|
| P0 | 3 |
| P1 | 20 |
| P2 | 12 |
| Data | 4 |

Highest leverage fixes (≤ 30 min each):
1. **B01** — add `Response` import to `asr.py` (unbreaks SRT export).
2. **B02** — rename / consolidate the two `get_user_history` handlers and align the response shape.
3. **B04** — make `asr.py` and `tts.py` honour `maintenance_mode` directly.
4. **B26 + B27** — replace bloated `favicon.png` and add the missing manifest icons.
5. **B14** — drop `profile_picture` from the JWT payload and serve it via `/auth/me`.
