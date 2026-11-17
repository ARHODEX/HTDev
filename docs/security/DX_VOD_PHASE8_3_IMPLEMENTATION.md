# DX VOD — Phase 8.3 Implementation Report

**Date:** 2026-11-17  
**Mode:** Development-only — persistent playback progress & resume  
**Prerequisites:** Phase 8.1 ACCEPTED (Dev); Phase 8.2 CONDITIONAL PASS (Dev)  
**Claim:** Evidence-based implementation report for independent adversarial audit — **not** self-certified PASS

---

## 1. Architecture and data flow

```
DxVodPlayer / ProgressiveLessonWatch
  │  GET progress (cookies) → BFF → Nest
  │  PUT progress { courseId, positionSeconds, revision, sessionId? }
  │     (no sessionToken, no client duration, no client completed)
  ▼
Next BFF (/api/vod/progress/**)
  │  requireAppSession (+ CSRF on PUT)
  │  DX_VOD: Redis credential → attach sessionToken server-side
  ▼
Nest PlaybackProgressService
  │  entitlement / enrollment
  │  lesson↔course binding + provider rules
  │  DX_VOD: requireValidSession + asset/lesson/course match
  │  duration from VideoAsset.durationSeconds (DX) or lesson.durationMinutes×60 (progressive)
  │  completion = sticky OR position/duration ≥ 0.9
  │  optimistic concurrency via revision (+ updateMany guard)
  ▼
LessonPlaybackProgress (Postgres)
```

Progress is a **convenience** feature — never entitlement, payment, or attendance proof.

---

## 2. Schema and migration

**Model:** `LessonPlaybackProgress`  
**Migration:** `packages/database/prisma/migrations/20261117010000_dx_vod_phase83_lesson_playback_progress/migration.sql`

| Field | Notes |
|---|---|
| `userId`, `courseId`, `lessonId` | FK cascade |
| `positionSeconds` | `Decimal(12,3)` |
| `durationSeconds` | Server snapshot used for validation |
| `completed`, `completedAt` | Sticky; never cleared by replay |
| `revision` | Optimistic concurrency |
| `videoAssetId` | Last DX_VOD asset on write (nullable for progressive) |

**Uniqueness:** `@@unique([userId, lessonId])`  
**Indexes:** `(userId, courseId)`, `(courseId, completed)`, `(lessonId)`

Applied in Development via `prisma migrate deploy` (local DATABASE_URL). **No Production migrate.**

---

## 3. API and BFF routes

| Method | Nest | BFF |
|---|---|---|
| GET | `/vod/progress/lessons/:lessonId?courseId=` | `/api/vod/progress/lessons/:lessonId?courseId=` |
| PUT | `/vod/progress/lessons/:lessonId` | `/api/vod/progress/lessons/:lessonId` |
| GET | `/vod/progress/courses/:courseId/summary` | `/api/vod/progress/courses/:courseId/summary` |

PUT rejects client `sessionToken` and `completed`. Client-forged `clientDurationSeconds` is ignored in Nest.

---

## 4. Authorization guarantees

- User id from AuthGuard only.
- Course entitlement (enrollment / paid order / OWNER / assigned instructor).
- Lesson must belong to course; student-visible lessons must be PUBLISHED.
- SpotPlayer non-preview lessons: progress API forbidden.
- DX_VOD writes require valid ACTIVE playback session matching user, course, lesson, and `activeVideoAssetId`.
- Progress never grants media/session access.

---

## 5. Progress consistency and concurrency

- Client sends `revision` from last GET/PUT.
- Server `updateMany` where `revision = expected`; mismatch → **409** with `current` DTO.
- Delayed/stale writers cannot overwrite newer revisions.
- Completion is **sticky** (`completed = existing || newlyCompleted`).
- Multi-tab: loser gets 409 and refreshes local revision.

---

## 6. Completion threshold

**`PLAYBACK_COMPLETION_THRESHOLD = 0.9`** (90% of authoritative duration).  
Position may be ≤ duration + **2s** tolerance.  
Completed lessons resume from **start** (`resumeFromStart: true`), not the final second.

---

## 7. Player resume/save behavior

**DX_VOD (`DxVodPlayer`):**
1. Session ready → load progress.
2. Attach HLS once per `sessionId` (renew-safe).
3. On `loadedmetadata`, seek to `resumePositionSeconds` when appropriate.
4. Save ~every 15s while playing; force on pause/ended; keepalive on unmount.
5. Progress failures logged softly — playback continues.
6. Single Phase 8.1 renew path only.

**SITE_PROGRESSIVE (`ProgressiveLessonWatch`):** same save/resume pattern when Nest has `durationMinutes`; no VOD session.

**SpotPlayer:** unchanged; no site progress.

---

## 8. Provider-specific behavior

| Provider | Progress |
|---|---|
| DX_VOD | Full (session-bound writes, `VideoAsset.durationSeconds`) |
| SITE_PROGRESSIVE | Supported when `durationMinutes` set; enrollment authz |
| SPOTPLAYER | Fail closed on progress API for non-preview |
| Unknown | Fail closed |

---

## 9. Exact files created/modified

### Created
- `packages/database/prisma/migrations/20261117010000_dx_vod_phase83_lesson_playback_progress/migration.sql`
- `apps/api/src/vod/progress/playback-progress.constants.ts`
- `apps/api/src/vod/progress/playback-progress.service.ts`
- `apps/api/src/vod/progress/playback-progress.controller.ts`
- `apps/api/src/vod/progress/playback-progress.rules.spec.ts`
- `apps/api/src/vod/progress/playback-progress.integration.spec.ts`
- `apps/web/lib/vod/progress-client.ts`
- `apps/web/lib/vod/use-playback-progress.ts`
- `apps/web/lib/vod/m82-1-orphan-revoke.spec.ts`
- `apps/web/app/api/vod/progress/lessons/[lessonId]/route.ts`
- `apps/web/app/api/vod/progress/courses/[courseId]/summary/route.ts`
- `apps/web/components/progressive-lesson-player.tsx`
- `docs/security/DX_VOD_PHASE8_3_IMPLEMENTATION.md`

### Modified
- `packages/database/prisma/schema.prisma`
- `apps/api/src/vod/vod.module.ts`
- `apps/web/lib/vod/nest-client.ts` (PUT support)
- `apps/web/lib/vod/use-dx-vod-session.ts` (**M-82-1 fix**)
- `apps/web/components/dx-vod-player.tsx`
- `apps/web/components/authorized-lesson-watch.tsx`
- `apps/web/components/course-syllabus.tsx`
- `apps/web/app/(site)/courses/[slug]/page.tsx`
- `apps/web/app/globals.css`

---

## 10. Test commands and actual exit codes

| Command | Exit |
|---|---|
| `packages/database` migrate deploy + generate + build | **0** |
| `apps/api` `pnpm typecheck` | **0** |
| `apps/api` `pnpm test` (incl. progress integration) | **0** (58 files / 263 tests) |
| `apps/web` `pnpm typecheck` | **0** |
| `apps/web` `pnpm test` | **0** (11 files / 58 tests) |
| `apps/web` `pnpm lint` | **0** (pre-existing img warnings only) |

---

## 11. Real integration vs mocks

| Coverage | Kind |
|---|---|
| `playback-progress.integration.spec.ts` | **Real** Nest service + Prisma DB |
| `playback-progress.rules.spec.ts` | Unit constants |
| Phase 8.1/8.2 web BFF suites | Real handlers + Redis; Nest transport stubs (unchanged labeling) |
| Player progress hooks | Unit/contract only — **not** browser E2E |
| M-82-1 | Code fix + contract unit test — not Strict Mode browser E2E |

---

## 12. Remaining risks and limitations

1. No packed-HLS browser E2E for resume/save.
2. Progressive duration from `durationMinutes` is minute-granular (documented).
3. DX_VOD progress writes require `VideoAsset.durationSeconds`; assets without probe duration cannot save progress.
4. Keepalive revoke/progress on unload may fail silently (best-effort).
5. Course summary % only counts lessons with playable site media capability.
6. Progress is not viewing proof.

---

## 13. M-82-1 resolution status

**Fixed (minimal).** In `use-dx-vod-session.ts`, after successful create JSON parse, if the effect is cancelled / generation stale, the client **revokes** the returned `sessionId` (keepalive) instead of abandoning an ACTIVE Nest+Redis session.

Regression contract: `apps/web/lib/vod/m82-1-orphan-revoke.spec.ts`.  
Full Strict Mode browser proof remains out of scope; residual risk of race after parse but before revoke network send is Low and documented.

---

## 14. Production not touched

- No Production deployment, Nginx, DNS, CDN, MinIO, or DRM.
- Migration applied only to local Development database.
- No automatic lesson migration to DX_VOD.
- SpotPlayer behavior preserved.
- Phase 8.4 / analytics / gamification **not started**.

**Ready for one independent adversarial acceptance audit.**
