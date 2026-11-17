# DX VOD Phase 8.5 — Final Hostile Acceptance Audit: M-85-R3 / R4 / R5

**Date:** 2026-11-17  
**Mode:** ADVERSARIAL / BREAK-FIRST / INDEPENDENT / READ-ONLY  
**Target:** Narrow remediation M-85-R3 / M-85-R4 / M-85-R5  
**Implementation report (not trusted as evidence):** `docs/security/DX_VOD_PHASE8_5_REMEDIATION_M85R3_R4_R5.md`  
**Prior audit:** `docs/security/DX_VOD_PHASE8_5_FINAL_M85BR1_R2_HOSTILE_AUDIT.md`  
**Authorization:** OWNER — one final independent hostile acceptance audit

---

## 1. Executive verdict

### CONDITIONAL PASS

**M-85-R3 and M-85-R5 core guarantees hold in inspected source**, with adversarial in-memory confirmation that the hook’s apply path mirrors the generation gate (stale success/failure cannot regress local revision, position, or status; “saved” only after current-generation `ok`).

**M-85-R4 GET timeout guarantee holds** for `fetchLessonProgress`: the public promise settles in a finite bound even when `fetch` ignores abort; late success cannot establish state after timeout; depart **refetch** is the same timed GET.

**PASS refused** because:

1. **Finalize / PUT wait remains unbounded** (`saveLessonProgress` has no timeout/AbortController). A hung PUT leaves `persistStatus === "saving"` indefinitely — violates this audit’s PASS bar (“no unbounded … finalize wait”) and weakens R5 honesty under hang.  
2. **No React/browser lifecycle proof** for Strict Mode, unload keepalive, or real UI announcement behavior.

**FAIL refused:** no Critical/High; no confirmed stale overwrite of newer accepted **local** state after R3; no false “پیشرفت ذخیره شد”; GET path is not unbounded.

| ID | Severity | Summary |
| --- | --- | --- |
| M-85-R6 | Medium | PUT / finalize save path unbounded; status can stick on `saving` |
| L-85-R7 | Low | `conflict_preserved` updates `revisionRef` + `progress` without `lastSavedPositionRef` |
| L-85-R8 | Low | Ambiguous network failure always shown as “not saved” (may under-report a committed PUT) |
| I-85-R9 | Info | Timed-out underlying fetch may continue if abort ignored (caller already settled) |
| I-85-R10 | Info | Entire VOD stack untracked vs Git HEAD |
| I-85-R11 | Info | No browser/RTL lifecycle coverage |

---

## 2. Git HEAD and working-tree state

| Item | Value |
| --- | --- |
| HEAD | `d9d9419e5833fac6f23bb93e360f94d514ecbda4` |
| Subject | `feat(web): elevate learning path visual design` |
| Target audit file pre-existence | **Absent** (created by this audit) |
| Implementation report | Present, **untracked**: `?? docs/security/DX_VOD_PHASE8_5_REMEDIATION_M85R3_R4_R5.md` |
| Audited VOD code | **Untracked working tree** (`?? apps/web/lib/vod/`, `?? apps/web/components/dx-vod-player.tsx`) — **not** in HEAD |
| Exact revision audited | Working-tree files as read on 2026-11-17 (not a git object) |

HEAD does **not** represent the audited implementation.

---

## 3. Files and exact source lines inspected

| File | Lines / focus |
| --- | --- |
| `progress-write-generation.ts` | full — gate + status maps |
| `progress-client.ts` | 28–127 GET timeout/`finish`; 129–177 PUT no timeout |
| `progress-continuity.ts` | conflict retry; finalize; `loadProgressWithRetries` (211–252) |
| `use-playback-progress.ts` | load effect 84–161; `applyWriteLocalState` 189–243; finalize 257–316; ordinary write 318–395 |
| `progress-write-binding.ts` | freeze / identity |
| `dx-vod-player.tsx` | persist wiring ~67–79, 163–221; UI status 286–321 |
| Specs | `progress-write-generation`, `progress-client`, `progress-continuity`, `progress-write-binding`, session-create |
| Nest progress service | prior contract (409 `current`) — not re-opened |

---

## 4. R3 generation and response-ordering analysis

### Mechanism (source)

1. Finalize: `writeGen = ++progressGenRef` **before** `await finalizeDepartingProgress` (`use-playback-progress.ts` ~264–282).  
2. Ordinary writes: same increment ~352 before `persistWithConflictRetry`.  
3. Apply only via `applyWriteLocalState` → `shouldApplyWriteOutcome` first (~200–207).  
4. Cross-lesson: sameLesson false → no ref/status mutation (~213–216).  
5. Success applies **revision + lastSaved + progress + status** together (~218–227).

### Response-ordering matrix (hook-mirrored experiment)

| Case | Outcome |
| --- | --- |
| R3-A older periodic success after finalize success | **Blocked** — local stays rev/pos/status from finalize |
| R3-B older 409 after finalize success | **Blocked** |
| R3-C older failure after finalize success | **Blocked** (same gate) |
| R3-D newer finalize fail, older periodic success | Stale success **blocked**; status remains `error` |
| R3-E two finalizes reverse order | Later gen wins |
| R3-G finalize A after B active | Cross-lesson; B status/refs untouched |
| R3-I stale failure after saved | **Blocked**; stays `saved` |

### Specific answers

| # | Answer |
| --- | --- |
| 1 | Yes — gen incremented before async finalize work |
| 2 | No — gate is first statement in `applyWriteLocalState` (observePosition may update capture only) |
| 3 | Success/failure/409 outcomes go through apply; thrown save now returns `{ok:false,status:0}` (caught). Cleanup finalize included |
| 4 | Apply keyed by binding lesson/course vs live `input.*`; gen is process-wide for the hook instance |
| 5 | Depart write still runs; only **local apply** suppressed when superseded or cross-lesson — network may still complete (keepalive) |
| 6 | Failed newer write does not roll back Nest; local shows error; older success cannot paint saved |
| 7 | Two finalizes: higher gen wins; lower cannot regress |
| 8 | Ambiguous commit → client `error`, never `saved`; Nest concurrency still applies on retry |
| 9 | Stale result cannot change status (gate) |
| 10 | On `ok`, rev+position applied atomically; on `conflict_preserved`, rev/progress without lastSaved (L-85-R7) |

**Helper-only caveat:** Specs prove helpers + ordering experiments. Hook call sites were **source-traced** to use the same gate; React execution was **not** instrumented.

**R3 verdict:** Prior defect (finalize bypass) is **fixed** in working-tree source.

---

## 5. R4 timeout / abort / retry analysis

### GET settlement (`progress-client.ts` ~70–126)

- `finish()` single-settles the public Promise.  
- Timeout path: abort controller + `finish({ reason: "timeout" })` even if fetch never rejects.  
- Experiment R4-A (hung fetch, 50ms timeout): **settled as timeout**.  
- R4-E (late resolve after timeout): caller already timed out; `finish` ignores late success.

### Retry structure (`loadProgressWithRetries`)

- Sequential; `maxRetries = 2` ⇒ **3 attempts**.  
- Abort/generation checked before/after each attempt.  
- Timeout reason propagates; never becomes empty DTO / rev 0.

### Depart refetch

- `timedFetchLessonProgress` → same 8s GET bound.  
- Single fetch in `resolveRevisionForDepart` (not the 3-attempt load loop).  
- Fail ⇒ `load_failed`, no PUT.

### Scenario table

| ID | Result |
| --- | --- |
| R4-A ignore abort | Caller settles (confirmed) |
| R4-B/C reject/resolve before timeout | Normal finish; timer cleared |
| R4-D/E race / late | First `finish` wins |
| R4-G/H timeout then retry | Handled by load retries |
| R4-I all hang | Each attempt times out; total bounded (see §6) |
| R4-J/K lesson switch / cleanup | generation/cancelled abort |
| R4-L depart refetch hang | 8s then `load_failed` |
| R4-N old vs new binding | Load gen drops old apply |
| R4-Q already aborted signal | Immediate `{ reason: "aborted" }` |
| R4-R late empty DTO after timeout | Cannot settle caller again |

### Gaps

- **PUT path unbounded** (M-85-R6).  
- Timed-out fetch may still run (I-85-R9).  
- Malformed JSON after HTTP 200 → `network` failure, not rev 0 (confirmed). Invalid-but-parseable DTO still unvalidated (pre-existing Low).

**R4 GET verdict:** Fixed for the authorized GET/refetch scope. Finalize **end-to-end** still not fully bounded.

---

## 6. Quantified worst-case wait bounds

| Bound | Formula | Value |
| --- | --- | --- |
| Per-attempt GET timeout | `PROGRESS_GET_TIMEOUT_MS` | **8_000 ms** |
| Load retries | `PROGRESS_LOAD_MAX_RETRIES` | **2** (⇒ 3 attempts) |
| Inter-attempt delay | 250 ms × 2 | **500 ms** |
| **Total initial load (all attempts hang)** | `3 × 8000 + 500` | **24_500 ms** |
| Depart revision refetch | 1 × timed GET | **8_000 ms** |
| Depart PUT after revision known | `saveLessonProgress` | **∞ (no client timeout)** |
| Conflict retries | ≤ 2 extra PUTs | still unbounded per attempt |

Claim “8 seconds timeout” alone is **incomplete** for initial load; document **24.5 s** worst-case load. Depart GET is 8 s; depart **write** is not timed.

---

## 7. R5 UI / status honesty analysis

### Wiring (source)

- Hook exposes `persistStatus`.  
- Player maps labels; renders when non-empty (`dx-vod-player.tsx` ~286–321).  
- `error` / `unavailable` → `role="alert"` + assertive live region.  
- Others → `role="status"` + polite.  
- `idle` label is `""` → **no chrome** after successful load until a write.

### Status vs outcomes

| Situation | Status | False “saved”? |
| --- | --- | --- |
| GET pending | loading | No |
| GET timeout/500 | unavailable | No |
| Empty DTO success | idle (hidden) | No |
| PUT in flight | saving | No |
| Current-gen PUT ok | saved | Only if ok — required |
| Stale ok | no apply | No |
| Conflict exhaust / fail | error | No |
| conflict_preserved | error | No (honest for client attempt) |
| Finalize A after B | no B status mutate | No |
| Ambiguous network | error | Not false saved; may false-negative (L-85-R8) |
| Hung PUT | saving forever | M-85-R6 |

### Specific answers

1. “پیشرفت ذخیره شد” only via `statusAfterWriteOutcome({ ok: true })` after gate — **yes in source**.  
2. Not on dispatch alone; `saving` first.  
3–4. Stale cannot overwrite newer status (R3 gate).  
5. Lesson change load effect resets to `loading`.  
6. Load fail → unavailable; write fail → error.  
7. Finalize fail → error (same lesson).  
8. Ambiguous commit → always “not saved” (L-85-R8).  
9–10. Markup present; **runtime a11y/breakpoints unverified** (no browser).  
11. Hidden `idle` after load may imply nothing wrong — mild (Info).  
12. Same `applyWriteLocalState` outcome drives status + refs on success.

**R5 verdict:** Authorized honesty for false-saved is **met** in source. Residual Medium is hung-PUT “saving”.

---

## 8. Cross-campaign interleavings

| # | Trace | Result |
| --- | --- | --- |
| 1 | GET timeout → retry → switch → old resolve | Old aborted/gen-dropped; B independent |
| 2 | GET timeout → finalize → refetch timeout → late GET | Depart `load_failed`; late finish ignored |
| 3 | Periodic pending → finalize ok → periodic ok | R3-A: local finalize wins |
| 4 | Periodic pending → finalize fail → periodic ok | R3-D: stale success blocked; status error |
| 5 | Two finalize reverse | Later gen wins |
| 6 | Conflict retry → lesson switch → retry ok | Cross-lesson apply suppressed |
| 7 | Timeout recovery ok → old timeout callback | `finish` already settled / gen drop |
| 8 | Old failure after new saved | Blocked |
| 9 | Session revoke during finalize | Nest/BFF error → not saved |
| 10 | Strict Mode pending GET/PUT | **Unverified** in browser |

---

## 9. Regression verdicts

| Area | Verdict |
| --- | --- |
| M-83-1 / progress Nest | API progress tests passed |
| M-83-3 frozen binding | Intact (identity + finalize) |
| M-85-A adoption | Specs passed |
| R1/R2 observe / unknown | Intact (timeout → unavailable, not rev 0) |
| 8.1–8.4 session/HLS/quality | Related web specs passed |
| SITE_PROGRESSIVE / SpotPlayer | SpotPlayer/provider unit passed |
| Schema/migration/Prod/8.6 | **None by this audit**; remediation tree untracked |

---

## 10. Test execution table

| Command | Exit | Count | Category |
| --- | --- | --- | --- |
| `cd apps/web && pnpm exec vitest run lib/vod/progress-write-generation.spec.ts lib/vod/progress-client.spec.ts lib/vod/progress-continuity.spec.ts lib/vod/progress-write-binding.spec.ts lib/vod/playback-session-create.spec.ts` | **0** | 5 files / **58** | Unit |
| `cd apps/web && pnpm test` | **0** | 17 files / **127** | Unit + mocked BFF integration |
| `cd apps/api && pnpm exec vitest run src/vod/progress src/spotplayer/... src/vod/playback-provider.spec.ts` | **0** | 7 files / **24** | Unit + DB integration |
| Adversarial Node experiments (hung fetch, ordering) | n/a | temporary | Not suite |
| Browser / RTL / Playwright | **Not run** | 0 | No harness (`vitest` include = `lib/**/*.spec.ts`) |

Helper tests are **not** browser lifecycle tests.

---

## 11. Findings by severity

### M-85-R6 — Medium — Unbounded PUT / finalize save; sticky `saving`
**Where:** `progress-client.ts` `saveLessonProgress` ~129–177 (no timeout); hook sets `persistStatus` to `saving` then awaits (~352–365, ~264–282).  
**Trigger:** Nest/proxy hang on PUT; or finalize after known revision with hung save.  
**Expected (audit PASS bar):** Finalize wait bounded.  
**Actual:** GET/refetch bounded; **PUT not**. UI can show “در حال ذخیرهٔ پیشرفت…” indefinitely.  
**Impact:** Misleading status; `savingRef` holds until a newer gen finishes.  
**Evidence:** **Confirmed** source.  
**Origin:** Pre-existing PUT client; not closed by R4 GET work.

### L-85-R7 — Low — Asymmetric conflict apply
**Where:** `use-playback-progress.ts` ~230–234.  
**Actual:** On `conflict_preserved`, updates revision/progress DTO, not `lastSavedPositionRef`.  
**Impact:** Throttle/delta vs displayed progress can diverge briefly.  
**Evidence:** Confirmed experiment + source.

### L-85-R8 — Low — Ambiguous commit labeled “not saved”
**Where:** `saveLessonProgress` catch → status 0; `statusAfterWriteOutcome` → `error`.  
**Impact:** Possible under-report if Nest committed. Avoids false saved.  
**Evidence:** Confirmed source.

### I-85-R9 — Info — Background fetch after timeout  
Caller settled; request may continue if abort ignored.

### I-85-R10 — Info — Implementation untracked vs HEAD

### I-85-R11 — Info — No browser lifecycle / visual verification

---

## 12. Reproduction evidence

| Claim | Classification |
| --- | --- |
| Finalize participates in gen gate | **Confirmed** source + regex/order experiment |
| Stale success cannot regress after finalize | **Confirmed** in-memory hook mirror |
| GET hung → timeout settles | **Confirmed** experiment + unit test |
| Late GET after timeout ignored | **Confirmed** |
| Worst-case load 24.5s | **Confirmed** from constants |
| PUT unbounded | **Confirmed** source |
| False “saved” via stale/dispatch | **Not found** in source paths |
| Player status visible at breakpoints | **Unverified** |
| Strict Mode double finalize | **Unverified** |

---

## 13. Unverified browser / lifecycle limitations

- React Strict Mode cleanup/replay.  
- `keepalive` PUT on tab close.  
- Screen-reader announcement frequency for `aria-live`.  
- Mobile/layout visibility of `.dx-vod-player__persist`.  
- Real Chromium abort behavior vs hung sockets.

---

## 14. Development-only conclusion

For Development acceptance of **M-85-R3 / R4 / R5**:

- **R3:** Accepted as fixed in working-tree source (generation ownership).  
- **R4:** Accepted for **GET/refetch** bounds; **not** full finalize end-to-end bound (M-85-R6).  
- **R5:** Accepted against false-saved; residual hang-on-saving honesty gap tied to M-85-R6.

Green suites support but do not replace this analysis. OWNER may accept CONDITIONAL PASS or authorize a narrow PUT-timeout follow-up.

---

## 15. Explicit confirmations

- Audit was **read-only** except creating this report.  
- **No** source/test fixes.  
- **No** migrations, schema, Production, Nginx, DNS, MinIO, CDN, DRM, storage, deployment.  
- **No** Phase 8.6.  
- **No** further audit or remediation launched.

---

**Stop.** Next action belongs to OWNER.
