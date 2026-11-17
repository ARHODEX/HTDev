# DX VOD — Phase 8.5 Final Hostile Red-Team Re-Acceptance

**Date:** 2026-11-17  
**Mode:** ADVERSARIAL / BREAK-FIRST / INDEPENDENT / READ-ONLY  
**Target:** Phase 8.5 + M-85-A / M-85-B remediation  
**Prior verdict:** CONDITIONAL PASS (`DX_VOD_PHASE8_5_FINAL_HOSTILE_AUDIT.md`)  
**Remediation report under attack:** `DX_VOD_PHASE8_5_REMEDIATION_M85AB.md`  
**Git HEAD:** `d9d9419e5833fac6f23bb93e360f94d514ecbda4` (DX VOD largely untracked in working tree; audit = working-tree source)

**Sole file created by this audit:** this document (did not previously exist).

---

## 1. Verdict

**CONDITIONAL PASS**

Hostile analysis did **not** re-break M-85-A under JavaScript single-thread + synchronous post-`await` adoption semantics. The original pre-JSON orphan path and the helper-return→adopt TOCTOU addressed by `decideCreateOutcomeAdoption` hold against the required interleavings (strongly inferred + helper experiments).

M-85-B’s revision-freeze-after-GET happy path holds, but the remediation **introduces / leaves** bounded Medium reliability defects:

1. **Save pipeline unarmed while HLS can already play** until `progressReady` (stalled/slow GET ⇒ no pause/periodic/cleanup persistence for that visit).  
2. **Soft-failed GET still sets `progressReady` with `revision = 0`**, which is false certainty if the server already has revision `N` — a single departing PUT can 409 with no retry.

No Critical/High authorization bypass. Green suites (web 88 / api 266) do **not** cover these lifecycle gaps.

Not Production acceptance. Not Phase 8.6 authorization.

---

## 2. Working-tree limitations

DX VOD sources remain largely `??` untracked relative to HEAD. Findings cite working-tree paths/lines as inspected on this date. No Phase 8.5 migration observed.

---

## 3. Files inspected

| Area | Paths |
|---|---|
| Session | `playback-session-create.ts`, `use-dx-vod-session.ts`, specs |
| Progress | `progress-write-binding.ts`, `use-playback-progress.ts`, `dx-vod-player.tsx`, specs |
| Progress API | `playback-progress.service.ts`, m83-1 + integration specs |
| HLS | `attach-hls-player.ts`, `hls-quality.ts`, player-support / hls-quality specs |
| Delivery | m3-e2e key assertion |
| Schema | `LessonPlaybackProgress @@unique([userId, lessonId])` |

Temporary adversarial experiments: in-memory Node imports only (no project file writes).

---

## 4. Attack scenario matrix

### Campaign A — M-85-A session adoption

| ID | Result | Evidence class |
|---|---|---|
| A1 ready→cleanup→old continue | **Blocked** by `decideCreateOutcomeAdoption` + revoke | Helper experiment + source |
| A2 generation flip before adopt | **Blocked** if flip before `decide` (sync fence after await) | Strongly inferred JS semantics |
| A3 old resolves last | Stale → revoke own id, ignore; does not overwrite newer | Source reasoning |
| A4 old cleanup after new adopt | Cleanup runs before next setup; late revoke uses outcome id not `sessionRef` | Strongly inferred |
| A5 old revoke vs new active | Targeted outcome.sessionId; does not revoke B | Source |
| A6 revoke fail/timeout | Contained (`.catch` / `safeRevoke`); ACTIVE may linger until TTL | Confirmed pattern |
| A7 unmount during JSON | process → stale + revoke | Node experiment |
| A8 lesson switch during JSON | Same as A7 | Source |
| A9 malformed / missing id | error / no invented revoke | Spec + source |
| A10 stale unplayable | ignore at adopt fence (already revoked in process) | Spec |
| A11 stale error | ignore; no setState | Spec |
| A12 Strict Mode | cancelled + generation; stale create revoked | Strongly inferred; **no hook test** |
| A13 newer ready before older resumes | older ignore + revoke self | Source |
| A14 cancel before/after decide | before decide → ignore; after decide before setState: **sync gap only** | See §5 |

### Campaign B — M-85-B progress readiness

| ID | Result | Evidence class |
|---|---|---|
| B1 delayed A GET after B | generation/cancelled drop A | Source **confirmed** |
| B2 A fail after B ready | A ignored | Source |
| B3 B first then A | A ignored | Source |
| B4 rapid lesson churn | progressReady false each switch | Source |
| B5 unmount before ready | **No persist effect armed → no departing save** | Source **confirmed** (M-85-B-R1) |
| B6 play before ready | HLS attach ≠ wait on progressReady | Source **confirmed** (M-85-B-R1) |
| B7 switch just after ready | Freeze uses loaded revision | Source happy path |
| B8 external N→N+1 before cleanup | single PUT may 409; no departing retry | Inferred residual |
| B9 reverse success/409 | writeGen / sameLesson guards | Source |
| B10 409 newer rev older pos | sameLesson applies server conflict DTO | Source |
| B11 empty GET + in-flight write | soft-fail ready rev 0 | Source (M-85-B-R2) |
| B12 soft-fail ready | **rev 0 may be wrong vs server N** | Source **confirmed** (M-85-B-R2) |
| B13 duration changes | Nest authoritative; client not trust duration | Out of freeze scope |
| B14 Strict Mode | progressReady reset; possible double cleanup | Inferred; no RTL |
| B15 cleanup vs periodic | keepalive bypasses savingRef | Source |
| B16 switch during PUT | binding frozen; Nest session bind | Source |

### Campaign C — M-83 originals

| ID | Verdict |
|---|---|
| M-83-1 | **Holds** — P2002→409 + re-read; unit deterministic; integration uniqueness |
| M-83-3 | **Holds when persist armed** — frozen binding; residual = unarmed window (B5/B6) |
| M-83-4 | **Holds** — parse-before-cancel + adopt fence |

### Campaign D — Secondary

| ID | Verdict |
|---|---|
| L-84-1 | Still clears on any `LEVEL_SWITCHED` / `playing` — Low diag over-clear |
| L-84-2 | Holds |
| L-84-4 | Auth from status codes only — holds vs 1.7.4 types |
| I-84-4 | 16-byte `equals(aesKey)` — holds |

---

## 5. M-85-A detailed findings

### Resolved (prior M-85-A)

`use-dx-vod-session.ts` ~175–199 calls `decideCreateOutcomeAdoption` after `processPlaybackSessionCreateResponse`. Stale `ready` → targeted revoke + ignore. Experiments confirm revoke on stale-after-ready.

### Sync fence analysis (A2 / A14)

After `await`, the block `decide` → `sessionRef` → `setState` → `scheduleRenew` is **synchronous**. React effect cleanup cannot interleave mid-function on a single JS thread. Therefore the previous “helper returned ready, then cleanup, then adopt” break is closed **provided** `isStale()` is consulted in that sync block (it is).

**Not proven:** React Testing Library / Strict Mode hook integration. Evidence = language semantics + pure helper tests. Classification: **strongly inferred safe**, not browser-confirmed.

### Residual Low / Info

| ID | Issue |
|---|---|
| L-85R-1 | No real hook lifecycle test for A12/A1 |
| I-85R-1 | `doRenew` still adopts without a dedicated post-await adopt helper (pre-existing 8.1 path; not introduced by M-85-A). Stale renew after parse returns without revoke of rotation side-effects — out of remediation scope unless OWNER expands. |
| I-85R-2 | Best-effort revoke → possible ACTIVE until TTL/limit (known) |

**M-85-A campaign verdict:** **PASS for Development** (with test-quality caveat).

---

## 6. M-85-B detailed findings

### Happy path

`freezeProgressWriteBinding` requires `progressReady`. Player persist effect depends on `progressReady`. Stale GETs gated by `generationRef`. Node experiment: not-ready → `null`; ready rev 5 → binding with 5.

### M-85-B-R1 — Persist unarmed while playback can run (Medium)

- **Where:** `dx-vod-player.tsx` ~159–162 (persist effect returns if `!progressReady`); attach effect ~86–122 does **not** wait on `progressReady`.  
- **Sequence:** Session ready → HLS playing → progress GET slow/hung → user watches then switches/unmounts → persist effect never installed → **no** pause/interval/cleanup PUT.  
- **Expected (continuity):** Departing position persisted when possible.  
- **Actual:** Entire visit can save nothing if GET never settles.  
- **Impact:** Same-user progress loss; worse than prior “rev 0 → 409” when GET hangs.  
- **Reproducibility:** **Confirmed** by source control-flow (not browser-executed).  
- **Origin:** M-85-B remediation tradeoff.  
- **Remediation hint (do not implement):** Arm saves with session freeze immediately; on 409 retry once with conflict revision; or timeout GET and arm with rev 0 + 409 retry.

### M-85-B-R2 — Soft-fail GET ⇒ `progressReady` + revision 0 (Medium)

- **Where:** `use-playback-progress.ts` ~59–64.  
- **Sequence:** Server has revision N; GET fails/`null` → `revisionRef=0`, `progressReady=true` → freeze/cleanup PUT revision 0 → Nest 409; single departing write does not retry with conflict revision.  
- **Impact:** Lost departing position after soft-fail load.  
- **Reproducibility:** **Confirmed** by source; freeze experiment shows rev 0 allowed when ready.  
- **Origin:** Explicit M-85-B comment (“revision 0 = new row”) — **unsafe** when soft-fail masks existing row.  

### M-85-B campaign verdict: **CONDITIONAL** — happy path fixed; R1/R2 remain Medium.

---

## 7. M-83-1 / M-83-3 / M-83-4 regression

| Finding | Hostile result |
|---|---|
| **M-83-1** | Intact. Unexpected P2002 still mapped to conflict (only one unique on create). Missing winner → empty conflict DTO (no false success). |
| **M-83-3** | Intact **when effect armed**. Broken vacuously under R1 (never armed). |
| **M-83-4** | Intact with M-85-A fence. |

---

## 8. Secondary fix verdicts

| ID | Result |
|---|---|
| L-84-1 | Low: `LEVEL_SWITCHED` can clear `lastFailure` without proving recovery from that error |
| L-84-2 | Pass |
| L-84-4 | Pass (auth≠substring; status from `response`/`networkDetails`) |
| I-84-4 | Pass |

---

## 9. Test quality assessment

| Claim | Highest evidence present | Gap |
|---|---|---|
| M-85-A adopt fence | Pure unit (`decideCreateOutcomeAdoption`) | No hook/RTL/Strict Mode |
| M-85-B freeze revision | Pure unit (`freezeProgressWriteBinding`) | No player lifecycle; **R1/R2 untested** |
| M-83-1 P2002 | Unit mock + DB uniqueness integration | Live P2002 may not fire |
| M-83-4 parse-before-cancel | Pure async helper | No React |
| Suites green | web 88 / api 266 | **Pass while R1/R2 exist** — classic false comfort |

---

## 10. Commands executed

| Command | Exit | Counts | Category |
|---|---|---|---|
| `apps/web` `pnpm test` | **0** | 14 / **88** | Unit + BFF integration |
| api focused progress/session/playlist/spotplayer | **0** | 9 / **39** | Unit + DB + SpotPlayer |
| `apps/api` `pnpm test` | **0** | 59 / **266** | Full API + M3 HTTP |
| Node adversarial imports (A1/A7/B freeze) | **0** | ephemeral | Experiment |

No browser E2E. No destructive DB ops beyond existing test fixtures.

---

## 11. Findings by severity

### Medium

1. **M-85-B-R1** — Persist unarmed until GET settles while HLS may play (`dx-vod-player.tsx` ~86–122 vs ~159–162; `use-playback-progress.ts` `progressReady`). Confirmed source. Remediation-introduced.  
2. **M-85-B-R2** — Soft-fail marks ready with revision 0 (`use-playback-progress.ts` ~59–64). Confirmed source. Remediation-introduced assumption error.

### Low

3. **L-85R-1** — No hook integration tests for M-85-A.  
4. **L-84-1 residual** — Broad `lastFailure` clear on `LEVEL_SWITCHED`.

### Info

5. Best-effort revoke / ACTIVE TTL leak.  
6. Renew path lacks dedicated adopt helper (pre-existing).  
7. Integration may not hit live P2002.

---

## 12. Remaining limitations

- No React/browser harness for Strict Mode create/progress races.  
- No fetch timeout on progress GET → R1 can last entire session.  
- Multi-tab revision races still best-effort (Nest 409).  
- Production/infra out of scope.

---

## 13. Development-only conclusion

**CONDITIONAL PASS** for Development re-acceptance.

M-85-A survives hostile interleaving analysis. M-85-B fixes the original wrong-revision freeze but leaves Medium continuity holes (unarmed saves; soft-fail rev 0). OWNER should either accept these residuals or authorize a **narrow** follow-up (arm-early + 409 retry / soft-fail policy) — still not Phase 8.6 product work.

Green tests are insufficient to claim PASS.

---

## 14. Integrity

- No application source/tests/migrations modified.  
- No Production / Nginx / DNS / MinIO / CDN work.  
- No Phase 8.6 started.  
- No fixes implemented.  
- Single audit pass; **stop**.
