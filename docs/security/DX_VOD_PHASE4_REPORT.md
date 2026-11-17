# DX VOD — Phase 4 report (Processing Pipeline)

**Date:** 2026-11-16  
**Authorized scope:** Independent worker processing — probe, unencrypted HLS packaging, job status/retry/cancel, private package storage.  
**Out of scope (not done):** HLS encryption/keys, playback auth/session, secure delivery/nginx, player/UI, progressive lesson migration, production migrate/deploy.

---

## Verdict

Phase 4 is **complete for the authorized scope**. Masters can be validated and packaged into private HLS via a concurrency-1 BullMQ worker. Success moves an asset to `READY_FOR_REVIEW` only — **not** playable, **not** bound to `Lesson.activeVideoAssetId` / `playbackProvider`. **Do not start Phase 5 until OWNER accepts this report.**

---

## Operational carry-overs from Phase 3 acceptance (still open)

These were accepted as known limits and remain true:

1. **Upload memory buffering (≤150 MiB)** — still used for instructor multipart ingest. Processing path uses `putFile` / `materializeToFile` (stream/copy) so transcode does not re-buffer masters in JS. Streaming upload remains a **pre-Production** requirement.
2. **OWNER `/media` progressive upload** — still a separate, higher-risk legacy path; not the DX VOD pipeline.
3. **`UPLOADED` / `READY_FOR_REVIEW` ≠ ready to play** — no malware scan, no HLS encryption, no playback authorization.
4. **`MIGRATION_HISTORY_DEV_NOTE.md`** — must be reviewed before any Production migration plan. No Production change is authorized.

---

## 1. Architecture

```
Instructor/OWNER
  POST …/video-assets/:id/process
        │
        ▼
VideoProcessingService
  • reject if QUEUED/RUNNING exists (single-flight)
  • create VideoProcessingJob (QUEUED)
  • enqueue BullMQ queue zharfa-video
        │
        ▼
Worker (concurrency = 1)
  materialize master → ffprobe validate
  → ffmpeg unencrypted HLS ladder
  → ObjectStorageAdapter.putFile("package", …)
  → VideoAssetVersion + VideoRendition
  → asset READY_FOR_REVIEW / PROCESSING_FAILED
  → NEVER Lesson.activeVideoAssetId / playbackProvider
```

| Queue | Jobs | Concurrency |
|-------|------|-------------|
| `zharfa-jobs` | SpotPlayer / health | default |
| `zharfa-video` | `video-transcode` | **1** |

### HLS ladder (no encryption)
- Source-aware: 360p / 720p / 1080p — **no upscale**
- Master + variant playlists + `.ts` segments under `VIDEO_PACKAGE_ROOT`
- Key shape: `courses/{courseId}/assets/{assetId}/v{n}/hls/...`

### Status machine
| Job | Asset |
|-----|-------|
| `QUEUED` → `RUNNING` → `SUCCEEDED` | `UPLOADED` → `PROCESSING` → `READY_FOR_REVIEW` |
| failure | `PROCESSING_FAILED` |
| `CANCELED` (queued or mid-run) | restore toward `UPLOADED` |

Retry: BullMQ attempts (3, exponential backoff) + `VideoProcessingJob.attempts` / `maxAttempts`. Cancel sets `CANCELED`; worker polls and SIGTERM/SIGKILL ffmpeg.

---

## 2. API surface

| Who | Endpoint | Action |
|-----|----------|--------|
| Instructor | `POST /instructor/me/video-assets/:id/process` | Enqueue |
| Instructor | `GET /instructor/me/video-jobs/:id` | Status (`playable: false`) |
| Instructor | `POST /instructor/me/video-jobs/:id/cancel` | Cancel |
| OWNER | `POST /admin/video-assets/:id/process` | Enqueue |
| OWNER | `GET /admin/video-jobs/:id` | Status |
| OWNER | `POST /admin/video-jobs/:id/cancel` | Cancel |

Web BFFs under `/api/instructor/me/video-assets/...` and `.../video-jobs/...`.

---

## 3. Storage changes

`ObjectStorageAdapter` extended with:
- `putFile` — stream local file → object (`wx`)
- `materializeToFile` — object → local path for ffmpeg

Masters remain in `master` root; packages only in `package` root. MinIO still fail-closed.

---

## 4. Tests

| Suite | Result |
|-------|--------|
| `@zharfa/api` vitest | **162 passed** (incl. processing single-flight/cancel, storage putFile) |
| `@zharfa/api` typecheck | OK |
| `@zharfa/worker` vitest | **7+** (ladder, package keys, real ffmpeg probe+HLS+ingest, MinIO fail-closed, concurrent guard) |
| `@zharfa/worker` typecheck | OK |

Real ffmpeg/ffprobe used in worker integration (tiny generated clip).

---

## 5. Changed files (Phase 4)

**API**
- `vod/processing/*` (types, queue, service, controller, specs)
- `vod/storage/object-storage.types.ts` + `local-object-storage.ts` (+ putFile/materialize)
- `instructor.module.ts` wiring

**Worker**
- `video-transcode/*` (ffprobe, ladder, ffmpeg-hls, ingest, process, local storage mirror)
- `main.ts` — second Worker on `zharfa-video` concurrency 1

**Web**
- BFF process / job status / cancel routes

**Docs**
- `docs/security/DX_VOD_PHASE4_REPORT.md`

---

## 6. Asset meaning after Phase 4

| Status | Meaning |
|--------|---------|
| `UPLOADED` | Private master stored; not probed/packaged yet |
| `PROCESSING` | Worker actively packaging |
| `READY_FOR_REVIEW` | Unencrypted HLS package exists in private storage — **still not for students** |
| `PROCESSING_FAILED` | Safe to retry enqueue after fix |

`PUBLISHED` / lesson binding / DX_VOD provider flip remain later OWNER-controlled phases.

---

## 7. Remaining risks / honest limits

1. **Unencrypted HLS** — package theft = clear playback if object store is exposed; encryption is Phase 5+.
2. **No playback/delivery** — nothing serves `.m3u8`/`.ts` to clients yet.
3. **No AV scan** on masters before/after process.
4. **CPU/RAM** — concurrency 1 still needs headroom for 1080p; small VPS can stall.
5. **Upload still memory-buffered** — must stream before Production.
6. **Worker storage duplicate** of LocalObjectStorage — keep in sync until shared package extraction.
7. **Segment rows** — only MASTER + HLS_VARIANT playlists are DB-rowed; `.ts` objects exist in package root but are not individually indexed (acceptable for Phase 4).
8. **Production migrate/deploy** — not authorized; see `MIGRATION_HISTORY_DEV_NOTE.md`.

---

## 8. Gate to Phase 5

**Stop here.** Phase 5 (encryption / keys) requires separate OWNER approval. No Production migration, deployment, or DNS change from this work.
