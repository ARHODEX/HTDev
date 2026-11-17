# DX VOD Phase 8.5 — Final Hostile Re-Acceptance: M-85-B-R1 / M-85-B-R2

**Date:** 2026-11-17  
**Mode:** ADVERSARIAL / BREAK-FIRST / INDEPENDENT / READ-ONLY  
**Target:** Remediation M-85-B-R1 / M-85-B-R2  
**Implementation report (not trusted as evidence):** `docs/security/DX_VOD_PHASE8_5_REMEDIATION_M85BR1_R2.md`  
**Prior hostile report:** `docs/security/DX_VOD_PHASE8_5_FINAL_REACCEPTANCE_AUDIT.md`  
**Authorization:** OWNER — one independent hostile re-acceptance audit only

---

## 1. Executive verdict

### CONDITIONAL PASS

**R1 and R2 as previously confirmed are materially fixed in source:**

- Persist observation is no longer gated on `progressReady` / successful GET (`dx-vod-player.tsx` persist effect deps = session/lesson only; observe runs before revision gate).
- Failed GET sets `loadPhase = unknown` with `revisionRef = null` and does **not** fabricate revision 0; write freeze requires `revisionKnown`.

**No Critical or High defect confirmed.** Server-side Nest revision concurrency still prevents blind overwrite of newer stored progress when 409 recovery runs as coded.

**Bounded Medium residuals remain** (see §12):

| ID | Severity | Summary |
| --- | --- | --- |
| M-85-R3 | Medium | `finalize` path bypasses `progressGenRef`; late in-flight non-finalize response can **regress local** revision/position after a newer finalize apply (server final state protected in exercised race; client state not). |
| M-85-R4 | Medium | No fetch timeout: hung initial GET leaves mid-session PUT disarmed for the whole visit; only depart refetch can save; hard navigation + failed/hung refetch ⇒ silent loss. |
| M-85-R5 | Medium | `loadError` / `PersistResult.unresolved` never rendered in `DxVodPlayer` — learner gets no failure signal when persistence did not complete. |
| L-85-R6 | Low | Observation is event/15s-interval sampled, not continuous; GET-success flush can miss up to one interval of motion if no pause. |
| L-85-R7 | Low | Progress DTO from GET/409 not schema-validated; malformed `positionSeconds` on 409 yields `conflict_preserved` via NaN compare. |
| I-85-R8 | Info | Entire DX VOD tree remains **untracked** working-tree code; not in Git HEAD. |
| I-85-R9 | Info | No React/browser lifecycle tests exist for player effect arming / Strict Mode. |

**PASS is refused** because lifecycle safety is unproven in-browser, and Medium reliability/honesty/client-state gaps remain.  
**FAIL is refused** because mandatory R1/R2 guarantees hold in inspected source, and no confirmed Critical/High or server-side “stale client overwrites newer Nest progress” path was demonstrated under the actual 409 rules.

OWNER may treat M-85-R3 + M-85-R5 as FAIL under a stricter reading of “Medium data-integrity / false confidence”; this audit records them as Medium and stops.

---

## 2. Git HEAD and working-tree state

| Item | Value |
| --- | --- |
| HEAD | `d9d9419e5833fac6f23bb93e360f94d514ecbda4` |
| HEAD subject | `feat(web): elevate learning path visual design` |
| Target audit file pre-existence | **Absent** (created by this audit only) |
| Audited VOD implementation | **Working tree / untracked** (`?? apps/web/lib/vod/`, `?? apps/web/components/dx-vod-player.tsx`, `?? apps/api/src/vod/`, related docs) — **not committed** at HEAD |
| Scope note | Large dirty tree includes unrelated product work; this audit judged only R1/R2 remediation surfaces |

---

## 3. Files and diffs inspected

**Primary (read fully / line-audited):**

- `apps/web/components/dx-vod-player.tsx`
- `apps/web/lib/vod/use-playback-progress.ts`
- `apps/web/lib/vod/progress-continuity.ts`
- `apps/web/lib/vod/progress-write-binding.ts`
- `apps/web/lib/vod/progress-client.ts`
- `apps/web/app/api/vod/progress/lessons/[lessonId]/route.ts`
- `apps/api/src/vod/progress/playback-progress.service.ts` (GET empty / PUT / 409)
- `apps/web/lib/vod/progress-continuity.spec.ts`
- `apps/web/lib/vod/progress-write-binding.spec.ts`
- `apps/web/components/progressive-lesson-player.tsx` (fetch shape only)

**Related regression surfaces:** session create/adoption specs, renew/lifecycle, HLS quality/player-support, API progress integration + M-83-1, SpotPlayer unit specs.

**Not trusted:** remediation narrative in `DX_VOD_PHASE8_5_REMEDIATION_M85BR1_R2.md` (cross-checked against source only).

---

## 4. R1 early-observation attack results

| ID | Attack | Result |
| --- | --- | --- |
| A1 | Play while GET pending | **Mitigated (source):** persist effect arms on session ready without `revisionKnown` (`dx-vod-player.tsx` ~163–221). HLS attach also independent (~90–126). |
| A2 | Long play while GET pending | **Partial:** observe only on pause/ended/`PROGRESS_SAVE_INTERVAL_MS` (15s). Cleanup reads live `currentTime`. Mid-pending capture can lag up to one interval (L-85-R6). |
| A3 | Repeated pause while GET pending | **Mitigated:** `observeAndMaybePersist` always `observeRef` then returns if `!revisionKnownRef` (~177–188). |
| A4 | Lesson switch before GET resolves | **Mitigated (source):** load `generationRef` drops late GET; cleanup finalize uses frozen identity + depart-time phase; pending ⇒ lesson-scoped refetch (`progress-continuity.ts` ~132–157). |
| A5 | Unmount before GET resolves | **Mitigated path exists:** cleanup `finalize: true`. If refetch fails ⇒ `load_failed`, no fabricated PUT (confirmed helper). Hard kill / hung refetch unverified in browser (M-85-R4). |
| A6 | GET never settles | **Observation armed; mid-session PUT never arms** until known. No AbortSignal/timeout on `fetchLessonProgress` (M-85-R4). |
| A7 | GET fail + delayed retry | Load uses sequential `loadProgressWithRetries` (≤2 retries, 250ms). After exhaustion ⇒ `unknown`. No further mid-session GET. Depart may refetch once. |
| A8 | GET resolves after departure | Cancelled generation ignores apply; departing finalize uses its own refetch/known snapshot. |
| A9 | Cleanup vs periodic observe | Observe is sync; finalize async. See Campaign E / M-85-R3. |
| A10 | Strict Mode setup/cleanup/setup | **Unverified** in browser. Double finalize possible; helper conflict retry likely absorbs. No RTL. |
| A11 | Session invalid while GET pending | Persist effect cleanup still finalizes frozen identity; load `enabled=false` clears phase after cleanups. Source-ordered inference only. |
| A12 | Ended before revision known | `ended` observes; PUT skipped until known; cleanup finalize may persist. |

**R1 verdict:** Prior defect (effect unarmed until GET) is **fixed in source**. Residual Medium = hung GET disables **writes** for the visit (observation remains). Helper tests ≠ lifecycle proof (I-85-R9).

---

## 5. R2 unknown-revision state-machine analysis

### Actual phases (`progress-continuity.ts` / hook)

| Phase | Established by | Revision | Writes |
| --- | --- | --- | --- |
| `pending` | Effect start / disabled reset | `null` | Observe only; PUT refused |
| `known` | Successful GET (`ok: true`) | DTO `revision` (empty Nest row ⇒ **0**) | PUT allowed when binding freezes |
| `unknown` | Failed/exhausted GET | `null` | PUT refused; depart may refetch |

### Transition table (from code)

| From | Event | To | Notes |
| --- | --- | --- | --- |
| — | enable load | `pending` | Also resets `capturedPosRef=0` |
| `pending` | GET ok | `known` | May flush captured if delta & sessionId |
| `pending` | GET fail | `unknown` | **Not** rev 0 |
| `pending`/`known`/`unknown` | lesson/enable change | `pending` | New generation; cancel prior |
| `known` | finalize success + same lesson | `known` | Rev from response |
| `unknown`/`pending` | mid-session | stays | No background recovery loop after exhaust |

### Campaign B

| ID | Attack | Result |
| --- | --- | --- |
| B1 | Empty GET ⇒ rev 0 | **Correct** iff Nest success DTO (service `emptyProgress.revision = 0`). Client marks known only on `ok: true`. |
| B2 | Failed GET, server has N | **Fixed:** `unknown`, freeze with `revisionKnown:false` ⇒ null; no rev-0 PUT (source + experiment). |
| B3 | 500 then retry ok | Sequential retries can establish known with authoritative rev (helper covered). |
| B4 | Timeout then late first GET | No client timeout. If request eventually returns after cancel/gen change ⇒ dropped. If still current generation ⇒ applies (hang case). |
| B5 | Retry exhaustion | `unknown` + `loadError`; no success claim. |
| B6 | GET A after B active | Generation/cancel drop. |
| B7 | Mismatched course/lesson in DTO | **Not validated** (L-85-R7). Nest normally consistent. |
| B8 | Malformed DTO | Cast-only parse; `revisionKnown` may become true with unusable revision; writes fail freeze; depart refetches if `knownRevision == null`. |
| B9 | Retry after cleanup | Abort/generation prevent apply. |
| B10 | Out-of-order retries | Retries are sequential, not parallel. |

**R2 verdict:** Soft-fail ⇒ rev 0 is **fixed**. Remaining: no DTO validation; hung requests; UI silence on `unknown`.

---

## 6. Finalization and frozen-binding results

Caller: `dx-vod-player.tsx` cleanup → `persist(..., { identity: frozenIdentity, finalize: true })` → `use-playback-progress.ts` ~172–225 → `finalizeDepartingProgress`.

| ID | Attack | Result |
| --- | --- | --- |
| C1 | Depart known | Uses snapshotted `departPhase`/`departRevision`; frozen sessionId. |
| C2 | Depart pending | Refetch for frozen lesson ids; no shared waiter race. |
| C3 | Depart after GET fail | Refetch; fail ⇒ `load_failed`, save not called (confirmed). |
| C4 | After retry exhaustion | Same as unknown + refetch. |
| C5 | Depart while write in flight | Finalize **does not** take `progressGenRef` / `savingRef` (M-85-R3). |
| C6 | Next lesson already active | Frozen identity A; `sameLesson` false ⇒ finalize success does not mutate B refs. |
| C7 | Session revocation | BFF/Nest forbid; finalize returns error/unresolved; UI silent (M-85-R5). |
| C8 | Dual cleanup | Possible Strict Mode; conflict retry bounds. Unverified in browser. |
| C9 | Strict Mode replay | Unverified (I-85-R9). |
| C10–C11 | Refetch A while B live | Refetch keyed by frozen A; apply gated by sameLesson. |
| C12 | Finalize reject/throw | `saveLessonProgress` has **no try/catch**; throw escapes finalize → unhandled `void` rejection; no structured `unresolved` (related M-85-R5). |
| C13 | Keepalive limits | `keepalive: true` set on depart save; browser quota/failure **unverified**. |

---

## 7. 409 conflict attack results

Nest contract (service ~339–347): HTTP 409 body `{ error: "revision_conflict", message, current: ProgressDto }`.  
BFF PUT forwards `nest.body` on 409. Client reads `body.current` (and nested `message.current` fallback).

Rule: overwrite only if `local > conflict.positionSeconds + 0.5`.

| ID | Attack | Result |
| --- | --- | --- |
| D1 | Local ahead >0.5s | Retry with conflict.revision (helper). |
| D2 | Local behind | `conflict_preserved`; no overwrite. |
| D3 | Δ ≤ 0.5s | Preserve server; can discard ≤0.5s client lead (Low product risk for VOD resume). |
| D4 | Newer rev, lower position | Local ahead ⇒ overwrite (max-position policy). Other-device rewind can be clobbered — product choice, not R1/R2 regression. |
| D5 | Position newer, rev equal | Unusual; Nest bumps rev on write. Not forced. |
| D6 | Identity mismatch | `unresolved: identity`; stop. |
| D7 | Missing conflict / position | No conflict ⇒ `error`. Missing position ⇒ NaN compare ⇒ preserve (L-85-R7). |
| D8–D10 | Retry / exhaust | Bound `PROGRESS_CONFLICT_MAX_RETRIES = 2` (initial + 2). |
| D11 | Newer write mid-retry | Further 409; may exhaust honestly. |
| D12 | Old retry after newer local save | Non-finalize path gen-gated; finalize path weaker (M-85-R3). |
| D13–D14 | Conflict on cleanup / after switch | Binding frozen; sameLesson guards ref updates. |
| D15–D16 | Sticky completed | Nest sticky; client does not send `completed`. Preserve path keeps server DTO. |

**409 verdict:** Not treated as blind overwrite permission. EPS is small. Generation hole is on finalize apply, not on Nest.

---

## 8. Concurrent-write and revision-regression results

**Confirmed experiment** (mirrors hook rules: periodic bumps `progressGenRef`; finalize does not):

1. Server rev=5.  
2. Periodic PUT pos=30@5 starts (slow client apply).  
3. Finalize PUT pos=45 wins via 409 retry → server **rev=7 pos=45**; local apply 45.  
4. Late periodic **success** response for earlier 30@5→6 arrives; `writeGen === progressGenRef` still true ⇒ local **revisionRef=6, lastSaved=30**.

| Store | After race |
| --- | --- |
| Nest/server | **7 @ 45** (correct) |
| Client refs | **6 @ 30** (regressed) |

**Impact:** Subsequent client PUT with stale rev 6 should 409 against server 7 and recover if another write runs. Unmount may discard local state. **Server not shown corrupted** in this interleaving. **Client progress state integrity fails** (M-85-R3).

Other E-rows: lesson-scoped `sameLesson` prevents A response from updating B refs; sticky completion remains server-side.

---

## 9. UI honesty assessment

`DxVodPlayer` renders title, playback state, optional completed/resume clock, quality, player errors.  
**No** use of `loadError`, `revisionKnown`, or persist `unresolved`.

| Situation | User-visible signal |
| --- | --- |
| Initial GET failed | None (playback continues) |
| Depart `load_failed` | `console.info` only |
| Conflict exhausted | `console.info` only |
| Request never accepted | None |

There is **no explicit “saved” toast**, so the FAIL clause “falsely told progress was saved” is not met as a literal false success banner.  
Product expectation of silent auto-save + zero error chrome ⇒ **false confidence** (M-85-R5, Medium).

---

## 10. Regression verdicts

| Area | Verdict |
| --- | --- |
| M-83-1 P2002 → 409 | Intact (API unit + integration passed) |
| M-83-3 frozen departing binding | Intact pattern; now identity+finalize |
| M-83-4 / M-85-A adoption | Specs passed; not re-broken by progress files |
| 8.1 renew/lifecycle | Specs passed; renew keeps sessionId |
| 8.2 HLS / 8.4 quality | Specs passed; attach still independent of progress GET |
| 8.3 progress/completion | Nest sticky unchanged |
| SITE_PROGRESSIVE | Player updated for fetch discriminant only; not DX R1 scope |
| SpotPlayer | Unit specs passed |
| Migrations / Production / 8.6 | **None performed by this audit**; remediation report claims none — working tree still contains prior phase migrations as untracked history (not introduced by this read-only audit) |

---

## 11. Test execution table

| Command | Exit | Files / count | Category |
| --- | --- | --- | --- |
| `cd apps/web && pnpm exec vitest run lib/vod/progress-continuity.spec.ts lib/vod/progress-write-binding.spec.ts lib/vod/playback-session-create.spec.ts lib/vod/session-lifecycle.spec.ts lib/vod/renew-reconcile.spec.ts lib/vod/hls-quality.spec.ts lib/vod/player-support.spec.ts` | **0** | 7 files / **66** tests | Unit / mocked helpers |
| `cd apps/web && pnpm test` | **0** | 15 files / **107** tests | Unit + mocked BFF integration |
| `cd apps/api && pnpm exec vitest run src/vod/progress src/spotplayer/free-access-policy.spec.ts src/spotplayer/spotplayer.adapter.spec.ts src/vod/playback-provider.spec.ts` | **0** | 6 files / **20** tests | Unit + **DB integration** (progress) |
| In-memory Node experiments against continuity helpers | n/a | adversarial races | Temporary — not suite |
| React Testing Library / Playwright / browser E2E for `DxVodPlayer` | **Not available / not run** | 0 | — |

**Explicit:** `progress-continuity.spec.ts` are **unit/helper** tests with deferred promises. They are **not** React lifecycle or browser tests. No `use-playback-progress` or `dx-vod-player` specs exist.

---

## 12. Findings by severity (exact lines)

### M-85-R3 — Medium — Finalize bypasses write generation gate  
**Files:** `use-playback-progress.ts` ~172–225 (finalize branch, no `progressGenRef`); ~260–310 (non-finalize gen gate).  
**Trigger:** In-flight pause/periodic PUT; cleanup finalize completes and applies; late periodic success applies older progress.  
**Expected:** Stale generation ignored.  
**Actual:** Local rev/position regress (experiment confirmed); server stayed correct in that race.  
**Impact:** Client integrity / possible follow-on 409 churn; Strict Mode remount sensitivity.  
**Reproducibility:** **Confirmed** (in-memory mirror of code rules).  
**Origin:** This remediation’s finalize path.

### M-85-R4 — Medium — Hung GET disarms mid-session persistence for entire visit  
**Files:** `progress-client.ts` ~36–56 (no timeout); `use-playback-progress.ts` ~82–88; player ~187–188.  
**Trigger:** Progress GET hangs; user watches minutes; only interval observe; no PUT.  
**Expected (R1 text):** Hung GET must not silently disable persistence for the visit without a bounded escape.  
**Actual:** Writes wait on known forever; depart refetch is sole escape; may also hang.  
**Impact:** Progress loss if depart fails or tab dies mid-refetch.  
**Reproducibility:** **Strongly inferred** from source (no timeout).  
**Origin:** Remediation design gap (arm observe ≠ bound load).

### M-85-R5 — Medium — Persistence failure not user-visible  
**Files:** `dx-vod-player.tsx` ~280–348 (no `loadError`); hook ~202–206, ~297–300 (`console.info` only).  
**Trigger:** GET fail / depart `load_failed` / conflict exhaust.  
**Expected:** Honest user-facing status when save did not complete.  
**Actual:** Silent UI.  
**Impact:** False confidence in auto-save.  
**Reproducibility:** **Confirmed** (source).  
**Origin:** Pre-existing UX pattern; remains after remediation.

### L-85-R6 — Low — 15s observation sampling  
**Files:** `dx-vod-player.tsx` ~205–208; `progress-client.ts` ~116.  
**Impact:** Capture/flush granularity. Cleanup uses live time.  
**Reproducibility:** Confirmed source.

### L-85-R7 — Low — Unvalidated progress/conflict DTOs  
**Files:** `progress-client.ts` ~53, ~87–96; `progress-continuity.ts` ~101–105.  
**Reproducibility:** Confirmed experiment (`conflict` without `positionSeconds` ⇒ preserve).

### I-85-R8 — Info — Implementation not in Git HEAD  
Working-tree / untracked VOD stack.

### I-85-R9 — Info — No browser/React lifecycle coverage  
Cannot claim effect ordering / Strict Mode / keepalive under real Chromium.

---

## 13. Reproduction details and evidence classification

| Claim | Classification |
| --- | --- |
| Persist effect no longer waits on GET ready | **Confirmed** source (`dx-vod-player.tsx` ~163–221; deps without `revisionKnown`) |
| Failed GET ≠ revision 0 | **Confirmed** source + freeze experiment |
| Depart pending/fail without blind PUT | **Confirmed** helper + finalize code |
| 409 not blind overwrite | **Confirmed** helper + Nest contract |
| Local rev regression via finalize gen hole | **Confirmed** adversarial Node experiment |
| Hung GET mid-session no PUT | **Strongly inferred** |
| UI silence on failure | **Confirmed** source |
| React Strict Mode double finalize safety | **Unverified** |
| Keepalive depart under tab close | **Unverified** |

---

## 14. Unverified scenarios and limitations

- Real browser: effect arm timing vs first `playing`, Strict Mode, bfcache, mobile backgrounding.  
- Keepalive size limits and cancelled fetch during unload.  
- Multi-tab concurrent writers beyond unit 409 policy.  
- Production configuration (out of scope).  
- Full API suite beyond progress/SpotPlayer/provider slices run here.

---

## 15. Development-only conclusion

For **Development** acceptance of M-85-B-R1/R2 specifically:

- The two final-reacceptance Medium defects (**unarmed persist until GET**, **soft-fail ⇒ rev 0**) are **remediated in working-tree source**.  
- Acceptance should remain **conditional** until OWNER accepts or authorizes fix of M-85-R3/R4/R5 and/or demands browser lifecycle evidence.  
- Green helper/integration suites are **necessary but not sufficient**.

---

## 16. Explicit confirmations

- This audit was **read-only** aside from creating this report.  
- **No** application source/tests modified.  
- **No** migrations, schema edits, Production, Nginx, DNS, MinIO, CDN, DRM, storage, or deployment work.  
- **No** Phase 8.6 work.  
- **No** fixes applied.  
- **No** further audit launched.

---

**Stop.** Next decision belongs to OWNER.
