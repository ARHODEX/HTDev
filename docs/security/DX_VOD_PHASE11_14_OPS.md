# DX VOD — Phase 11–14 Operational Guide

**Status:** Repository preparation + Development inventory.  
**Production execution:** Blocked until OWNER provides `.env.production` and host access.

---

## 1. Production deploy sequence (when access exists)

```bash
# On the Production host (OWNER-operated)
cp .env.production.example .env.production
# Fill real secrets — never commit. Generate with openssl rand -base64 48

# Ensure VOD secrets + roots are set (assert-production-env enforces):
# VOD_CONTENT_KEY_SECRET, VOD_SESSION_IP_HMAC_SECRET, VOD_BFF_CREDENTIAL_SECRET
# VIDEO_MASTER_ROOT=/data/vod/masters (compose maps volumes)

pnpm prod:up
pnpm prod:migrate

# Host Nginx/TLS → 127.0.0.1:3000 (web) and :4000 (api)
# Never alias /data/vod/* publicly

curl -s http://127.0.0.1:4000/health
curl -s http://127.0.0.1:4001/health
curl -s http://127.0.0.1:3000/api/health
```

Compose now mounts private volumes:

- `zharfa_prod_vod_masters` → `/data/vod/masters`
- `zharfa_prod_vod_packages` → `/data/vod/packages`
- `zharfa_prod_vod_keys` → `/data/vod/keys`

Worker image includes `ffmpeg` / `ffprobe`.

---

## 2. Service restart / worker recovery

| Symptom | Action |
|---|---|
| API unhealthy | `docker compose -f docker-compose.prod.yml --env-file .env.production restart api` |
| Worker dead | restart worker; check `:4001/health`; inspect BullMQ `zharfa-video` failed |
| Queue backlog | confirm worker ffmpeg; disk free on package volume |
| Redis down | API/worker degrade; restore redis volume; playback sessions fail-closed |

---

## 3. Legacy migration (OWNER-gated)

**Inventory (Dev DB snapshot):** 102 lessons, all `SITE_PROGRESSIVE` at gate time.

APIs (OwnerGuard → 404 for non-owners):

| Method | Path |
|---|---|
| GET | `/admin/vod-migration/inventory` |
| GET | `/admin/vod-migration/lessons/:id/readiness` |
| PATCH | `/admin/vod-migration/video-assets/:id/review` `{ decision: approve\|reject\|publish }` |
| POST | `/admin/vod-migration/lessons/:id/cutover` `{ videoAssetId, confirm: true }` |
| POST | `/admin/vod-migration/lessons/:id/rollback` `{ confirm: true }` |

Rules:

- Never auto-migrate all 102.
- Cutover requires APPROVED/PUBLISHED asset + HLS version + content key.
- Legacy `Lesson.videoAsset` preserved for rollback.
- Rollback requires on-disk progressive file still present.
- SpotPlayer lessons untouched by this workflow.

CLI inventory (read-only):

```bash
cd apps/api && node scripts/vod-migration-inventory.mjs
```

---

## 4. Backup & recovery (required before Production cutover)

| Asset | Backup | Restore note |
|---|---|---|
| Postgres | `pg_dump` / volume snapshot | Restore before app start |
| Redis | AOF volume | Queues rebuild; sessions may invalidate |
| `/data/media` | rsync/snapshot | SITE_PROGRESSIVE |
| `/data/vod/masters` | rsync/snapshot | Reprocess source |
| `/data/vod/packages` | rsync/snapshot | HLS |
| `/data/vod/keys` | **encrypted backup** | Required for playback if wrap secret rotated |
| `.env.production` | vault only | Never in git |

**RPO/RTO:** OWNER must set after first restore drill — not claimed until executed.

---

## 5. Secret rotation

1. Generate new secret → store in vault.
2. Dual-run window if needed (content key: prefer raw key objects under `VIDEO_KEY_ROOT`).
3. Update `.env.production` → recreate containers.
4. Expect BFF credential invalidation when rotating `VOD_BFF_CREDENTIAL_SECRET`.

---

## 6. Incident response (short)

1. Check `/admin/vod-ops` health + alerts (OWNER).
2. If media leak suspected: revoke sessions, rotate secrets, take storage offline.
3. If entitlement broken: stop cutovers; rollback affected lessons; preserve logs.
4. Never delete masters before verified rollback path.

---

## 7. Nginx

Use `deploy/nginx/` for public web/api.  
Do **not** apply `dx-vod-delivery.PROPOSAL.conf` without separate OWNER authorization.  
Current Production delivery: Nest/BFF streamed — private roots must not be aliased.
