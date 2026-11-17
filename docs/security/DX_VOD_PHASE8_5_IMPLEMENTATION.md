# DX VOD — Phase 8.5 Implementation Report

**Date:** 2026-11-17  
**Mode:** Development-only — Playback Continuity & Session Hygiene Hardening  
**Authorization:** Explicit OWNER approval under `DX_VOD_PHASE8_5_PLANNING.md`  
**Prerequisites:** Phase 8.4 CONDITIONAL PASS  
**Claim:** Evidence-based implementation report for a **separate** independent adversarial audit — **not** self-certified PASS

---

## 1. Executive summary

Phase 8.5 closed the three Medium continuity findings (M-83-1 / M-83-3 / M-83-4) and completed all authorized secondary items (L-84-1 / L-84-2 / L-84-4 / I-84-4).

- Concurrent first progress creates map unique conflicts to `409 revision_conflict` with the winning DTO.
- Lesson-switch / unmount final saves use a frozen departing-lesson binding (Nest session↔lesson validation unchanged).
- Successful playback-session create always parses the body before honouring cancel/stale, then issues a **targeted** revoke.
- No migrations, no Production changes, no Phase 8.6 work.

**Implementation completion ≠ independent acceptance.**

---

## 2. Exact files changed

### Created
| Path | Purpose |
|---|---|
| `apps/web/lib/vod/playback-session-create.ts` | M-83-4 create adopt/revoke helper |
| `apps/web/lib/vod/playback-session-create.spec.ts` | Behavioral cancel/parse/revoke tests |
| `apps/web/lib/vod/progress-write-binding.ts` | Frozen binding type + validation |
| `apps/web/lib/vod/progress-write-binding.spec.ts` | Departing-save identifier contract |
| `apps/api/src/vod/progress/playback-progress.m83-1.spec.ts` | Deterministic P2002 → 409 |
| `docs/security/DX_VOD_PHASE8_5_IMPLEMENTATION.md` | This report |

### Modified
| Path | Purpose |
|---|---|
| `apps/api/src/vod/progress/playback-progress.service.ts` | M-83-1 P2002 handling |
| `apps/api/src/vod/progress/playback-progress.integration.spec.ts` | Parallel first-create race + uniqueness |
| `apps/api/src/vod/delivery/vod-delivery.m3-e2e.spec.ts` | I-84-4 binary key assert |
| `apps/web/lib/vod/use-dx-vod-session.ts` | Wire M-83-4 helper |
| `apps/web/lib/vod/use-playback-progress.ts` | Binding-aware `persist` |
| `apps/web/components/dx-vod-player.tsx` | Frozen binding on progress effect cleanup |
| `apps/web/lib/vod/hls-quality.ts` | L-84-2 labels; L-84-4 HTTP status extract |
| `apps/web/lib/vod/hls-quality.spec.ts` | Secondary coverage |
| `apps/web/lib/vod/attach-hls-player.ts` | L-84-1 clear; L-84-4 networkDetails |
| `apps/web/lib/vod/player-support.spec.ts` | L-84-1 / L-84-4 attach tests |
| `apps/web/lib/vod/m82-1-orphan-revoke.spec.ts` | Point to Phase 8.5 behavioral suite |

---

## 3. M-83-1 — Concurrent first progress creation

**Pre-check:** Confirmed bare `create` without P2002 handling still present.

**Fix:** In `upsertLessonProgress`, wrap first `create` in try/catch. On `Prisma.PrismaClientKnownRequestError` with `code === "P2002"` only: re-read current row and throw existing `revisionConflict` (`409` + `error: "revision_conflict"` + `current` DTO). All other errors rethrow. Unique constraint preserved; no retry loop; winner’s row not overwritten.

**Evidence:**
- Unit: `playback-progress.m83-1.spec.ts` — forced P2002 → 409 with winner position; non-P2002 (`P2003`) rethrows.
- Integration: parallel first writes on a fresh progressive lesson → exactly one progress row; any reject is 409 conflict.

---

## 4. M-83-3 — Preserve final progress on lesson switch / unmount

**Pre-check:** Confirmed `persist` early-returned when live `sessionId` was null.

**Fix:**
1. `ProgressWriteBinding` + `isValidProgressWriteBinding`.
2. `persist(..., { binding })` writes using frozen `courseId` / `lessonId` / `sessionId` / `revision`; skips invalid bindings; does not update live React state when saving a different lesson than the current hook inputs.
3. `DxVodPlayer` progress effect snapshots binding at ready setup and uses a **local revision ref** (updated from successful writes) so cleanup never reads the next lesson’s live revision/`sessionId`.

**Security:** Binding is not authorization. Nest still requires valid session token and session↔lesson↔course↔user match.

**Evidence:** `progress-write-binding.spec.ts` — frozen A identifiers used when live session is null; A session never paired with B lesson ids; invalid binding rejected.

---

## 5. M-83-4 — Pre-JSON orphan session race

**Pre-check:** Confirmed cancel check before `res.json()` on successful create.

**Fix:** Extracted `processPlaybackSessionCreateResponse`:
1. On `!res.ok` → error or stale (no invented revoke).
2. On `res.ok` → **always** `await res.json()` first.
3. If stale/cancelled → targeted `revokeSession(sessionId)` when id is valid (≥8 chars).
4. Unplayable → revoke + unplayable.
5. Current generation → adopt.
6. Revoke failures swallowed inside helper (`safeRevoke`); hook uses `fireRevokePlaybackSession` with `.catch`.

**Evidence:** `playback-session-create.spec.ts` — cancel before JSON resolve; cancel after parse; adopt when current; no revoke on malformed body without id; unplayable revoke; revoke throw does not reject process promise.

---

## 6. Secondary fixes

| ID | Status | Notes |
|---|---|---|
| **L-84-1** | Done | Clear `lastFailure` on `LEVEL_SWITCHED` and video `playing`; retry budgets unchanged |
| **L-84-2** | Done | Duplicate labels disambiguated with bitrate (else width, else `#index`); indexes unchanged |
| **L-84-4** | Done | `extractHlsHttpStatus` reads `response.code` or `networkDetails.status` (XHR/Fetch); no message-substring auth inference |
| **I-84-4** | Done | Assert Buffer length 16 + `equals(aesKey)` only; no UTF-8 regex |
| **L-84-3** | Deferred (authorized accept) | Lifecycle retry counters remain intentional |

---

## 7. Tests executed (actual exit codes)

### Baseline (pre-change smoke)
| Command | Exit |
|---|---|
| web focused lifecycle/quality (8 tests) | **0** |
| api `playback-progress.integration` (6 tests) | **0** |

### Post-change
| Command | Exit | Counts |
|---|---|---|
| `apps/web` `pnpm typecheck` | **0** | |
| `apps/web` `pnpm lint` | **0** | pre-existing img warnings only |
| `apps/web` `pnpm test` | **0** | **14** files / **82** tests |
| `apps/api` `pnpm vitest run src/vod/progress` | **0** | **11** tests |
| `apps/api` focused session + playlist + m3-e2e | **0** | **41** tests |
| `apps/api` `pnpm test` (full) | **0** | **59** files / **266** tests |
| m3 key delivery test ×10 (`-t "master, variant, segment, key"`) | **0** each (`run1`…`run10`) | I-84-4 flake eliminated |

---

## 8. Regression results (8.1–8.4)

| Area | Result |
|---|---|
| Session create/validate/revoke/concurrency | Green (`playback-session.integration`) |
| Renew continuity | Green in full API suite |
| Delivery authz + playlist rewrite | Green |
| M3 HTTP delivery + key bytes | Green (incl. 10× stability loop) |
| BFF HTTP + media integration | Green in web suite |
| HLS ABR/manual/native/auth retry | Green (`player-support`, `hls-quality`) |
| Progress revision / sticky completion | Green |

No intentional changes to renew protocol, BFF media path, ABR config constants, or completion threshold.

---

## 9. SITE_PROGRESSIVE and SpotPlayer

| Path | Evidence |
|---|---|
| SITE_PROGRESSIVE progress | Integration: progressive upsert + M-83-1 race on progressive lesson |
| SpotPlayer | Full API suite includes `spotplayer.*` specs — all green; no SpotPlayer source changes |

---

## 10. Migration confirmation

**None created. None executed.** Schema unique `(userId, lessonId)` unchanged.

---

## 11. Production confirmation

**Untouched.** No Nginx, DNS, CDN, MinIO, DRM, deploy, or Production env changes.

---

## 12. Remaining risks and limitations

1. Parallel first-create on some DBs may serialize (both fulfill) — uniqueness still holds; P2002 path proven by deterministic unit test.
2. Departing save remains best-effort (`keepalive`); transport failure is soft (unchanged product rule).
3. Revoke after cancel remains best-effort; failed revoke can still leave ACTIVE until TTL (same class as prior L-82-1).
4. No real-browser E2E for lesson-switch resume (out of Phase 8.5 charter).
5. L-84-3 lifecycle retry counters intentionally unchanged.
6. Progress is still convenience data — not entitlement proof.

---

## 13. Acceptance statement

This document records **implementation completion** for OWNER review.

**It is not an independent hostile acceptance audit and must not be treated as phase PASS.**

**Do not start Phase 8.6** until OWNER authorizes a separate audit and any follow-on work.

---

## 14. Unresolved mandatory issues

**None.** M-83-1, M-83-3, and M-83-4 are implemented with behavioral tests as required.
