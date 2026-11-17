# DX VOD — Phase 3 report (Private Upload + Storage Pipeline)

**Date:** 2026-11-16  
**Authorized scope:** Private master upload + storage pipeline only.  
**Explicitly out of scope:** Transcoding, encryption/HLS packaging, Playback API, Player UI, MinIO runtime, production migrate/deploy/DNS.

---

## Verdict

Phase 3 is **complete for the authorized scope**. Instructor masters land in private storage via `ObjectStorageAdapter`; ownership is enforced with `CourseInstructor`; public `/media/lessons` is rejected for new instructor writes; the 102 legacy lessons are untouched. **Do not start Phase 4 until OWNER accepts this report.**

---

## 1. Architecture (Storage Pipeline)

```
Instructor Studio / BFF
  POST /api/instructor/uploads/video-master?courseId=…
        │ multipart (same-origin + session)
        ▼
Nest VideoUploadController
  POST /instructor/me/courses/:courseId/video-assets
        │ InstructorGuard (ACTIVE profile)
        │ CourseInstructor ownership check
        │ MIME magic + size + opaque key
        ▼
VideoAsset row (UPLOADING → UPLOADED | PROCESSING_FAILED)
        │
        ▼
ObjectStorageAdapter.put("master", …)
  LocalObjectStorage → VIDEO_MASTER_ROOT
  (package/key roots reserved; MinIO fail-closed)
```

### Root separation
| Root | Env | Phase 3 use |
|------|-----|-------------|
| `master` | `VIDEO_MASTER_ROOT` | Original uploaded masters only |
| `package` | `VIDEO_PACKAGE_ROOT` | Reserved for processed HLS (later) |
| `key` | `VIDEO_KEY_ROOT` | Reserved for wrapped keys (later) |

Masters are never written to `package`/`key`. App services depend on `OBJECT_STORAGE` token — not raw FS paths.

### Object key shape
`courses/{courseId}/assets/{assetId}/source.{ext}`  
Client filename is display-only (`originalFilename`); never a path segment.

### Publishability gate
- Success → `VideoAsset.status = UPLOADED`
- Failure / incomplete verify → `PROCESSING_FAILED`, `lessonId` cleared, object deleted when needed
- Phase 3 **never** sets `Lesson.activeVideoAssetId` or `playbackProvider = DX_VOD`
- Incomplete uploads cannot `attach-lesson`

---

## 2. API surface

| Method | Path | Role |
|--------|------|------|
| `POST` | `/instructor/me/courses/:courseId/video-assets` | Multipart master upload |
| `GET` | `/instructor/me/courses/:courseId/video-assets` | List own assets for course |
| `GET` | `/instructor/me/video-assets/:assetId` | Get own asset (no object key) |
| `POST` | `/instructor/me/video-assets/:assetId/attach-lesson` | Link UPLOADED → draft/rejected lesson |
| BFF | `/api/instructor/uploads/video-master?courseId=` | Same-origin multipart forward |

Public DTO fields: `id`, `courseId`, `lessonId`, `status`, `originalFilename`, `contentType`, `byteSize`, `checksumSha256`, `storageBackend`, timestamps — **no** `masterObjectKey`, no `/media` URL.

---

## 3. Security controls

| Threat | Mitigation |
|--------|------------|
| Path traversal | `assertSafeObjectKey` + `realpath` containment under root |
| Symlink escape | `lstat` walk + reject symlink targets outside root |
| MIME spoof | Magic bytes (ftyp / EBML / OggS) after declared type |
| Oversized file | `VIDEO_MASTER_MAX_BYTES` (150 MiB) + multer `fileSize` |
| Cross-instructor | `CourseInstructor` + `uploadedByProfileId` + lesson submitter check |
| Public media write | `assertNotPublicMediaPath` on instructor lesson create/patch |
| Incomplete attach | Only `UPLOADED` may attach; never `activeVideoAssetId` |
| MinIO premature | `VIDEO_STORAGE_BACKEND=minio` still throws |

Legacy OWNER `/api/admin/uploads/lesson-video` → `/media/lessons` remains for OWNER progressive (unchanged). Instructor path does not use it.

---

## 4. Legacy lessons (constraint 9)

Post-Phase-3 local DB check:

| Metric | Value |
|--------|-------|
| `SITE_PROGRESSIVE` lessons | **102** (unchanged) |
| `DX_VOD` lessons | **0** |
| `activeVideoAssetId` set | **0** |
| `VideoAsset` rows | **0** (no auto-ingest) |

No backfill/migration job ran in Phase 3.

---

## 5. Tests

| Suite | Coverage |
|-------|----------|
| `video-upload.rules.spec.ts` | Magic, size, sanitize, opaque keys, public-path ban |
| `video-upload.integration.spec.ts` | Ownership, isolation, private master vs package, traversal, symlink escape, incomplete attach, concurrent uploads, no Lesson mutation |
| Prior Phase 2 storage/factory/MinIO fail-closed | Still green |

**Result:** `@zharfa/api` vitest **159 passed**; API typecheck **OK**.

---

## 6. Changed files (Phase 3)

- `apps/api/src/vod/upload/video-upload.rules.ts` (+ specs)
- `apps/api/src/vod/upload/video-upload.service.ts`
- `apps/api/src/vod/upload/video-upload.controller.ts`
- `apps/api/src/vod/upload/video-upload.integration.spec.ts`
- `apps/api/src/vod/storage/local-object-storage.ts` (symlink hardening)
- `apps/api/src/instructor/instructor.module.ts`
- `apps/api/src/instructor/instructor-content.service.ts` (reject `/media`, submit accepts private UPLOADED)
- `apps/web/app/api/instructor/uploads/video-master/route.ts`
- `apps/api` deps: `multer`, `@types/multer`
- `docs/security/DX_VOD_PHASE3_REPORT.md` (this file)
- `docs/security/MIGRATION_HISTORY_DEV_NOTE.md` (resolve incident)

---

## 7. Infra limits (current)

- Storage backend: **local only** under `.data/vod/{masters,packages,keys}` (or env roots)
- No MinIO/S3 service, bucket, or credentials wired
- No worker/transcode queue consumer yet (`VideoProcessingJob` unused)
- Upload is buffered in memory (multer `memoryStorage`) — acceptable for 150 MiB ceiling in Phase 3; streaming-to-adapter is a later hardening item
- No authz download of masters yet (intentional — Phase 4+)

---

## 8. Remaining risks

1. OWNER progressive upload still writes public `/media/lessons` (by design until cutover).
2. Masters have no encryption-at-rest beyond filesystem permissions.
3. No virus scanning on video masters (ticket ClamAV path not reused yet).
4. Memory-buffered multipart may pressure API under concurrent large uploads.
5. Studio UI for private upload not fully productized in this phase (API + BFF ready).
6. **Dev migration history** previously used `migrate resolve` — see companion note; **independent review required before any production migrate**.

---

## 9. Gate to Phase 4

**Stop here.** Phase 4 (transcoding / packaging) requires OWNER acceptance of this report and separate authorization. No production migration, deployment, or DNS change from this work.
