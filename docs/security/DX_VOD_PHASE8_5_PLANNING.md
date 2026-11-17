# DX VOD — Phase 8.5 Planning & Gap Analysis

**Date:** 2026-11-17  
**Mode:** READ-ONLY / ARCHITECTURAL / EVIDENCE-DRIVEN  
**Environment:** Development only  
**Authorization:** Planning only — **implementation NOT authorized**  
**Prior phase:** Phase 8.4 — CONDITIONAL PASS (Development)  
**Production:** Explicitly out of scope

---

## 1. Executive summary

**Current maturity:** The DX VOD Development stack is a coherent secure playback product: private upload → BullMQ/FFmpeg AES-128 HLS → entitlement-bound sessions → same-origin BFF media → hls.js/native player with ABR/manual quality → per-lesson progress/resume. Phases 7–8.4 are accepted or CONDITIONAL PASS for Development. Cross-user authorization boundaries hold under existing audits; remaining Medium issues are same-user reliability and session hygiene.

**Most important remaining gap:** Learning continuity under real client lifecycle stress — concurrent first progress creates, lost final saves on lesson switch, and orphan ACTIVE sessions when create is cancelled before the client can parse/`revoke`. These are documented Medium findings (M-83-1 / M-83-3 / M-83-4) that still match current source.

**Recommended next phase:** **Phase 8.5 — Playback Continuity & Session Hygiene Hardening**  
Close the Medium continuity debt, add failure-injection / race tests that prove the gaps, and opportunistically clear cheap Low diagnostics/test-hygiene items. Do **not** open analytics, storage redesign, Production rate limits, or new product surfaces until continuity is airtight.

---

## 2. Existing capability map

| Capability | Status | Primary locations |
|---|---|---|
| Master upload + rules | Exists | `apps/api/src/vod/upload/*`; web instructor upload BFF |
| Object storage (local) | Exists | `apps/api/src/vod/storage/local-object-storage.ts` |
| MinIO adapter | Stub (throws) | `object-storage.factory.ts` |
| Transcode enqueue / cancel | Exists | `apps/api/src/vod/processing/*` |
| Worker FFmpeg AES-128 HLS | Exists | `apps/worker/src/video-transcode/*` (`concurrency: 1`) |
| Entitlement | Exists | `vod-entitlement.service.ts`, delivery authz, content-key authz |
| Session create / validate / revoke | Exists | `playback-session.service.ts` + BFF routes |
| Two-phase renew + Redis vault | Exists | Nest renew + `apps/web/app/api/vod/playback-sessions/[sessionId]/renew`; `credential-store.ts` |
| Same-origin BFF media | Exists | `bff-media-handler.ts`, delivery route tree |
| Nest delivery + playlist rewrite | Exists | `vod-delivery.service.ts`, `rewriteHlsPlaylist` |
| DxVodPlayer + ABR/manual quality | Exists | `dx-vod-player.tsx`, `attach-hls-player.ts`, `hls-quality.ts` |
| Native HLS path (honest limits) | Exists | `attach-hls-player.ts` native branch |
| Progress / resume / course % | Exists | Nest progress + BFF + `use-playback-progress.ts` + syllabus |
| SITE_PROGRESSIVE path | Exists | `AuthorizedLessonWatch` → `ProgressiveLessonWatch` |
| SpotPlayer path | Exists (parallel) | `apps/api/src/spotplayer/*`; worker access provisioning |
| Review delivery API/BFF | Exists | Nest `vod/delivery/review`, BFF review media routes |
| Review player product UI | **Missing** (inferred) | No instructor/admin page mounts `DxVodPlayer` for review |
| Rate limits (Nest `vod_*`) | Exists (IP / stub-grade) | `rate-limit.stub.ts` + controller buckets |
| BFF rate limits | Absent | Maps Nest 429 only (`bff-errors.ts`) |
| VOD metrics / tracing | Absent | No metrics/OTel under `apps/api/src/vod` |
| Offline / download | Absent (by design) | `controlsList="nodownload"` |
| DX watermark enforcement | Schema only | `VideoSecuritySetting.watermarkEnabled` unused in DX player |

**Accepted Development phases:** 7 (Accepted); 8.1 (Accepted workflow); 8.2–8.4 (CONDITIONAL PASS).

---

## 3. Verified findings

Legend: **V** = verified in source this planning pass; **D** = documented in prior independent audit and re-checked against source; **I** = inferred product gap (no contradictory code found).

### F-85-1 — Concurrent first progress create can fail hard (M-83-1)
- **Severity:** Medium (reliability)
- **Source:** `PlaybackProgressService.upsertLessonProgress` — bare `prisma.lessonPlaybackProgress.create` at ~270–278 (`playback-progress.service.ts`)
- **Evidence (V/D):** Updates use revision-conditioned `updateMany`; first-create has no `P2002` handler. Unique `(userId, lessonId)` still in schema.
- **Impact:** Two tabs first-write → Prisma unique violation / likely 500 instead of 409 with current DTO; same-user only.
- **Blocks further Development?** No — but undermines any future analytics / multi-tab UX built on progress.

### F-85-2 — Lesson switch can drop final progress save (M-83-3)
- **Severity:** Medium (reliability / UX)
- **Source:** `usePlaybackProgress.persist` requires live `input.sessionId` (~65); `DxVodPlayer` cleanup invokes `persistRef` while session may already be `loading` / `sessionId=null`
- **Evidence (V/D):** Confirmed `persist` early-return when `!input.sessionId`; attach/progress effects keyed on session readiness.
- **Impact:** Up to ~interval + pause gap of lost position on fast lesson change; Nest still blocks cross-lesson writes with wrong session.
- **Blocks further Development?** No — high user-visible cost relative to fix size.

### F-85-3 — Pre-JSON create cancel orphans ACTIVE session (M-83-4)
- **Severity:** Medium (session hygiene)
- **Source:** `useDxVodSession` `createAndStart` — cancel check at ~174 **before** `res.json()`; revoke only after parse (~183–197)
- **Evidence (V/D):** Line order still matches Phase 8.3 audit residual; `m82-1-orphan-revoke.spec.ts` remains a boolean contract, not lifecycle proof.
- **Impact:** Nest+Redis ACTIVE credential with no client revoke under Strict Mode / fast unmount; consumes concurrent slot until TTL/limit eviction.
- **Blocks further Development?** No — not cross-user media access.

### F-85-4 — Sticky HLS `lastFailure` after recovery (L-84-1)
- **Severity:** Low (diagnostics / UX)
- **Source:** `attach-hls-player.ts` — `lastFailure` set on ERROR, never cleared on successful recovery / `LEVEL_SWITCHED`
- **Evidence (V):** Code inspection; Phase 8.4 audit.
- **Impact:** Misleading buffering chrome; no auth effect.
- **Blocks?** No.

### F-85-5 — Duplicate quality labels (L-84-2)
- **Severity:** Low (UX)
- **Source:** `labelForLevel` / quality `<select>` in `dx-vod-player.tsx`
- **Evidence (V):** Labels from height bands only; option values remain distinct indexes.
- **Impact:** Ambiguous UI when two variants share a height band.
- **Blocks?** No.

### F-85-6 — Auth classification depends on `response.code` (L-84-4)
- **Severity:** Low (security-adjacent)
- **Source:** `attach-hls-player.ts` ERROR handler + `classifyHlsFailure`
- **Evidence (V):** Without `data.response.code`, fatal 403-class failures may take bounded network retries then stop; same-origin BFF still enforced.
- **Impact:** Extra unauthorized fetches; **not** an authorization bypass.
- **Blocks?** No.

### F-85-7 — No VOD structured metrics / tracing
- **Severity:** Medium (ops readiness) — Development non-blocker
- **Source:** Absence under `apps/api/src/vod` / worker transcode path (grep: no metrics/OTel)
- **Evidence (V):** Logging is ad hoc (`console.info` progress failures, Nest Logger on storage/rate-limit).
- **Impact:** Harder to diagnose delivery/session incidents; primarily Production-facing.
- **Blocks?** No for Dev feature work.

### F-85-8 — Review delivery exists; review player UI missing
- **Severity:** Medium (product completeness) — optional next feature
- **Source:** Nest/BFF review channels exist; student UI is `AuthorizedLessonWatch` only
- **Evidence (I/V):** Grep of `apps/web/app` found no review player page mounting `DxVodPlayer`; M3 E2E covers review API authz.
- **Impact:** Owners/instructors lack first-class in-app review playback UX despite backend support.
- **Blocks?** No.

### F-85-9 — Rate limiting remains IP/stub-grade (Phase 7 M4 carry-forward)
- **Severity:** Medium (abuse resistance) — Production gate historically
- **Source:** `RateLimitStubGuard` — IP key, shared `AUTH_RATE_LIMIT`; BFF has no independent throttle
- **Evidence (V/D):** Unchanged class of Phase 7 M4; not a new 8.4 regression.
- **Impact:** Weak multi-instance / per-session scrape resistance until Production hardening.
- **Blocks Dev?** No (per Phase 7 owner acceptance pattern).

### F-85-10 — No real-browser ABR / resume E2E (I-84-2)
- **Severity:** Informational / test gap
- **Evidence (D/V):** Unit stubs + Nest/BFF HTTP; no Playwright/Cypress VOD matrix in repo.
- **Impact:** Safari native vs Chrome MSE behavior unverified in CI.
- **Blocks?** No for planning; only require browser tests where Phase 8.5 work is lifecycle-sensitive.

### F-85-11 — Brittle M3 AES-key UTF-8 assertion
- **Severity:** Informational (test hygiene)
- **Source:** `vod-delivery.m3-e2e.spec.ts` (~884) `/wrappedKey|\{/` on key body as UTF-8
- **Evidence (V):** Random 16-byte keys contain `{` ~6% of trials; delivery still returns correct key bytes.
- **Impact:** Intermittent suite failures; not a product defect.
- **Blocks?** No.

**Assumptions (not verified in this pass):** Production Redis topology, CDN/edge headers (Phase 7 M5), raw-key integrity vs wrapped material (M6), real mobile Safari field behavior.

---

## 4. Technical debt disposition

| ID / topic | Disposition for Phase 8.5 |
|---|---|
| **M-83-1** concurrent progress create | **Fix in Phase 8.5** |
| **M-83-3** lesson-switch final save | **Fix in Phase 8.5** |
| **M-83-4** pre-JSON orphan session | **Fix in Phase 8.5** |
| **M-83-2** omitted revision = current | **Accept as known limitation** (mitigated by `updateMany`) |
| **L-83-1** resume vs early seek | **Defer** (Low UX) |
| **L-84-1** sticky `lastFailure` | **Fix in Phase 8.5** (opportunistic, same player surface) |
| **L-84-2** duplicate labels | **Fix in Phase 8.5** if cheap; else defer |
| **L-84-3** lifecycle retry counters | **Accept as known limitation** (intentional bound) unless product requests per-episode reset |
| **L-84-4** auth needs `response.code` | **Fix in Phase 8.5** if low-risk heuristics available; else defer with tests |
| **I-84-2** full ABR browser E2E | **Defer** as standalone program; optional **targeted** lesson-switch/resume smoke only if tooling already exists |
| **I-84-5** media recovery unit depth | **Defer** or small test-only addition if touching attach tests |
| **I-84-4** M3 key UTF-8 flake | **Fix in Phase 8.5** (test-only) |
| **M1** dedicated VOD seal secret | **Defer** (Production hardening) |
| **M-a** Redis TTL vs Nest ACTIVE | **Reassess only if new evidence** |
| **Phase 7 M2/M4/M5/M6** | **Defer** to Production gate — not Phase 8.5 |
| **MinIO / storage redesign** | **Defer** |
| **Analytics / gamification** | **Defer** (depends on trustworthy progress) |
| **Review player UI** | **Defer** to a later product phase (strong candidate for 8.6+) |
| **Offline download / DRM** | **Accept as out of product scope** for now |
| **DX watermark enforcement** | **Defer** |

---

## 5. Candidate phase comparison

### Candidate A — Playback continuity & session hygiene (recommended)
- **Includes:** M-83-1 / M-83-3 / M-83-4; opportunistic L-84-1 / L-84-2 / L-84-4; I-84-4 test fix; race/lifecycle tests.
- **User impact:** High — resume accuracy, fewer orphan slots, multi-tab progress correctness.
- **Security:** Improves session cleanup hygiene; does not expand trust boundaries.
- **Complexity:** Low–moderate; mostly Nest progress + React lifecycle; **no schema migration**.
- **Regression risk:** Contained to progress write path and session create/revoke client.
- **Dependency:** Unblocks trustworthy analytics later.

### Candidate B — Observability & ops diagnostics
- **Includes:** Structured logs/metrics for session create/renew/delivery 401/403/key failures; correlation IDs BFF→Nest.
- **User impact:** Indirect (faster incident response).
- **Security:** Aids detection; does not fix Medium continuity bugs.
- **Complexity:** Moderate; tooling choices.
- **Why not now:** Valuable, but lower immediate learner impact than continuity; better once continuity events are trustworthy.

### Candidate C — Review playback product UI
- **Includes:** Owner/instructor review player using existing review delivery + session access modes.
- **User impact:** High for instructors; zero for students.
- **Complexity:** Moderate UI; backend largely ready.
- **Why not now:** Product expansion on top of known session/progress Medium debt; can follow 8.5 as 8.6+.

### Candidate D — Browser matrix / ABR E2E program
- **Includes:** Playwright (or similar) Chrome MSE + Safari native for resume, quality, renew.
- **User impact:** Confidence, not new capability.
- **Why not now:** Expensive; does not close M-83-*; keep as optional validation of A’s lesson-switch fix, not the phase centerpiece.

### Candidate E — Abuse / rate-limit hardening (Phase 7 M4)
- **Why not now:** Explicit Production-oriented gate historically; Dev already has fail-closed Nest buckets when Redis required in prod mode.

**Ranking by practical value:** **A ≫ C ≈ B > D > E** for the next Development increment.

**Why A wins:** Highest learner-facing reliability return per unit risk; closes debt repeatedly deferred by 8.2–8.4; small surface; no Production/infra; enables later analytics/review UI on a stable continuity base.

---

## 6. Proposed Phase 8.5 scope

### Objective
Make DX VOD **session and progress continuity correct under concurrent tabs, fast lesson switching, and create/cancel races**, with measurable tests — without opening new product platforms or Production infrastructure.

### Included work
1. **M-83-1:** Catch unique violations on first progress create → re-read → `409 revision_conflict` (or equivalent safe conflict DTO).
2. **M-83-3:** Final flush on unmount/lesson switch using a **frozen binding** `{courseId, lessonId, sessionId, position}` captured while ready — do not depend on live `sessionId` that may already be null.
3. **M-83-4:** On successful create HTTP, always obtain `sessionId` (parse body) before honor-cancel; revoke if generation cancelled/stale.
4. **Tests:** Integration/unit proving (1)–(3); strengthen beyond boolean M-82-1 contract.
5. **Opportunistic:** L-84-1 clear `lastFailure` on healthy recovery; L-84-2 label disambiguation if trivial; L-84-4 safer auth classify if evidence-based; fix I-84-4 brittle key assertion.
6. **Docs:** Implementation report + independent audit readiness (same pattern as 8.1–8.4).

### Explicit exclusions
- Analytics / watch-time dashboards / gamification
- Review player UI product surface
- MinIO activation, storage redesign, legacy media migration
- Production Nginx/DNS/CDN/DRM/MinIO/deploy
- Changing completion threshold or resume semantics (unless a concrete bug requires a migration-safe tweak — none identified as mandatory)
- Full ABR multi-device E2E program
- Per-session Production rate-limit redesign (Phase 7 M4)
- SpotPlayer feature changes
- Phase 8.6+ work

### Dependencies
- Phase 8.3 progress schema and APIs remain as-is
- Phase 8.1 renew / Redis vault unchanged
- Phase 8.2 BFF media path unchanged
- Phase 8.4 ABR/quality behavior preserved (no intentional playback policy change)

### Expected source areas
- `apps/api/src/vod/progress/playback-progress.service.ts` (+ specs)
- `apps/web/lib/vod/use-dx-vod-session.ts` (+ lifecycle tests)
- `apps/web/lib/vod/use-playback-progress.ts` and/or `dx-vod-player.tsx`
- Optionally `attach-hls-player.ts` / `hls-quality.ts` for opportunistic Lows
- `apps/api/src/vod/delivery/vod-delivery.m3-e2e.spec.ts` (assertion hygiene only)

### Security boundaries (must preserve)
- Progress remains **convenience**, not entitlement proof
- Session tokens stay server-side (BFF Redis); never browser storage
- No insecure media URL fallback
- Cross-user / cross-session denial unchanged
- AES-128 remains content encryption, **not** DRM; no screen-recording claims

### Migration requirements
- **None expected.** Fixes are application/lifecycle/test-level.
- If OWNER later expands scope to schema changes, require a separate migration approval — **not** part of the default 8.5 charter.

### Compatibility requirements
- SITE_PROGRESSIVE and SpotPlayer paths must keep working (regression smoke)
- Existing progress DTOs / revision protocol remain backward compatible
- Manual quality / ABR behavior from 8.4 must not regress

---

## 7. Acceptance criteria

### Functional correctness
- Concurrent first progress creates never 500 on unique race; loser gets conflict/current DTO.
- Lesson switch / player unmount persists last known position for the **departing** lesson binding.
- Create→cancel before adopt always attempts revoke when Nest create succeeded (sessionId known).
- Resume/completion thresholds unchanged unless separately approved.

### Security
- No new token/key exposure paths.
- Revoke targeting remains session-specific (no blanket revoke).
- Authz on progress/delivery/session unchanged or stricter.

### Reliability
- Orphan ACTIVE window after cancel is closed for the pre-JSON case (M-83-4).
- Multi-tab first-write is deterministic (conflict, not crash).
- Opportunistic diag improvements do not alter retry security fail-closed behavior.

### Regression testing
- Existing web VOD suites + API progress/session/delivery smoke green.
- SITE_PROGRESSIVE / SpotPlayer smoke unchanged or explicitly waived with evidence.

### Failure handling
- Progress save failures remain soft for playback.
- Revoke on orphan path remains best-effort with keepalive where applicable; failures logged safely (no secrets).

### User experience
- Learners do not lose meaningful resume position on normal lesson navigation.
- Quality selector / ABR behavior remains usable; native honesty preserved.

---

## 8. Test strategy

| Layer | Required for Phase 8.5 |
|---|---|
| **Unit** | Progress create `P2002` → conflict mapping; frozen-binding persist helper; create/cancel ordering (fetch mock); optional `lastFailure` clear; label collision |
| **Integration (Nest+DB)** | Parallel first upsert race; revision conflict DTO shape; existing sticky completion regression |
| **Real HTTP** | Existing delivery/session suites as regression; fix flaky key UTF-8 assert |
| **Browser E2E** | **Not required as phase centerpiece.** Optional single smoke: lesson A play → switch to B → reload A resumes near last A position — only if harness exists or OWNER adds tooling budget |
| **Failure injection** | Cancel after `res.ok` before/during JSON; Redis revoke failure still fail-safe (no crash); dual-tab create |

Do **not** require full Safari/Chrome ABR matrix for Development acceptance of continuity fixes.

---

## 9. Risks and rollback

| Risk | Mitigation / rollback |
|---|---|
| Over-aggressive unmount save writes stale position | Freeze binding; Nest session↔lesson match already rejects wrong lesson |
| Double-revoke / revoke after successful adopt | Generation guards; only revoke when cancelled/stale |
| Conflict UX noisy on multi-tab | Prefer 409 with current DTO; client already handles 409 without auto-overwrite |
| Opportunistic ABR/diag changes regress playback | Keep opportunistic fixes isolated; roll back those commits independently |
| Test flake remaining in M3 | Replace UTF-8 regex with byte-length / equality checks |

**Rollback boundary:** Application code + tests only; no DB migration; no Redis schema; no infra. Revert PR restores prior CONDITIONAL PASS behavior.

---

## 10. Owner decision

### Recommended Phase 8.5
**Playback Continuity & Session Hygiene Hardening** (Candidate A).

### Why it should happen next
1. Closes the only remaining **Medium** learner-continuity debt still verified in source after 8.4.  
2. Small, high-leverage surface with **no migration** and low Production coupling.  
3. Makes later analytics / review UI / observability phases build on trustworthy progress and cleaner session slots.  
4. Avoids a cosmetic-only or infra-only phase that leaves M-83-* open for another cycle.

### What must be approved before implementation
- Explicit OWNER authorization to **implement** Phase 8.5 under this charter (this document is **not** implementation approval).
- Confirmation of inclusions: M-83-1 / M-83-3 / M-83-4 required; opportunistic L-84-* / I-84-4 as listed.
- Confirmation of exclusions: analytics, review UI, MinIO/Production, full ABR E2E program.
- Optional: whether a single browser smoke for lesson-switch resume is in-budget.

### Migration required?
**No** for the recommended scope.

---

## 11. Planning evidence — tests executed

| Command | Exit |
|---|---|
| `apps/web` `pnpm vitest run lib/vod/hls-quality.spec.ts lib/vod/session-lifecycle.spec.ts lib/vod/m82-1-orphan-revoke.spec.ts` | **0** (8 tests) |
| `apps/api` `pnpm vitest run src/vod/progress/playback-progress.integration.spec.ts src/vod/progress/playback-progress.rules.spec.ts` | **0** (8 tests) |

Read-only planning; no mutating operations; no source/test/config changes except creation of this document.

---

## 12. Integrity

- **Created:** `docs/security/DX_VOD_PHASE8_5_PLANNING.md`
- **Modified:** none (source, tests, migrations, prior audits untouched)
- **Production:** not touched
- **Phase 8.5 implementation:** not started
- **Phase 8.6+:** not started

**STOP — wait for explicit OWNER implementation authorization.**
