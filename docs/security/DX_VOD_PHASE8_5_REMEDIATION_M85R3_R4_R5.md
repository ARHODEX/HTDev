# DX VOD Phase 8.5 — Remediation M-85-R3 / R4 / R5

**Date:** 2026-11-17  
**Mode:** Implementation only / Development only  
**Authorization:** OWNER — narrow remediation of three findings  
**Prior verdict:** CONDITIONAL PASS (`DX_VOD_PHASE8_5_FINAL_M85BR1_R2_HOSTILE_AUDIT.md`)  
**This document:** Implementation report — **not** independent acceptance

---

## 1. Executive summary

Implemented three authorized fixes:

| Finding | Fix |
| --- | --- |
| **M-85-R3** | Finalize participates in the same `progressGenRef` ownership gate as periodic/pause writes; stale responses cannot regress local revision, saved position, or persist status. |
| **M-85-R4** | Progress GET uses a finite **8s** timeout that always settles the caller (even if `fetch` ignores abort); timeout ≠ revision 0; bounded retries retained; depart refetch uses the same timed fetch. |
| **M-85-R5** | Hook exposes `persistStatus`; player renders accessible Persian status (loading / saving / saved / unavailable / error). “Saved” only after an accepted write applied by the current generation. |

No schema, migration, Production, infra, or Phase 8.6 work.

---

## 2. Verified root causes (source, pre-change)

### M-85-R3
`persistInternal` finalize branch awaited `finalizeDepartingProgress` and applied local state **without** `++progressGenRef`. Ordinary writes used the generation gate. A late periodic success could apply after finalize and regress `revisionRef` / `lastSavedPositionRef`.

### M-85-R4
`fetchLessonProgress` had no timeout. A hung `fetch` left `loadPhase=pending` forever → mid-session PUT never armed. Depart refetch could also hang.

### M-85-R5
`loadError` / unresolved outcomes existed on the hook but `DxVodPlayer` never rendered them (console only).

---

## 3. Files changed

| File | Reason |
| --- | --- |
| `apps/web/lib/vod/progress-write-generation.ts` | **New** — generation gate + status mapping helpers |
| `apps/web/lib/vod/progress-write-generation.spec.ts` | **New** — R3/R5 adversarial unit tests |
| `apps/web/lib/vod/progress-client.ts` | Settling timeout + reasons; save try/catch |
| `apps/web/lib/vod/progress-client.spec.ts` | **New** — R4 timeout / ambiguity tests |
| `apps/web/lib/vod/progress-continuity.ts` | FetchFn reasons include timeout/aborted |
| `apps/web/lib/vod/progress-continuity.spec.ts` | Extra R4 recovery / isolation cases |
| `apps/web/lib/vod/use-playback-progress.ts` | Unified gen gate for finalize; timed fetch; `persistStatus` |
| `apps/web/components/dx-vod-player.tsx` | Render persist status |
| `apps/web/app/globals.css` | Minimal `.dx-vod-player__persist` styles |

---

## 4. Behavior before / after

### R3
| Before | After |
| --- | --- |
| Finalize bypassed generation | Finalize takes `writeGen = ++progressGenRef` |
| Late older success could regress local state | `shouldApplyWriteOutcome` blocks stale apply |
| Cross-lesson finalize could touch live status | Status/refs update only when binding matches live lesson |

### R4
| Before | After |
| --- | --- |
| Hung GET never settled | Timeout finishes promise as `{ ok:false, reason:"timeout" }` |
| Timeout absent | Default `PROGRESS_GET_TIMEOUT_MS = 8000` |
| Depart refetch unbounded | Same timed fetch |
| Failure could be confused with empty | Still never fabricates rev 0 |

### R5
| Before | After |
| --- | --- |
| No UI for persist health | Accessible `role=status` / `alert` line |
| “Saved” impossible to assert honestly | Only after current-gen accepted write |

---

## 5. State and concurrency model

- **Load generation** (`generationRef`): lesson/enable scoped; drops late GET.
- **Write generation** (`progressGenRef`): every write including finalize; only current gen applies revision, `lastSavedPosition`, `progress`, and `persistStatus`.
- **Load phases:** `pending` → `known` | `unknown` (unchanged semantics).
- **Persist status:** `loading` → `idle` | `unavailable`; writes → `saving` → `saved` | `error`.
- Cross-lesson responses: generation may mark applied for return value, but **must not** mutate live lesson refs/status.

Nest optimistic concurrency and bounded 409 retry unchanged.

---

## 6. Timeout / retry policy

| Parameter | Value |
| --- | --- |
| GET timeout | **8000 ms** (`PROGRESS_GET_TIMEOUT_MS`) |
| Load retries | max **2** retries after first attempt (`PROGRESS_LOAD_MAX_RETRIES`), 250 ms delay |
| Conflict retries | max **2** (`PROGRESS_CONFLICT_MAX_RETRIES`) |
| Timeout settlement | Internal `finish()` resolves even if underlying fetch never rejects |
| Abort cleanup | Clears timer; removes external abort listener |
| Depart refetch | `timedFetchLessonProgress` (same 8s bound) |
| Unknown after exhaust | `persistStatus=unavailable`; no PUT until known/refetch |

---

## 7. User-visible status behavior

Persian labels (`PROGRESS_PERSIST_STATUS_LABEL`):

| Status | Label |
| --- | --- |
| loading | در حال بارگذاری پیشرفت… |
| unavailable | پیشرفت در دسترس نیست — پخش ادامه دارد |
| saving | در حال ذخیرهٔ پیشرفت… |
| saved | پیشرفت ذخیره شد |
| error | پیشرفت ذخیره نشد — دوباره تلاش کنید |
| idle | (hidden — no chrome noise) |

Rules enforced: never “saved” on dispatch alone; stale gen cannot flip status; playback not blocked; no tokens/raw errors exposed.

---

## 8. Adversarial tests and results

| Area | Coverage | Result |
| --- | --- | --- |
| R3 older success after finalize | `progress-write-generation.spec.ts` | PASS |
| R3 older failure/409 after finalize | same | PASS |
| R3 newer fail vs older success | same | PASS |
| R3 overlapping gens | same | PASS |
| R4 hung GET settles timeout | `progress-client.spec.ts` + fake timers | PASS |
| R4 late resolve after timeout | same | PASS |
| R4 HTTP 500 ≠ success | same | PASS |
| R4 empty DTO rev 0 ok | same | PASS |
| R4 external abort | same | PASS |
| R4 timeout→retry / depart fail / A≠B | `progress-continuity.spec.ts` | PASS |
| R4 out-of-order gen abort | same | PASS |
| R5 status mapping / labels | `progress-write-generation.spec.ts` | PASS |
| Prior R1/R2 / 409 matrix | continuity + binding | PASS |

**Not available:** React Testing Library / browser E2E for `DxVodPlayer` (vitest `include: lib/**/*.spec.ts` only). Player wiring inspected in source; status helpers unit-tested. This is **not** browser lifecycle proof.

---

## 9. Test command / exit-code table

| Command | Exit | Count | Category |
| --- | --- | --- | --- |
| `cd apps/web && pnpm exec vitest run lib/vod/progress-client.spec.ts lib/vod/progress-write-generation.spec.ts lib/vod/progress-continuity.spec.ts lib/vod/progress-write-binding.spec.ts` | **0** | 4 files / **45** tests | Unit (mocked fetch / deferred) |
| `cd apps/web && pnpm test` | **0** | 17 files / **127** tests | Unit + mocked BFF integration |
| `cd apps/web && pnpm typecheck` | **0** | — | Static only |
| `cd apps/web && pnpm lint` | **0** | — | **2 pre-existing `@next/next/no-img-element` warnings** on dashboard (not clean of warnings) |
| `cd apps/api && pnpm exec vitest run src/vod/progress src/spotplayer/... src/vod/playback-provider.spec.ts` | **0** | 7 files / **24** tests | Unit + DB integration (progress) |

---

## 10. Remaining limitations and known risks

1. No React/browser lifecycle tests for Strict Mode double finalize or unload keepalive.  
2. Periodic “saved” label can appear every ~15s after successful periodic PUT (infrequent; idle hides baseline).  
3. `conflict_preserved` surfaces as **error** (client write not accepted) even when server kept a newer position — honest for the client attempt.  
4. Ambiguous network after possible server commit still reported as failure (`status: 0`), never success.  
5. Entire VOD stack may still be untracked relative to Git HEAD — out of scope to commit.

---

## 11. Scope confirmation

- **No** database schema or Prisma changes.  
- **No** migrations.  
- **No** Production / deployment / Nginx / DNS / MinIO / CDN / DRM / storage work.  
- **No** Phase 8.6.  
- **No** session creation/renewal/entitlement/HLS architecture rework.  
- SITE_PROGRESSIVE / SpotPlayer untouched except regression test runs.  
- Unrelated dirty/untracked files not modified (except authorized CSS for player persist chrome).

---

## 12. Explicit non-acceptance statement

This is an **implementation report**. Passing tests do **not** constitute independent hostile acceptance of M-85-R3 / R4 / R5. Next acceptance belongs to OWNER and a separate audit.

**Stop.**
