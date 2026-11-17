# Pre–Phase 2 hardening report (Instructor / FREE / finance)

**Date:** 2026-11-16  
**Constraint:** No production migration/deploy/DNS. Phase 2 VOD **not started**.

Approved Phase 2 choices remain: storage A, HLS AES-128 A, nginx A, gradual cutover A, worker concurrency 1 A — with documented non‑negotiables in the prior approval message.

---

## 1. Instructor gate

| Change | Evidence |
|--------|----------|
| Web `requireInstructor` verifies ACTIVE via `GET /instructor/me/overview` (InstructorGuard) | `apps/web/components/admin/require-instructor.tsx`, `apps/web/lib/instructor-access.ts` |
| Middleware: `/instructor` requires session; non-INSTRUCTOR → 404 rewrite | `apps/web/middleware.ts` |
| API InstructorGuard unchanged (role + ACTIVE → 404) | `apps/api/src/instructor/instructor.guard.ts` |

**Residual:** Middleware checks role only; ACTIVE enforced in layout/API. Suspended instructor with role INSTRUCTOR still redirected away from shell by layout `notFound()`.

---

## 2. FREE ZIP + uncontrolled files

| Change | Evidence |
|--------|----------|
| ZIP only resolves `/media/{covers\|lessons}/{uuid}.ext` under `MEDIA_UPLOAD_DIR` | `apps/web/lib/media-path.ts`, download route |
| Remote URLs and arbitrary `public/` paths removed from ZIP | `apps/web/app/api/courses/[slug]/download/route.ts` |
| Requires auth + free enrollment (`grantFree` / entitlement check) | same + `GET /spotplayer/access/free-entitlement` |
| Shared allowlist policy tested in API | `apps/api/src/catalog/media-path-policy.spec.ts` |

**Residual:** Progressive `/media/*` HTTP route remains **public** until Phase 2 cutover (approved choice 4=A). ZIP no longer is an uncontrolled filesystem bypass.

---

## 3. Free-grant vs FREE playback

| Change | Evidence |
|--------|----------|
| Always enroll on free grant | `grantFreeAccess` |
| SpotPlayer enqueue **only** if enabled mapping + course id | `free-access-policy.ts` + service |
| Unit tests for enqueue policy | `free-access-policy.spec.ts` |

**Residual (addressed in Phase 2):** Catalog no longer exposes `videoAsset` URLs; see `DX_VOD_PHASE2_REPORT.md`. Enrollment remains the entitlement axis for ZIP / future DX_VOD.

---

## 4. Pending → Available

| Decision | Implementation |
|----------|----------------|
| Only `settlementDays === 0` supported | `settlement-policy.ts`; `creditFromPaidOrder` throws if `settlementDays > 0` |
| No silent pending accumulation without settle job | Fail closed |

**Residual:** Full settle job + per-earning `availableAt` deferred (needs additive schema later). Keep `PlatformFinanceSetting.settlementDays=0`.

---

## 5. Bank accounts + review/ticket enums

| Change | Evidence |
|--------|----------|
| Instructor bank account list/create (AES-GCM, last4 only in responses) | `POST/GET /instructor/me/bank-accounts` |
| OWNER claim: SUBMITTED → UNDER_REVIEW | `POST /admin/instructor-sessions/:id/claim` |
| Approve still → PUBLISHED (APPROVED unused as terminal — publish is the product state) | content service |
| `TicketAuthorRole.INSTRUCTOR` used for assigned-course replies | `tickets.service.ts` `replyAsInstructor` |

**Residual:** No instructor ticket list UI; full Studio banking UI minimal (API ready). `APPROVED` enum still unused as a stored status (by design: publish = PUBLISHED).

---

## Tests run

```text
pnpm --filter @zharfa/api exec vitest run \
  src/spotplayer/free-access-policy.spec.ts \
  src/instructor/settlement-policy.spec.ts \
  src/catalog/media-path-policy.spec.ts \
  src/instructor/commission-math.spec.ts
```

**Result:** 4 files, **9 tests passed**.  
**API typecheck:** passed.  
**Web typecheck:** pre-existing failure only in `markdown-editor.tsx` (unrelated); no new errors from these changes.

---

## Files touched (pre-work)

- `apps/web/middleware.ts`
- `apps/web/components/admin/require-instructor.tsx`
- `apps/web/lib/instructor-access.ts`
- `apps/web/lib/media-path.ts`
- `apps/web/app/api/courses/[slug]/download/route.ts`
- `apps/web/app/api/instructor/me/bank-accounts/route.ts`
- `apps/web/app/api/admin/instructor-sessions/[id]/claim/route.ts`
- `apps/api/src/spotplayer/free-access-policy.ts` (+ spec)
- `apps/api/src/spotplayer/spotplayer.service.ts`
- `apps/api/src/spotplayer/spotplayer.controller.ts`
- `apps/api/src/instructor/settlement-policy.ts` (+ spec)
- `apps/api/src/instructor/instructor-finance.service.ts`
- `apps/api/src/instructor/instructor-studio.service.ts` / `.controller.ts`
- `apps/api/src/instructor/instructor-content.service.ts` / `.controller.ts`
- `apps/api/src/tickets/tickets.service.ts` / `.controller.ts`
- `apps/api/src/catalog/media-path-policy.ts` (+ spec)
- `docs/security/PRE_VOD_HARDENING_REPORT.md`

---

## Remaining risks before Phase 2

1. Public progressive `/media/lessons` still downloadable by URL (known; gradual cutover).  
2. ~~FREE catalog JSON still leaks `videoAsset` paths.~~ → fixed in Phase 2 (`DX_VOD_PHASE2_REPORT.md`).  
3. Instructor lesson upload UI still missing (Phase 8).  
4. Settlement days > 0 blocked until schema+job.  
5. No production migrate; local DB must already have instructor migration applied.

**Ready for Phase 2 only after OWNER acknowledges this report.**
