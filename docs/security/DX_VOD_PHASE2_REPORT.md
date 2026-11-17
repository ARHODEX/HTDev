# DX VOD — Phase 2 report (Schema + catalog leak fix)

**Date:** 2026-11-16  
**Scope authorized:** Additive schema/migration in **development** only; FREE catalog media leak fix; regression tests; MinIO-ready storage adapter interface (not MinIO in runtime).  
**Not authorized / not done:** Production migration, deploy, DNS, SpotPlayer removal, Phase 3+ processing/player.

---

## Verdict

Phase 2 is **complete for the authorized scope**. Schema validates, migration applied on local Postgres, public catalog no longer exposes lesson `videoAsset` / `previewAsset` paths, security/compat tests pass. **Do not start Phase 3 until OWNER accepts this report.**

---

## 1. Schema (additive)

### Enums
| Enum | Values |
|------|--------|
| `VideoPlaybackProvider` | `SPOTPLAYER`, `SITE_PROGRESSIVE`, `DX_VOD` |
| `VideoAssetStatus` | `UPLOADING` → `ARCHIVED` (incl. processing/review) |
| `VideoRenditionKind` | `MASTER`, `SOURCE_COPY`, `HLS_VARIANT`, `THUMBNAIL`, `PREVIEW_CLIP` |
| `VideoProcessingJobStatus` | `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `CANCELED` |

### `Lesson` additions (legacy columns kept)
- `playbackProvider` (default `SITE_PROGRESSIVE`, indexed)
- `activeVideoAssetId` (unique, FK → `VideoAsset`, `ON DELETE SET NULL`)
- Existing `videoAsset` / `previewAsset` **retained** for SITE_PROGRESSIVE dual-read

### New models
| Model | Role |
|-------|------|
| `VideoAsset` | Private master metadata (`masterObjectKey`, `storageBackend=local\|minio-ready`) |
| `VideoAssetVersion` | Versioned packages |
| `VideoRendition` | HLS/derivative object keys under package root |
| `VideoContentKey` | Wrapped HLS AES-128 material (no plaintext) |
| `VideoProcessingJob` | Transcode queue row (idempotencyKey unique) |
| `PlaybackSession` | Concurrent-session reserve (behavior in later phase) |
| `VideoSecuritySetting` | Singleton `default` (seeded: max 2 sessions, TTL 120s, `auth_request`) |

### Backfill rule (migration SQL)
```
videoAsset non-empty → SITE_PROGRESSIVE
else → SPOTPLAYER
```
Local DB after apply: **102** lessons → `SITE_PROGRESSIVE` (all current rows had a non-empty `videoAsset`).

---

## 2. Migration

| Item | Value |
|------|--------|
| File | `packages/database/prisma/migrations/20261116180000_dx_vod_phase2/migration.sql` |
| Apply method (dev) | `prisma migrate deploy` |
| Reset | **Not used** |
| Historical migrations | **Unchanged** |
| Prod | **Not applied** |

**Dev note:** `20261116160000_instructor_studio_finance` was already present in DB from earlier manual apply but unfinished in `_prisma_migrations`. Resolved with `migrate resolve --applied` (no reset), then Phase 2 deployed. Schema is up to date locally.

Verified post-apply: tables exist, VideoAsset FKs present, `Lesson_playbackProvider_idx`, `VideoSecuritySetting` seed row `default`.

---

## 3. Catalog media leak fix (before new player)

| Surface | Change |
|---------|--------|
| Public course detail / cards | Lessons expose only `hasSiteVideo` / `hasPreviewMedia`; no `videoAsset`, `previewAsset`, object keys |
| Course hero | `hasHeroPreview` boolean only |
| Entitled playback | `PlaybackAuthzService` + authed `/catalog/.../playback` (src only after entitlement) |
| Legacy `/media` progressive | **Still public** (approved gradual cutover) — marked unmigrated in OWNER UI/docs |

Helpers: `apps/api/src/catalog/public-media-sanitize.ts`.

---

## 4. Storage adapter (MinIO-ready, local only)

| File | Role |
|------|------|
| `vod/storage/object-storage.types.ts` | `ObjectStorageAdapter` contract + safe key rules |
| `vod/storage/local-object-storage.ts` | Local FS under `VIDEO_*_ROOT` |
| `vod/storage/object-storage.factory.ts` | `VIDEO_STORAGE_BACKEND=local`; **throws** if `minio` |
| `vod/storage/object-storage.module.ts` | Global Nest provider `OBJECT_STORAGE` |

MinIO packages / compose / DNS: **not introduced**.

---

## 5. OWNER / docs: unmigrated progressive

- Admin course draft returns `playbackProvider`, `progressiveUnmigrated`, `activeVideoAssetId`
- Curriculum editor shows tag: **progressive قدیمی · مهاجرت‌نشده** for `SITE_PROGRESSIVE`
- Labels helper: `vod/playback-provider.ts`

---

## 6. Settlement fail-closed (unchanged, reconfirmed)

`settlementDays > 0` still rejected (`settlement-policy.ts`). No early withdrawable balance until settle job ships.

---

## 7. Tests executed

| Suite | Result |
|-------|--------|
| Full `@zharfa/api` vitest | **145 passed** (39 files) |
| Incl. `public-media-sanitize.spec` (FREE/PAID/card leak) | pass |
| Incl. `schema-phase2.compat.spec` (enums, additive SQL, FK/index markers) | pass |
| Incl. `object-storage.spec` / `playback-provider.spec` | pass |
| Incl. `settlement-policy.spec` | pass |
| `prisma validate` + `generate` | pass |
| Local `migrate deploy` Phase 2 | pass |
| `@zharfa/api` / `@zharfa/database` typecheck | (run in same session) |

---

## 8. Changed files (Phase 2)

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20261116180000_dx_vod_phase2/migration.sql`
- `apps/api/src/catalog/public-media-sanitize.ts` (+ `.spec.ts`)
- `apps/api/src/catalog/catalog.mapper.ts` / `playback-authz.service.ts` / controller wiring (from Phase 2 start)
- `apps/api/src/vod/**` (storage + provider labels + compat tests)
- `apps/api/src/app.module.ts` (`ObjectStorageModule`)
- `apps/api/src/admin/admin.service.ts`
- `apps/web/lib/admin.ts`, `apps/web/components/admin/curriculum-editor.tsx`
- Web authorized playback / BFF routes (pre-player entitlement path)
- `docs/security/DX_VOD_PHASE2_REPORT.md` (this file)

---

## 9. Remaining risks (blockers / watch)

1. **Public `/media/*` progressive still guessable** until gradual cutover (authz path exists; static route not removed).
2. **No DX_VOD upload/transcode/player yet** — schema only; `activeVideoAssetId` unused in runtime delivery.
3. **Wrapped content keys / PlaybackSession** unused until later phases — do not treat as security controls yet.
4. **Production migration not run** — requires explicit OWNER approval + ops window.
5. **Settlement job still absent** — keep `settlementDays=0`.
6. **Instructor finance migration history** was repaired via `migrate resolve` on this dev DB; prod must be checked carefully before any deploy migrate.
7. All current lessons backfilled to `SITE_PROGRESSIVE` because they had files — SpotPlayer coexistence still gated by mapping + `spotPlayerProtected` in authz/mapper, not by provider enum alone until OWNER migrates rows.

---

## 10. Gate to Phase 3

**Stop here.** Phase 3 (processing pipeline / private upload / worker) requires OWNER acceptance of this report and a separate authorization. No production migrate/deploy from this work.
