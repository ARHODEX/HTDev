# DX VOD Phase 8.5 — Remediation M-85-B-R1 / M-85-B-R2

**Mode:** Implementation / evidence-driven  
**Environment:** Development only  
**Authorization:** OWNER — narrow remediation of M-85-B-R1 and M-85-B-R2 only  
**Prior verdict:** CONDITIONAL PASS (`DX_VOD_PHASE8_5_FINAL_REACCEPTANCE_AUDIT.md`)  
**Date:** 2026-11-17

---

## 1. Root cause analysis

### M-85-B-R1 — Progress persistence unarmed while HLS can play

After M-85-B, `DxVodPlayer` gated the entire persist effect on `progressReady` (successful progress GET). HLS attach did **not** wait on that gate. While the GET was pending (or hung), pause / periodic / cleanup writers never armed, so playback could advance with no observation and no departing save.

### M-85-B-R2 — Failed GET treated as revision 0

On soft-fail (`null` / non-OK GET), the hook set `revisionRef = 0` and marked progress ready, equating transport failure with Nest’s successful empty DTO (`revision: 0`). A departing PUT with fabricated revision 0 against an existing server row `N` produced 409 with no recovery.

---

## 2. API conflict / revision contract (inspected)

| Surface | Behavior |
| --- | --- |
| Nest GET lesson progress | Always returns a DTO. Missing row → `emptyProgress` with **`revision: 0`**. |
| Nest PUT | Optimistic concurrency on `revision`. First create expects `0` (or omit). Mismatch → **409** `{ error: "revision_conflict", current: ProgressDto }`. |
| P2002 first-create race | Mapped to same 409 + `current` (M-83-1). |
| BFF GET/PUT | Same-origin; DX_VOD PUT attaches `sessionToken` from Redis; client never sends token. |
| Client GET failure | HTTP/network → **`ok: false`** — must **not** be treated as empty/`revision: 0`. |

Authoritative on conflict: **`current.revision`** and **`current.positionSeconds`** (plus course/lesson identity). A 409 is not automatic permission to overwrite.

---

## 3. Exact implementation changes

| File | Change |
| --- | --- |
| `apps/web/lib/vod/progress-client.ts` | `fetchLessonProgress` → discriminated `{ ok: true, progress } \| { ok: false, reason }` |
| `apps/web/lib/vod/progress-write-binding.ts` | `revisionKnown` gate on write freeze; `ProgressIdentityBinding` for arm-early |
| `apps/web/lib/vod/progress-continuity.ts` | **New** — load phases, `persistWithConflictRetry`, `finalizeDepartingProgress`, `loadProgressWithRetries` |
| `apps/web/lib/vod/use-playback-progress.ts` | Observe early; PUT only when known; unknown on GET fail; depart finalize; generation gates |
| `apps/web/components/dx-vod-player.tsx` | Arm persist effect on session ready (not GET); observe always; PUT when known; cleanup `finalize` |
| `apps/web/components/progressive-lesson-player.tsx` | Consume new fetch result shape |
| `apps/web/lib/vod/progress-continuity.spec.ts` | **New** — R1/R2/409 ordering tests |
| `apps/web/lib/vod/progress-write-binding.spec.ts` | Updated for `revisionKnown` |

No API schema/migrations. No Production / infra / Phase 8.6 work.

---

## 4. How persistence is armed before initial GET completion (R1)

1. Session ready → player persist effect runs immediately.  
2. Freezes **identity** (`courseId` / `lessonId` / `sessionId`) only.  
3. `observePosition` records latest `currentTime` on pause / interval / cleanup.  
4. PUT is skipped while `revisionKnown === false`.  
5. When GET succeeds → `loadPhase = known`; flush captured position with authoritative revision.  
6. Cleanup uses `finalize: true` with frozen identity (see §6).

**Arm early does not mean PUT revision 0 while GET is pending.**

---

## 5. Unknown revision representation (R2)

| Phase | Meaning |
| --- | --- |
| `pending` | Initial load in flight |
| `known` | Successful GET (empty ⇒ revision 0 is legitimate) |
| `unknown` | Failed/exhausted GET — revision **not** established |

- Failed GET → `revisionKnown = false`, `revisionRef = null`, `loadError = progress_unavailable`.  
- No fabricated revision-zero write.  
- Mid-session: bounded `loadProgressWithRetries` (default 2 retries), cancellation-aware / generation-scoped.

---

## 6. Final-save when GET pending or fails

`finalizeDepartingProgress`:

1. If depart-time `loadPhase === known` → use captured `knownRevision`.  
2. Else → **lesson-scoped refetch** for frozen `courseId`/`lessonId` (does not await shared live waiters — avoids A/B race on lesson switch).  
3. If refetch fails → `{ ok: false, unresolved: "load_failed" }` — position retained locally; **honest** failure; **no** blind PUT.  
4. If revision resolved → `persistWithConflictRetry` with frozen sessionId + keepalive.

---

## 7. 409 recovery semantics and retry bound

`persistWithConflictRetry` (default `PROGRESS_CONFLICT_MAX_RETRIES = 2`):

1. On 409, require `conflict.courseId/lessonId` match binding.  
2. If local position is **not** ahead of `conflict.positionSeconds` (+0.5s eps) → `conflict_preserved` (adopt server revision; do **not** overwrite).  
3. If local is ahead → retry once per bound with `conflict.revision`.  
4. Exhaustion → `conflict_exhausted`.  
5. Identity mismatch → `identity` (stop).

Retries stay on the frozen binding; never the next lesson’s live ids.

---

## 8. Newer server progress protection

- Position comparison before overwrite.  
- Conflict DTO revision adopted into local state only when same lesson; save status remains `ok: false` when preserved.  
- Stale PUT responses gated by `progressGenRef` — later generation wins apply; earlier completion cannot regress revision.

---

## 9. Lesson / session isolation

- Depart writes use immutable frozen identity.  
- Load generation abort prevents applying A’s GET to B.  
- Conflict identity check blocks mismatched `current`.  
- Finalize refetch is keyed by frozen A ids even after B is live.  
- Sticky completion / Nest revision checks unchanged (not weakened).

---

## 10. Behavioral test matrix and results

| # | Scenario | Coverage | Result |
| --- | --- | --- | --- |
| 1 | Identity arm while revision unknown | unit (binding + continuity) | PASS |
| 2 | GET known → save captured pos with rev | unit (mocked save) | PASS |
| 3 | Leave before GET → refetch + save | unit | PASS |
| 4 | Pending + refetch fail → no PUT | unit | PASS |
| 5 | A GET must not drive B known path | unit | PASS |
| 6 | Switch: frozen A identity on depart | unit | PASS |
| 7 | Latest live capture | unit | PASS |
| 8 | Empty GET ⇒ rev 0 known | unit | PASS |
| 9 | Failed GET ≠ freeze rev 0 | unit | PASS |
| 10 | Fail then retry → authoritative rev | unit | PASS |
| 11 | Fail + existing server → no blind rev0 PUT | unit | PASS |
| 12 | Retry exhaustion ≠ success | unit | PASS |
| 13 | 409 recoverable → retry | unit | PASS |
| 14 | 409 newer position → preserve | unit | PASS |
| 15 | Reverse-order writes / gen gate | unit (deferred) | PASS |
| 16 | Stale conflict wrong lesson | unit | PASS |
| 17 | Retry limit | unit | PASS |
| 18 | Cleanup vs periodic overlap | unit (deferred) | PASS |

**Test type:** mocked unit / pure helpers with deferred promises.  
**Not executed:** React Testing Library / browser lifecycle for `DxVodPlayer` effect arming (no RTL harness). Gap: Strict Mode double cleanup and real `<video>` timing are unverified in-browser; player wiring matches the helper contracts above.

M-83-3 / M-85-A binding + session-create specs re-run: PASS.

---

## 11. Commands and exit codes

| Command | Exit | Notes |
| --- | --- | --- |
| `cd apps/web && pnpm exec vitest run lib/vod/progress-continuity.spec.ts lib/vod/progress-write-binding.spec.ts lib/vod/playback-session-create.spec.ts` | **0** | 3 files / **38** tests |
| `cd apps/web && pnpm test` | **0** | 15 files / **107** tests (unit + BFF mocked integration) |
| `cd apps/web && pnpm typecheck` | **0** | not runtime proof |
| `cd apps/web && pnpm lint` | **0** | pre-existing img warnings only |
| `cd apps/api && pnpm exec vitest run src/vod/progress` | **0** | 3 files / **11** tests (incl. real DB integration) |
| `cd apps/api && pnpm exec vitest run src/spotplayer/*.spec.ts src/vod/playback-provider.spec.ts` | **0** | 4 files / **13** tests |

No skipped tests in the above runs. No flaky failures observed.

---

## 12. Remaining limitations

1. No React/browser lifecycle tests for effect arming / Strict Mode.  
2. Depart path that must refetch adds one GET on leave when revision was never known; if that GET also fails, save is honestly unresolved (position not silently claimed saved).  
3. Progressive player still does not arm observation before its own GET (out of DX_VOD R1 scope; only fetch shape updated).  
4. UI does not surface `loadError` / `unresolved` beyond console info (honest status available on `PersistResult`).

---

## 13. Scope confirmation

- **No** database migrations or schema changes.  
- **No** Production configuration, Nginx, DNS, MinIO, CDN, DRM, or storage work.  
- **No** session entitlement / token renewal / delivery architecture changes.  
- **No** Phase 8.6 work.  
- **No** independent re-acceptance audit by implementer.  
- Revision protocol and sticky completion **not** weakened.

**Stop.** Next acceptance decision belongs to OWNER and a separate hostile audit.
