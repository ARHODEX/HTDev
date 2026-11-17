# DX VOD — Phase 8.5 Final Hostile Acceptance Audit

**Date:** 2026-11-17  
**Mode:** READ-ONLY / INDEPENDENT / ADVERSARIAL  
**Scope:** Playback Continuity & Session Hygiene Hardening  
**Environment:** Development only  
**Implementation report under review:** `docs/security/DX_VOD_PHASE8_5_IMPLEMENTATION.md`  
**Git HEAD audited:** `d9d9419e5833fac6f23bb93e360f94d514ecbda4`  
**Note:** DX VOD sources are largely untracked (`?? apps/api/src/vod/`, `?? apps/web/lib/vod/`, etc.) relative to HEAD; audit is against **working-tree source as of this date**, not a committed Phase 8.5 revision.

---

## 1. Executive verdict

**CONDITIONAL PASS**

Mandatory Medium issues M-83-1 (P2002→409), M-83-3 (sessionId-null final save), and M-83-4 (pre-JSON cancel orphan) are **substantively addressed** in code with supporting unit/integration evidence. No Critical or High findings. No cross-user authorization regression observed.

Two **bounded Medium residuals** remain inside the Phase 8.5 surface and prevent an unqualified PASS:

1. **Post-helper adoption TOCTOU** in `useDxVodSession` (stale `ready`/`error`/`unplayable` can still be applied after `processPlaybackSessionCreateResponse` returns without a final `isStale()` gate).
2. **Frozen revision often captured as `0`** before async progress load completes, so a fast unmount/lesson-switch final write can 409 and drop the departing position even though session identifiers are correctly frozen.

Secondary L-84-1 / L-84-2 / L-84-4 / I-84-4 are resolved or non-blocking. No React/browser lifecycle harness proves M-83-3 end-to-end — helper/unit evidence only.

**Development-only.** Not Production acceptance. Not Phase 8.6 authorization.

---

## 2. Scope and exclusions

**In scope:** M-83-1 / M-83-3 / M-83-4; L-84-1 / L-84-2 / L-84-4 / I-84-4; regression of progress/session/BFF/HLS/delivery/SITE_PROGRESSIVE/SpotPlayer tests.

**Excluded:** Production infra; migrations; Phase 8.6; fixing findings; reopening 8.1–8.4 without concrete 8.5 regression.

**Sole file written by this audit:** `docs/security/DX_VOD_PHASE8_5_FINAL_HOSTILE_AUDIT.md`.

---

## 3. Files / diffs inspected

| Area | Paths |
|---|---|
| Progress | `playback-progress.service.ts`, `playback-progress.m83-1.spec.ts`, `playback-progress.integration.spec.ts` |
| Session create | `playback-session-create.ts` (+spec), `use-dx-vod-session.ts` |
| Progress UI | `use-playback-progress.ts`, `progress-write-binding.ts` (+spec), `dx-vod-player.tsx` |
| HLS | `hls-quality.ts` (+spec), `attach-hls-player.ts`, `player-support.spec.ts` |
| Delivery | `vod-delivery.m3-e2e.spec.ts` (I-84-4 assertion) |
| Schema | `LessonPlaybackProgress` `@@unique([userId, lessonId])` in `schema.prisma` |
| hls.js 1.7.4 | `ErrorData.response?: LoaderResponse`, `networkDetails?: NullableNetworkDetails` (`Response \| XMLHttpRequest`) |

No Phase 8.5 Prisma migration directory observed among DX VOD migrations (`…_dx_vod_phase83_lesson_playback_progress` is prior). SpotPlayer / progressive player contain no Phase 8.5 binding/create helpers.

---

## 4. Findings by severity

### Medium

#### M-85-A — Stale create outcome can still be adopted after helper returns (M-83-4 residual)
- **Where:** `use-dx-vod-session.ts` `createAndStart` ~174–192 — after `processPlaybackSessionCreateResponse` returns `ready` / `error` / `unplayable`, hook applies `setState` **without** re-checking `isStale()`.
- **Scenario:** Create HTTP ok → helper final `isStale()` false → returns `ready` → effect cleanup sets `cancelled=true` / generation advances → prior `createAndStart` resumes and `setState({ status: "ready", session })` / schedules renew. Cleanup may not revoke that sessionId (sessionRef still null).
- **Impact:** Wrong-generation session can enter React state; orphan ACTIVE possible; can overwrite newer lesson’s loading/ready UI. Same-user hygiene — not cross-user media bypass.
- **Origin:** Phase 8.5 remodeled create path (incomplete generation fence at adoption).
- **Remediation (do not implement here):** After helper returns, if `isStale()` then `fireRevokePlaybackSession(session.sessionId)` and return; never `setState` when stale. Mirror for error/unplayable.
- **Blocks Dev acceptance?** No as Critical/High; **does block unqualified PASS**.

#### M-85-B — Departing save may freeze revision `0` before progress load (M-83-3 residual)
- **Where:** `dx-vod-player.tsx` ~163–167 `snapshotBinding()` at effect setup; `use-playback-progress.ts` load is async (~41–68); save effect does not depend on loaded revision.
- **Scenario:** Session becomes ready → save effect freezes `revision: 0` while GET progress still in flight → user switches lesson before any successful write updates `localRevision` → cleanup PUT with revision `0` against existing revision `N` → Nest `409` → final position not persisted.
- **Impact:** Same-user lost resume accuracy on fast navigation; Nest still rejects cross-lesson/session mismatches.
- **Origin:** Phase 8.5 freeze design; core `sessionId=null` early-return is fixed.
- **Remediation:** Re-snapshot revision when progress loads (or delay freeze until revision known); include loaded revision in effect deps; on 409 during departing save, optionally one retry with conflict revision (careful not to overwrite).
- **Blocks unqualified PASS?** Yes (bounded Medium residual). Does **not** reopen as unfixed “sessionId null” bug.

### Low

#### L-85-1 — `LEVEL_SWITCHED` clears `lastFailure` without proving recovery from that failure
- **Where:** `attach-hls-player.ts` ~233–236; also `playing` ~123–126.
- **Impact:** Diagnostic chrome only; auth fatal path still stops without retry. ABR level switch can clear a sticky non-fatal failure that remains relevant.
- **Origin:** Phase 8.5 L-84-1.
- **Remediation:** Clear only after successful `startLoad`/`recoverMediaError` episode or on `playing` following buffering from that failure.

### Informational

#### I-85-1 — Integration parallel create may not exercise P2002
- Integration test documents both-fulfill serialization; uniqueness asserted. **P2002→409 path proven by mocked unit** (`playback-progress.m83-1.spec.ts`), not necessarily by live DB race.
- **Origin:** Test limitation (honest in implementation report).

#### I-85-2 — No React/browser lifecycle proof for M-83-3
- `progress-write-binding.spec.ts` proves identifier freeze contracts and mocked save payload shape — **not** effect cleanup ordering / Strict Mode / real unmount.
- **Limitation:** Explicit; do not claim browser E2E.

#### I-85-3 — P2002 catch does not filter `meta.target`
- Acceptable: `LessonPlaybackProgress.create` only unique is `@@unique([userId, lessonId])`. Unrelated P2002 on this create is not expected.

---

## 5. Detailed verdict — mandatory findings

### M-83-1 — Concurrent first progress creation — **RESOLVED (with test caveat)**

| Check | Result |
|---|---|
| Only P2002 → 409 | Yes — `code === "P2002"` then rethrow else (`playback-progress.service.ts` ~280–300) |
| Re-read winner | Yes — `findUnique` userId_lessonId |
| Conflict DTO = winner | Unit asserts position/revision of winner; empty DTO only if row missing (no success path) |
| No silent overwrite | Conflict throw; no retry create |
| Sticky completion / updateMany | Untouched |
| Real DB | Parallel integration asserts **one row**; may not hit P2002 (I-85-1) |
| Deterministic P2002 | Unit mock — pass |

**Verdict:** Fixed for Development. Integration proves uniqueness; unit proves classification.

### M-83-3 — Departing lesson final save — **MOSTLY RESOLVED; residual M-85-B**

| Check | Result |
|---|---|
| Freeze while ready | Yes — effect runs only when `ready` + `sessionId` |
| course/lesson/session frozen | Yes — `frozenBase` closure |
| Cleanup ignores live null sessionId | Yes — always passes `binding` |
| Local revision vs next lesson | Local `localRevision` object — good vs live hook revision **after** first successful/409 write |
| A session + B ids | Frozen A used; Nest still validates |
| Invoked on cleanup | Yes — `write(..., keepalive: true)` |
| React lifecycle tests | **Not proven** (I-85-2) |
| Revision at freeze | **Often 0** until load/write (M-85-B) |

**Verdict:** Original sessionId-null defect closed. Residual Medium revision race remains.

### M-83-4 — Create cancel before JSON — **CORE FIXED; residual M-85-A**

| Check | Result |
|---|---|
| Parse before cancel honour | Yes — helper always `await res.json()` on ok |
| Malformed JSON | Catch → error/stale; no invented id |
| Stale → targeted revoke | Yes — `safeRevoke(sessionId)` |
| Exact id only | Yes |
| Adopt only if not stale **inside helper** | Yes — final check before `ready` |
| Hook adoption fence | **Missing** (M-85-A) |
| Unplayable revoke | Yes |
| Non-ok no revoke | Yes |
| Revoke throw contained | Yes — `safeRevoke` + `fireRevoke` `.catch` |
| Behavioral tests | Helper-level yes; **hook TOCTOU not tested** |

**Verdict:** Pre-JSON orphan path closed. Post-return adoption TOCTOU is a remaining Medium hygiene gap.

---

## 6. Detailed verdict — secondary items

### L-84-1 — **CONDITIONAL (Low residual L-85-1)**
Clears on `playing` and `LEVEL_SWITCHED`. Improves sticky diag; clearing on any level switch is slightly broad. Retry budgets / auth fatal handling unchanged.

### L-84-2 — **RESOLVED**
Duplicate labels get bitrate (else width, else `#index`). Indexes unchanged; no fabricated ladder rungs. Spec covers two 720p variants.

### L-84-4 — **RESOLVED for auth classification**
`extractHlsHttpStatus` uses `response.code` then `networkDetails.status` — matches hls.js 1.7.4 `LoaderResponse` / `XMLHttpRequest|Response`. Auth only on 401/403. Missing status ≠ auth. Non-auth detail classification still uses substrings (pre-8.5 design; not auth inference). Native HLS does not use this path.

### I-84-4 — **RESOLVED**
Asserts Buffer, length 16, `equals(aesKey)`. Unrelated 16-byte buffer fails equality. No UTF-8 regex. Full API suite green (includes this test).

---

## 7. Regression tests executed

| Command | Exit | Counts | Kind |
|---|---|---|---|
| `apps/web` `pnpm test` | **0** | 14 files / **82** tests | Unit + BFF integration (mocked Nest where applicable) |
| `apps/api` `pnpm vitest run src/vod/progress src/vod/session/playback-session.integration.spec.ts src/vod/delivery/playlist-rewrite.spec.ts src/spotplayer` | **0** | 9 files / **39** tests | Progress unit+DB, session DB, SpotPlayer unit |
| `apps/api` `pnpm test` | **0** | 59 files / **266** tests | Full API incl. delivery integration + M3 HTTP E2E |

**Inspected, not separately re-run as browser E2E:** none available.  
**Not claimed:** Chrome/Safari React lifecycle E2E for lesson switch / Strict Mode create cancel.

SITE_PROGRESSIVE: exercised via progress integration (progressive upsert + M-83-1 race lesson).  
SpotPlayer: focused + full suite green; no Phase 8.5 source touch.

---

## 8. Scope / regression boundaries (independent)

| Claim | Evidence |
|---|---|
| No Phase 8.5 schema migration | No new `phase85` migration; progress unique constraint unchanged |
| Production / Nginx / MinIO / CDN / DRM untouched by this audit | Audit read-only; no deploy actions |
| Phase 8.6 not started | No 8.6 docs/code authored in this audit |
| SpotPlayer unaffected | No 8.5 refs under `apps/api/src/spotplayer`; tests green |
| 8.1–8.4 invariants | Session/renew/delivery/HLS suites green; no intentional redesign found in 8.5 files |

---

## 9. Remaining limitations / accepted residuals

1. M-85-A adoption TOCTOU (Medium) — owner should require fix before claiming M-83-4 fully closed.  
2. M-85-B revision freeze timing (Medium) — owner should require fix or accept rare lost final save on fast switch.  
3. No browser/React harness for cleanup/create races.  
4. Integration P2002 may not fire (I-85-1) — mitigated by unit.  
5. L-85-1 diagnostic clear breadth (Low).  
6. Prior L-84-3 lifecycle retry counters remain accepted limitation (out of secondary “must fix” set).

---

## 10. Development-only conclusion

**CONDITIONAL PASS for Development.**

Phase 8.5 delivers real continuity hardening and green regression evidence. It is **not** an unqualified PASS while M-85-A and M-85-B remain. OWNER should decide whether to:

- Accept residuals and proceed, or  
- Authorize a narrow remediation pass (not Phase 8.6 product work) before further phases.

This audit does **not** authorize Production, migrations, or Phase 8.6.

---

## 11. Integrity confirmation

- **No source, tests, migrations, or prior docs modified** except creation of this audit file.  
- **No Production work performed.**  
- **No Phase 8.6 started.**  
- **No findings fixed.**  
- **Single audit pass; stop.**

---

## 12. OWNER decision inputs

| Item | Status |
|---|---|
| M-83-1 | Resolved (unit + uniqueness integration) |
| M-83-3 | Core resolved; residual M-85-B |
| M-83-4 | Core resolved; residual M-85-A |
| L-84-1 / 2 / 4 / I-84-4 | Acceptable / resolved |
| Regression suites | Green (web 82, api 266) |
|
**Recommended OWNER options:** (1) Accept CONDITIONAL PASS with tracked M-85-A/B; (2) Authorize fix-only follow-up then re-audit those two items. |
