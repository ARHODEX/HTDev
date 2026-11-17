# DX VOD Phase 8.5 — Remediation M-85-R6

**Date:** 2026-11-17  
**Mode:** Development-only implementation  
**Authorization:** OWNER — M-85-R6 only  
**Prior audit:** `DX_VOD_PHASE8_5_FINAL_R3_R4_R5_HOSTILE_AUDIT.md`  
**This document:** Implementation report — **not** independent acceptance

---

## 1. Confirmed root cause

`saveLessonProgress` awaited `fetch` with no settle timeout. A hung PUT left `persistStatus === "saving"` and `savingRef` held until a newer generation finished. Conflict retries could also stack unbounded per-attempt waits. Client abort was never claimed to cancel Nest; timeout is ambiguous commit.

---

## 2. Files changed

| File | Change |
| --- | --- |
| `apps/web/lib/vod/progress-client.ts` | PUT `finish()` timeout; `PROGRESS_PUT_*` / finalize deadline constants; keepalive vs AbortSignal policy |
| `apps/web/lib/vod/progress-continuity.ts` | Shared `deadlineAt` for conflict loop; no blind retry on timeout; `reconcileAfterAmbiguousTimeout`; finalize total budget |
| `apps/web/lib/vod/use-playback-progress.ts` | Ordinary persist passes `fetchOnce` for reconcile; timed GET accepts `timeoutMs` |
| `apps/web/lib/vod/progress-write-generation.ts` | Timeout/deadline → `error` status (never `saved`) |
| `apps/web/lib/vod/progress-client.spec.ts` | R6 PUT timeout/abort/keepalive tests |
| `apps/web/lib/vod/progress-r6.spec.ts` | **New** — deadline, reconcile, generation/status cases |
| `apps/web/lib/vod/progress-continuity.spec.ts` | Expect `timeoutMs` on depart refetch |

---

## 3. Timeout and total-deadline design

| Constant | Value | Role |
| --- | --- | --- |
| `PROGRESS_PUT_TIMEOUT_MS` | **8_000** | Per-attempt PUT settle |
| `PROGRESS_SAVE_TOTAL_DEADLINE_MS` | **10_000** | Wall budget for conflict-retry sequence |
| `PROGRESS_FINALIZE_TOTAL_DEADLINE_MS` | **18_000** | GET refetch (≤8s) + remaining save budget |
| `PROGRESS_GET_TIMEOUT_MS` | 8_000 | Unchanged (R4) |

Each PUT attempt uses `timeoutMs = min(PUT_TIMEOUT, remainingUntilDeadline)`.  
No new attempt starts when `remaining <= 0` → `unresolved: "deadline"`.

---

## 4. Keepalive / abort compatibility

- **Non-keepalive:** `AbortSignal` attached; timeout aborts controller + `finish({ reason: "timeout" })`.
- **Keepalive (departing):** `AbortSignal` **not** attached (browser compatibility). Promise still settles via `finish()` timer. Keepalive flag preserved on the request.
- Aborting/timing out the client **does not** prove Nest discarded the write.

---

## 5. Ambiguous commit and reconciliation

On PUT `reason: "timeout"`:

1. **No blind replay** of the same revision/position.
2. If `fetchOnce` is provided and deadline remains: one bounded GET for frozen course/lesson.
3. Identity validated; server DTO may be returned with `ok: false`, `unresolved: "timeout"` for revision sync.
4. Failed/expired reconcile → `timeout` without fabricating revision 0.
5. Never `ok: true` / never `"saved"` from timeout alone.

---

## 6. Generation / status guarantees

- R3 gate unchanged: only current `progressGen` applies local state/status.
- Timeout/deadline outcomes map to `persistStatus = "error"` via `statusAfterWriteOutcome`.
- `saving` ends when the owning generation settles (success or failure/timeout).
- Late fetch after `finish()` cannot mutate caller result; stale gen cannot paint `"saved"`.
- Cross-lesson apply still suppressed.

---

## 7. Exact worst-case wait bounds

| Path | Worst case |
| --- | --- |
| Single ordinary PUT | **8 s** |
| Conflict sequence (shared deadline) | **10 s** total (not 3×8s) |
| Finalize (unknown load → refetch + save) | **18 s** (`8 + 10`) |
| Finalize known revision → save only | ≤ **10 s** remaining of finalize budget (same absolute deadline) |
| Timeout + reconcile GET | Consumes **remaining** deadline only; no extra unbounded wait |

---

## 8. Behavioral tests and results

Covered in `progress-client.spec.ts` + `progress-r6.spec.ts` (+ continuity regression): hung PUT, reject/resolve races, late resolve after timeout, external abort, keepalive without signal, 409-within-deadline, deadline stops retries, no blind retry, reconcile newer/mismatch/fail, generation vs stale timeout, finalize deadline/reconcile.

**Result:** focused suites PASS (see §9).  
**Not run:** browser/React lifecycle for player UI chrome.

---

## 9. Test commands / counts / exit codes

| Command | Exit | Count | Category |
| --- | --- | --- | --- |
| `cd apps/web && pnpm exec vitest run lib/vod/progress-client.spec.ts lib/vod/progress-r6.spec.ts lib/vod/progress-continuity.spec.ts lib/vod/progress-write-generation.spec.ts lib/vod/progress-write-binding.spec.ts lib/vod/playback-session-create.spec.ts` | **0** | 6 files / **79** | Unit |
| `cd apps/web && pnpm test` | **0** | 18 files / **148** | Unit + mocked BFF integration |
| `cd apps/web && pnpm typecheck` | **0** (after spec typing fix) | — | Static |
| `cd apps/web && pnpm lint` | **0** | — | **2 pre-existing** dashboard `<img>` warnings |
| `cd apps/api && pnpm exec vitest run src/vod/progress … SpotPlayer/provider` | **0** | 7 files / **24** | Unit + DB integration |

---

## 10. Remaining limitations

1. Keepalive departing PUT cannot be aborted via signal; only client promise settles.  
2. Timed-out request may still complete on Nest; UI shows error (honest non-success), not “maybe saved”.  
3. No browser E2E for unload + keepalive + timeout interaction.  
4. Periodic “saved” label behavior unchanged aside from timeout → error.

---

## 11. Scope confirmation

- **No** schema/Prisma/migrations.  
- **No** Production / infra / Nginx / DNS / MinIO / CDN / DRM.  
- **No** Phase 8.6.  
- R3/R4/R5 semantics preserved; Nest revision contract unchanged.

---

## 12. Non-acceptance

This is an **implementation report**. Passing tests do **not** constitute independent hostile acceptance of M-85-R6.

**Stop.**
