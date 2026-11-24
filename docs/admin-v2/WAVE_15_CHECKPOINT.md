# Wave 15 Checkpoint — Release Candidate & Staging Rehearsal

**Branch / worktree:** `feat/admin-v2-wave-15-staging-integration`  
**Path:** `/Users/dn/Desktop/htdev-admin-v2-wave-15-staging-integration`  
**Baseline:** `ed9d3daff2d22452051341d30de2099c5421365f`  
**Tip:** `280bd1c840546d707156e83d0a73f4611bd3836a`  
**DB:** `zharfa_wave15_test` (+ `zharfa_wave15_upgrade`, `zharfa_wave15_restore`)  
**Ports:** Web `:3032` · API `:4032` · Worker health `:4033` (Wave 13 `:3031`/`:4031` preserved)

## Gates

| Gate | Result | Evidence |
| --- | --- | --- |
| **A — Reproducible Build** | **PASS** | frozen lockfile; api/worker/web builds; Prisma generate; started from `dist` + standalone |
| **B — Migration** | **PASS** | Fresh 41 migrations; upgrade from Wave 13 dump; idempotent redeploy |
| **C — Runtime Integration** | **PASS** | Health web/api/worker; Redis DB15; OTP login; queue isolation after fix |
| **D — Security** | **PASS** | OWNER + STAFF RBAC smoke 26/27 (analytics path miss fixed); Wave A prior; secret scan clean |
| **E — Authenticated Visual** | **OPEN / FAIL** | No host browser evidence this wave; see `WAVE_15_MANUAL_VISUAL.md` |
| **F — Load & Recovery** | **PASS** | HTTP load 0 errors; backup/restore app reads OK |

## HTTP load (OWNER token, 520-customer spend dataset)

| Concurrency | Throughput | HTTP errors | p50 / p95 / p99 (ms) |
| --- | --- | --- | --- |
| 4 | 415 ops/s | 0 | 4.0 / 25.0 / 48.1 |
| 8 | 548 ops/s | 0 | 5.7 / 16.2 / 50.1 |
| 16 | 544 ops/s | 0 | 10.4 / 24.0 / 55.3 |

Spend sort HTTP: `total=520`, first `w15load_u0000` / `520000` Toman.

**c=8 vs c=4:** HTTP scales up; earlier Wave 14 SQL c=8 dip was DB-session contention, not an HTTP regression.

## Smoke (RBAC on)

- OWNER: courses/orders/customers/tickets/articles/catalog/staff/roles/settings/security/vod-ops **200**; course create **201**
- Finance: orders/transactions **200**; articles/settings/staff **403**
- Content: articles/courses **200**; orders/settings **403**
- Empty STAFF: me/permissions **200**; courses **403**

## Backup / restore

- `pg_dump -Fc` → `/tmp/w15-backup.dump` (245K)
- Restore → `zharfa_wave15_restore`: 526 users, 520 PAID orders, 71 permissions, 5 memberships, Wave 14 index present
- API against restore DB: OWNER OTP → `/admin/courses` 200, `/admin/staff` 200

## Rollback

| Layer | Guidance |
| --- | --- |
| App | Deploy previous SHA only with matching API/Web pair (paginated catalog responses since Wave 14) |
| DB | Additive index — safe to leave; do **not** assume `migrate resolve` reverses data. Restore from backup for true DB rollback |
| Forward-fix | Prefer restore + re-migrate over reverse-engineering Prisma down migrations |

## External status

| Item | Status |
| --- | --- |
| Remote Staging deployment | **NOT PERFORMED** (no authorization) |
| Production | **NO-GO** |
| Local staging rehearsal | **CONDITIONAL GO** (Gate E visual still OPEN) |

## Fixes shipped this wave

1. Redis URL DB index parsing for BullMQ  
2. Staging OTP under `ALLOW_INSECURE_HTTP`  
3. Release scripts/docs/manifest  

Manifest: `WAVE_15_RELEASE_MANIFEST.md`  
Defects: `WAVE_15_DEFECT_REGISTER.md`
