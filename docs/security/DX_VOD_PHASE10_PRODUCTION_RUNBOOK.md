# DX VOD — Phase 10 Production Deployment Runbook

**Mode:** Development preparation only — **not** a Production deployment authorization.  
**Date:** 2026-11-17  
**Scope:** Controlled future Production cutover for DX VOD.

---

## 1. Verdict framing

Development success ≠ Production readiness. This runbook lists **verified** requirements, **assumptions**, and **infrastructure-dependent** gates that OWNER must confirm before any Production migration or traffic.

---

## 2. Required environment variables

### Shared (existing `assert-production-env`)

| Variable | Role | Notes |
|---|---|---|
| `NODE_ENV=production` | Boot gate | Triggers fail-fast checks |
| `SESSION_SECRET` | App sessions | ≥24 chars, unique |
| `OTP_PEPPER` | OTP hashing | ≠ `SESSION_SECRET` |
| `INTERNAL_SECURITY_TOKEN` | Edge/internal | ≠ `SESSION_SECRET` |
| `DATABASE_URL` | API + worker | Persistent Postgres |
| `REDIS_URL` | API + worker | BullMQ + counters + BFF vault |
| `WEB_ORIGIN` / `NEXT_PUBLIC_SITE_URL` / `API_PUBLIC_URL` | HTTPS origins | Unless `ALLOW_INSECURE_HTTP` |

### DX VOD (Phase 10 — now enforced by `assert-production-env`)

| Variable | Role | Verified |
|---|---|---|
| `VOD_CONTENT_KEY_SECRET` | AES wrap KEK for `VideoContentKey.wrappedKey` | **Required** prod; ≠ SESSION_SECRET |
| `VOD_SESSION_IP_HMAC_SECRET` | IP fingerprint HMAC | **Required** prod; ≠ SESSION_SECRET |
| `VOD_BFF_CREDENTIAL_SECRET` | BFF credential cookie seal | **Required** for web/api; ≠ SESSION_SECRET |
| `VIDEO_MASTER_ROOT` | Private masters | **Required** prod path |
| `VIDEO_PACKAGE_ROOT` | Private HLS packages | **Required** prod path |
| `VIDEO_KEY_ROOT` | Private raw AES key objects | **Required** prod path |
| `VIDEO_STORAGE_BACKEND=local` | Storage adapter | MinIO **must remain disabled** |
| `WORKER_HEALTH_PORT` | Worker liveness | Default `4001` |
| `VOD_OPS_RETENTION_ENABLED` | Scheduled purge | Opt-in Production (`true` recommended) |
| `VOD_OPS_RETENTION_CRON` | Purge schedule | Default `15 3 * * *` |

**Secret generation (OWNER):**

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 48   # OTP_PEPPER
openssl rand -base64 48   # INTERNAL_SECURITY_TOKEN
openssl rand -base64 48   # VOD_CONTENT_KEY_SECRET
openssl rand -base64 48   # VOD_SESSION_IP_HMAC_SECRET
openssl rand -base64 48   # VOD_BFF_CREDENTIAL_SECRET
```

**Rotation notes:**

- Rotating `VOD_CONTENT_KEY_SECRET` makes historical `wrappedKey` rows unrecoverable unless raw keys remain under `VIDEO_KEY_ROOT` (preferred delivery path).
- Rotating `VOD_SESSION_IP_HMAC_SECRET` invalidates prior `ipHash` correlation (intentional).
- Rotating `VOD_BFF_CREDENTIAL_SECRET` invalidates sealed BFF credential cookies → users re-create playback sessions.

---

## 3. Database migration sequence

Apply **only** via approved Production migration tooling (e.g. `pnpm prod:migrate`). **Do not** run from this Development session.

Ordered VOD-related migrations (already applied in Development):

1. `20261108100000_lesson_video_asset`
2. `20261108103000_lesson_video_all`
3. `20261108011000_lesson_preview_asset`
4. `20261116180000_dx_vod_phase2` — VideoAsset / jobs / keys / sessions enums
5. `20261116190000_dx_vod_phase6_playback_sessions`
6. `20261116200000_dx_vod_phase81_h1_pending_rotation`
7. `20261117010000_dx_vod_phase83_lesson_playback_progress`
8. `20261117180000_dx_vod_phase9_ops` — VodOpsEvent / VodOpsAlert

**Prerequisites:** full prior schema chain; Redis + worker available before serving DX_VOD traffic.  
**Rollback:** Prisma migrations are forward-only in practice — restore from DB backup taken immediately before migrate.  
**Legacy lessons:** **Do not** auto-migrate 102 SITE_PROGRESSIVE lessons to DX_VOD. Manual OWNER cutover only (see §8).

---

## 4. Redis requirements

- Dedicated Redis reachable by API, worker, and web (BFF credential vault).
- Queues: `zharfa-jobs`, `zharfa-video`, `zharfa-vod-ops` (retention), `zharfa-content` (unrelated).
- Persistence: AOF or RDB recommended for queue durability (**infrastructure-dependent**).

---

## 5. Worker deployment

1. Deploy `@zharfa/worker` with same `DATABASE_URL`, `REDIS_URL`, `VIDEO_*_ROOT`, `VOD_CONTENT_KEY_SECRET`.
2. Health: `GET :WORKER_HEALTH_PORT/health` → `status=ok`, queue `zharfa-video`.
3. Concurrency: video worker locked to **1** (ffmpeg).
4. Restart recovery: incomplete packages cleaned; failed jobs never APPROVED/PUBLISHED.

---

## 6. Storage directory preparation

```bash
sudo mkdir -p /data/vod/{masters,packages,keys}
sudo chown -R <app-user>:<app-user> /data/vod
sudo chmod 750 /data/vod /data/vod/*
```

- Never map these under public web roots or nginx static aliases.
- Backup: masters + packages + keys + Postgres (together).
- Capacity monitoring: disk free space alerts (**infrastructure-dependent**).
- MinIO: **do not activate** (`VIDEO_STORAGE_BACKEND=minio` fails closed).

---

## 7. Health checks & monitoring

| Check | Expect |
|---|---|
| `GET /health` (API) | `status=ok` |
| `GET :4001/health` (worker) | `status=ok` + video queue |
| `GET /admin/vod-ops/overview` (OWNER) | All components healthy/degraded with honest detail |
| Alerts | `worker_heartbeat_loss`, `redis_unavailable`, `ffmpeg_failures`, etc. |

Suggested alert thresholds (tune after Production baseline — **assumption** until measured):

- Worker unavailable > 2 min → page
- Queue waiting+delayed > 50 → warn
- Session create failures ≥ 5 / 30m → warn
- Key auth denials/errors ≥ 8 / 30m → investigate

---

## 8. Legacy compatibility & manual cutover

**Preserve forever until OWNER cutover:**

- `SITE_PROGRESSIVE` lesson paths (`/media/...`)
- SpotPlayer licenses / mapping
- Enrollments, orders, progress rows

**Manual DX_VOD cutover (OWNER decisions):**

1. Upload master → process → READY_FOR_REVIEW.
2. OWNER/instructor review approve → APPROVED/PUBLISHED.
3. Set lesson `playbackProvider=DX_VOD` + `activeVideoAssetId` only after approval.
4. Never auto-convert legacy lessons.
5. Keep SpotPlayer enabled for PAID courses until OWNER disables mapping.

---

## 9. Pre-deploy smoke (Production, after migrate)

1. OWNER login → `/admin/vod-ops` renders.
2. Student FREE enrolled playback (SITE_PROGRESSIVE) still works.
3. Disposable DX_VOD asset: enqueue → worker → READY_FOR_REVIEW (not auto-playable).
4. Approve → create session → playlist/segment/key via BFF.
5. Renew + revoke session.
6. Progress PUT/GET.
7. Unauthorized/student cannot hit `/admin/vod-ops/*` (404).
8. Retention: manual purge or confirm scheduler job registered.

---

## 10. Rollback & recovery

| Failure | Action |
|---|---|
| Bad migrate | Restore DB backup; redeploy previous images |
| Worker down | API stays up; DX_VOD processing pauses; SITE_PROGRESSIVE/SpotPlayer unaffected |
| Storage disk full | Stop uploads; free space; failed jobs stay FAILED / PROCESSING_FAILED |
| Secret mis-set | Fix env; restart; expect session/credential invalidation |

---

## 11. Manual OWNER approval gates

- [ ] Secrets generated and stored in vault
- [ ] Private volumes mounted + permissions verified
- [ ] Migrations reviewed + backup taken
- [ ] Worker + Redis + API health green
- [ ] No MinIO / Nginx / DNS changes in this phase
- [ ] Legacy cutover plan accepted (no auto migration)
- [ ] Post-deploy smoke signed off

---

## 12. Assumptions vs verified

| Item | Status |
|---|---|
| Local Dev security boundaries (authz, BFF, keys) | **Verified** in prior phases + Phase 10 code review |
| Production assert for VOD secrets/roots | **Verified** in `assert-production-env` |
| Retention scheduler | **Verified** in Development (BullMQ) |
| Event explorer filters UI | **Verified** in Development |
| Real multi-node rate-limit / XFF edge trust | **Infrastructure-dependent** |
| Safari/hls.js Production CDN latency | **Not verified** (no CDN; Dev-only) |
| Disk exhaustion under Production load | **Assumption** — monitor required |
