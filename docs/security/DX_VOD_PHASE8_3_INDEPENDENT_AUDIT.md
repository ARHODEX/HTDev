# DX VOD — Phase 8.3 Independent Hostile Acceptance Audit

**Date:** 2026-11-17  
**Mode:** READ-ONLY / ADVERSARIAL / INDEPENDENT  
**Environment:** Development only  
**Implementation report reviewed (not trusted alone):** `docs/security/DX_VOD_PHASE8_3_IMPLEMENTATION.md`  
**Prior phases:** 8.1 Accepted; 8.2 Conditional Pass  

---

## 1. Executive verdict

### **CONDITIONAL PASS**

No Critical findings. No High findings that enable cross-user authorization bypass, entitlement escalation, session-token theft, forged completion as security authority, or media-delivery regression.

Material residuals are **Medium** same-user lifecycle/integrity issues (incomplete M-82-1 window; lost final progress save on lesson switch; concurrent first-create unique races → unhandled DB error). These do not compromise Development security boundaries for other principals.

**Development acceptance:** Accept under CONDITIONAL PASS with residuals documented below.  
**Phase 8.4 not started.** This audit modified **only** this report file.

---

## 2. Scope and exclusions

**In scope:** Phase 8.3 progress schema/migration, Nest/BFF progress APIs, DX_VOD and progressive player progress hooks, course summary UI, M-82-1 remediation claim, concurrency/completion, regression smoke via existing suites.

**Excluded:** Production infrastructure; full re-audit of Phase 7/8.1/8.2 except concrete 8.3 regressions; browser E2E (none executed); remediations.

---

## 3. Files and functions inspected

| Area | Path |
|---|---|
| Schema / migration | `packages/database/prisma/schema.prisma` (`LessonPlaybackProgress`), `.../20261117010000_dx_vod_phase83_lesson_playback_progress/migration.sql` |
| Nest service | `apps/api/src/vod/progress/playback-progress.service.ts` |
| Nest controller | `apps/api/src/vod/progress/playback-progress.controller.ts` |
| Module wiring | `apps/api/src/vod/vod.module.ts` |
| BFF | `apps/web/app/api/vod/progress/lessons/[lessonId]/route.ts`, `.../courses/[courseId]/summary/route.ts` |
| Client | `progress-client.ts`, `use-playback-progress.ts`, `use-dx-vod-session.ts`, `dx-vod-player.tsx`, `progressive-lesson-player.tsx`, `authorized-lesson-watch.tsx`, `course-syllabus.tsx` |
| Tests | `playback-progress.integration.spec.ts`, `playback-progress.rules.spec.ts`, `m82-1-orphan-revoke.spec.ts`, Phase 8.1/8.2 web suites |

---

## 4. Tests executed and exit codes

| Command | Result |
|---|---|
| `apps/api` `pnpm test` (incl. `src/vod/progress`, session integration) | **exit 0** — 58 files / 263 tests |
| `apps/web` `pnpm test` | **exit 0** — 11 files / 58 tests |

**Coverage quality:** Progress DB integration is **real Nest service + Prisma**. M-82-1 web test is a **contract/unit assertion only** — does not execute React effects or network revoke. No browser E2E.

---

## 5. Authorization findings

### Closed (verified in source)

| Check | Evidence |
|---|---|
| Identity server-side | Controller uses `req.user!.id` / role; never body `userId` |
| Lesson↔course | `assertCanAccessLesson`: `lesson.courseId !== course.id` → NotFound (`playback-progress.service.ts` ~440–441) |
| Entitlement | FREE enrollment / PAID order / enrollment / OWNER / assigned instructor |
| Student publication | Course + lesson PUBLISHED for STUDENT |
| SpotPlayer non-preview | Forbidden (~453–459) |
| Unknown provider write | Forbidden (~219–220) |
| DX_VOD session binding | `requireValidSession` + course/lesson/asset match (~190–210) |
| Revoked/expired session | Via `loadAndVerifyToken` in session service |
| BFF token attach | Redis `getCredential`; rejects client `sessionToken` / `completed` (BFF PUT ~71–72, 91–108) |
| CSRF on writes | `requireSameOrigin` on BFF PUT |
| Client duration ignored | `void input.clientDurationSeconds` (~179) |
| Client completion rejected | Controller BadRequest if `completed` present (~100–104) |
| Sticky completion | `completed = existing \|\| newlyCompleted` (~250–253); no API clears it |
| Cross-course lesson ID | Denied at access check |
| Progress ≠ entitlement | No media/session grant from progress rows |

### Direct Nest access

Nest routes share the same AuthGuard + service checks. Possessing a valid app session **and** playback session token can write progress — that is the authorized path, not a BFF bypass of authorization rules. BFF adds CSRF + Redis token injection for browsers.

### Informational

- SpotPlayer **previews** appear in course-summary denominator but cannot receive site progress writes (provider branch fails closed). Percentages may under-count completable site lessons when previews are included — UX accuracy only.

**No Critical/High authorization findings.**

---

## 6. Concurrency and completion findings

### Closed

- Updates use `updateMany` conditioned on `revision` (~281–303); loser → 409 with `current` DTO.
- Two tabs with same revision: one wins, one conflicts (updateMany count).
- Sticky completion survives replay (integration test asserts).
- 90% threshold uses server duration; ±2s tolerance does **not** reduce the 90% bar (only allows seeking slightly past end).
- Integration suite covers create/complete/sticky, stale revision, cross-user deny, revoked session, oversize position, progressive path, summary.

### M-83-1 — Concurrent first-create unique race unhandled

| | |
|---|---|
| **Severity** | **Medium** |
| **Where** | `upsertLessonProgress` create path ~270–278 |
| **Scenario** | Two tabs both see no row, both `create` → unique `(userId, lessonId)` violation |
| **Impact** | Likely 500 / Prisma error instead of 409 with current DTO; same-user only |
| **Exploitable?** | Self-DoS / ugly error; not cross-user |
| **Remediation** | Catch `P2002`, re-read row, return 409 `revision_conflict` |
| **Blocks Dev acceptance?** | No |

### M-83-2 — Omitting `revision` on update is treated as “current revision”

| | |
|---|---|
| **Severity** | Low / Informational |
| **Where** | ~239–240 `expected = input.revision === undefined ? existing.revision : …` |
| **Impact** | Mitigated by `updateMany` revision predicate; not unrestricted LWW |
| **Blocks?** | No |

---

## 7. Resume / player lifecycle findings

### Closed

- DX duration from `VideoAsset.durationSeconds` for session-bound asset.
- Progressive duration from `durationMinutes * 60` when set; missing → BadRequest.
- Resume once via `resumeAppliedRef`; completed / near-end → `resumeFromStart`.
- Renew does not change `sessionId` → attach effect does not tear down HLS.
- Stale progress GET ignored via `generationRef` in `use-playback-progress.ts`.
- Progress failures soft-log; playback continues.
- Cross-lesson write with stale session rejected by Nest session↔lesson match (verified by reasoning on bind checks).

### M-83-3 — Lesson switch can drop final progress save

| | |
|---|---|
| **Severity** | **Medium** |
| **Where** | `dx-vod-player.tsx` periodic-save effect cleanup ~162–168; `usePlaybackProgress.persist` requires `sessionId` |
| **Scenario** | Switch lesson → session effect moves to `loading` (`sessionId=null`) → save cleanup no-ops |
| **Impact** | Same-user lost last position (up to ~15s + pause gap); Nest prevents writing old time onto new lesson when session still old |
| **Exploitable?** | Correctness only |
| **Remediation** | Capture `{courseId, lessonId, sessionId, position}` in effect closure at ready time; cleanup must save against **that** binding |
| **Blocks?** | No |

### L-83-1 — Resume may overwrite early user seek before/at metadata

| | |
|---|---|
| **Severity** | Low |
| **Where** | `dx-vod-player.tsx` resume effect ~111–140 |
| **Impact** | UX; not security |
| **Blocks?** | No |

---

## 8. M-82-1 independent verification

### Claim vs code

Implementation report: “Fixed (minimal)” — revoke after create JSON if cancelled.

**Partial verification:**

1. **Fixed path:** After `res.json()`, cancel/stale generation → revoke returned `sessionId` (`use-dx-vod-session.ts` ~182–198). Targets exact id; does not revoke unrelated sessions.
2. **Residual gap:** Early return **before** JSON parse still orphans:

```174:174:apps/web/lib/vod/use-dx-vod-session.ts
        if (cancelled || generation !== generationRef.current) return;
```

If create HTTP succeeded and the effect is cancelled here, Nest+Redis already hold an ACTIVE credential and the client never learns `sessionId` to revoke.

3. **Test quality:** `m82-1-orphan-revoke.spec.ts` only asserts a boolean contract on a fake object — **not** React lifecycle, fetch ordering, or revoke issuance. Does not prove the residual gap is closed.

| | |
|---|---|
| **Finding** | **M-83-4** Incomplete M-82-1 remediation |
| **Severity** | **Medium** (same class as original M-82-1) |
| **Impact** | Same-user concurrent-slot / orphan ACTIVE sessions under Strict Mode / fast unmount |
| **Blocks?** | No — not cross-user media access |
| **Remediation** | Always `await res.json()` (or equivalent) on ok/create responses before cancel checks; revoke if cancelled |

Revoke transport failure remains best-effort (`.catch`); report’s caveat is accurate.

---

## 9. Regression findings

Executed suites covering Phase 8.1 session integration, Phase 8.2 delivery E2E/integration, and web BFF media/session tests: **all green (exit 0)**.

No evidence Phase 8.3 weakens delivery authz, playlist/key paths, renew continuity, progressive `src` authz, SpotPlayer gating, or catalog sanitization.

---

## 10. Remaining risks

1. M-83-1 concurrent first create → unique violation handling.  
2. M-83-3 lost final save on lesson switch.  
3. M-83-4 residual M-82-1 pre-parse cancel window.  
4. No browser E2E for resume/save.  
5. Progressive duration minute granularity.  
6. Progress is not viewing/payment proof (by design).  
7. Keepalive revoke/progress best-effort on unload.

---

## 11. Explicit Development acceptance decision

**ACCEPT Phase 8.3 for Development under CONDITIONAL PASS.**

OWNER should treat M-83-1 / M-83-3 / M-83-4 as known residuals for a later hardening pass; they are not Development security blockers under the stated verdict rules.

Do not treat progress data as entitlement evidence.

---

## 12. Audit process confirmations

- **No source, test, migration, or historical audit files were modified** by this audit (only this report was created).
- **Production was not touched** or inspected for deployment.
- **Phase 8.4 was not started.**
- Verdict is evidence-based from source inspection + executed test exits, not from the implementation report alone.
