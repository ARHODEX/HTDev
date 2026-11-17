# DX VOD — Phase 8.5 Remediation (M-85-A / M-85-B)

**Date:** 2026-11-17  
**Mode:** Development-only — OWNER-authorized limited remediation  
**Authorization:** Explicit OWNER approval for **only** M-85-A and M-85-B  
**Prior audit:** `DX_VOD_PHASE8_5_FINAL_HOSTILE_AUDIT.md` (CONDITIONAL PASS)  
**Claim:** Implementation remediation report — **not** independent acceptance

---

## 1. Executive summary

Closed the two Medium residuals from the Phase 8.5 hostile audit:

| ID | Fix |
|---|---|
| **M-85-A** | Final adoption fence after create helper returns: stale `ready` → targeted revoke + ignore; never `setState` adopt/error/unplayable when stale |
| **M-85-B** | Do not freeze progress binding until progress GET settles (`progressReady`); player persist effect waits on `progressReady` so departing revision is current |

No schema/migration, no Production, no Phase 8.6, no redesign beyond these two fences.

---

## 2. Files changed

| Path | Change |
|---|---|
| `apps/web/lib/vod/playback-session-create.ts` | Added `decideCreateOutcomeAdoption` |
| `apps/web/lib/vod/use-dx-vod-session.ts` | Wire adoption fence after `processPlaybackSessionCreateResponse` |
| `apps/web/lib/vod/progress-write-binding.ts` | Added `freezeProgressWriteBinding` (requires `progressReady`) |
| `apps/web/lib/vod/use-playback-progress.ts` | `progressReady` state; `snapshotBinding` uses freeze helper |
| `apps/web/components/dx-vod-player.tsx` | Persist effect gated on `progressReady` |
| `apps/web/lib/vod/playback-session-create.spec.ts` | M-85-A behavioral cases |
| `apps/web/lib/vod/progress-write-binding.spec.ts` | M-85-B freeze/revision cases |
| `docs/security/DX_VOD_PHASE8_5_REMEDIATION_M85AB.md` | This report |

---

## 3. M-85-A implementation

**Problem:** Helper could return `ready` after its internal stale check, then cleanup flip `cancelled` / generation before the hook adopted — stale session entered React state without revoke.

**Fix:** `decideCreateOutcomeAdoption({ outcome, isStale, revokeSession })`:

- `stale` outcome → ignore  
- If `isStale()` after helper return and outcome is `ready` → **revoke that sessionId**, ignore  
- Stale `error` / `unplayable` → ignore (no adopt/surface; unplayable already revoked in process helper)  
- Current → adopt / surface-error / surface-unplayable  

Hook applies `setState` only from this decision.

**Tests:** adopt when current; revoke+ignore when ready became stale; ignore stale error without inventing revoke; surface when current.

---

## 4. M-85-B implementation

**Problem:** Persist effect froze binding at session-ready with `revisionRef` often still `0` while progress GET in flight → fast unmount PUT revision 0 vs N → 409 → lost position.

**Fix:**

1. `progressReady` becomes true only after first progress GET for the lesson settles (success or soft-fail).  
2. `freezeProgressWriteBinding` / `snapshotBinding` return `null` until `progressReady`.  
3. `DxVodPlayer` progress persist effect requires `progressReady` before capturing `frozenBase`.

Departing cleanup still uses frozen course/lesson/session + local revision updates from successful/409 writes.

**Tests:** freeze returns null when `!progressReady`; freeze with revision 5 when ready; departing save payload uses loaded revision 5 not 0.

---

## 5. Tests and exit codes

| Command | Exit | Counts |
|---|---|---|
| web focused (create/binding/hls/player-support) | **0** | 39 tests |
| `apps/web` `pnpm typecheck` | **0** | |
| `apps/web` `pnpm test` | **0** | 14 files / **88** tests |
| api `src/vod/progress` + session integration | **0** | 20 tests |

---

## 6. Confirmations

- **Migration:** none created or executed  
- **Production / Nginx / DNS / MinIO / CDN:** untouched  
- **Phase 8.1–8.5 redesign:** not performed (fence-only)  
- **Phase 8.6:** not started  
- **Independent audit:** not performed by implementer  

---

## 7. Remaining limitations

1. No React Testing Library / browser E2E for hook Strict Mode timing (pure helpers cover the race contracts).  
2. If user leaves **before** `progressReady`, persist effect never armed — no departing freeze for that brief window (no prior progress write path was reliable there either; playback may not have started).  
3. Revoke remains best-effort (transport failure soft).  
4. Prior CONDITIONAL PASS residuals outside M-85-A/B (e.g. L-85-1 diag breadth, L-84-3 retry counters) unchanged.

---

## 8. Stop

Remediation complete for the authorized scope only.

**Await OWNER authorization of a separate independent final audit.**  
Do not self-PASS. Do not start Phase 8.6.
