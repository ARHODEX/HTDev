# Wave 14 Checkpoint — Performance, Data Correctness & Reliability

**Branch / worktree:** `feat/admin-v2-wave-14-performance-reliability`  
**Path:** `/Users/dn/Desktop/htdev-admin-v2-wave-14-performance-reliability`  
**Baseline (Wave 13 tip):** `dce364d140c0f9817178ced019bf7fe534ba903e`  
**Isolated DB:** `zharfa_wave14_test`  
**No push / no Production migration / Wave 13 `:3031`/`:4031` untouched**

## 1. Measurement-first inventory (baseline bottlenecks)

| Hotspot | Evidence |
| --- | --- |
| Categories / coupons / paths `take: 500` | Silent truncation; wrong totals beyond 500 |
| Customer spend sort: load ≤500 then JS sort | Global ranking incorrect past 500; UI warning |
| RBAC `resolveSnapshot` per `hasPermission` | Repeated membership joins on same request |
| Order PAID aggregation | EXPLAIN used `Order_status_idx`; Nested Loop under LIKE |

## 2. Implemented optimizations

1. **DB-backed customer lifetime-spend sort** — MATERIALIZED CTEs + `set_config('enable_nestloop','off',true)` for Hash Join; live PAID `SUM`/`COUNT` (no cached financial totals).
2. **Real pagination** for categories, coupons, learning paths (`items/total/page/pageSize/totalPages`, pageSize ≤100, deterministic tie-break on `id`).
3. **Additive index** `Order_status_userId_idx` (`@@index([status, userId])`).
4. **Request-scoped RBAC ALS memo** — per-request `Map` keyed by `userId:role`; never cross-request; revocation on next HTTP request.
5. **Web** — removed 500-cap notices; list pages use `AdminPagination`; course editors use `fetchAllAdminCategories`.
6. **Worker contract tests** — BullMQ retry/idempotency duplicate `jobId` coalescing (mocked; no SpotPlayer mutations).

## 3. Before / after (measured on `zharfa_wave14_test`, 600 users)

Source: `/tmp/w14-perf-bench.json` (scripts/wave14-perf-bench.mjs)

| Metric | Wave 9 capped approx (incorrect) | Wave 14 SQL spend sort (correct) |
| --- | --- | --- |
| p50 ms | 56.37 | **48.74** |
| p95 ms | 543.64 | **116.38** |
| Correct beyond 500 | NO | **YES** |
| EXPLAIN | N/A (app memory) | Hash Join; **Execution Time ~9.6 ms** |

Catalog page (520 rows, pageSize 50): categories p50 ~24 ms; coupons p50 ~25 ms.

### Load tests (SQL mixed ops, isolated DB)

| Profile | Concurrency | Throughput | Errors | p50 / p95 (ms) |
| --- | --- | --- | --- | --- |
| Light | 4 | 43.3 ops/s | 0 | 3.8 / 425.8 |
| Moderate | 8 | 21.9 ops/s | 0 | 61.7 / 896.8 |
| Higher safe | 16 | 24.8 ops/s | 0 | 200.0 / 1698.4 |

## 4. Correctness (>500)

`WAVE14_PERF_INTEGRATION=1` → `pagination-correctness.wave14.integration.spec.ts` — **4/4 PASS**  
Richest of 520 seeded users sorts first (`520_000` Toman); category/coupon/path totals ≥520 with deep pages.

## 5. Security / RBAC regression

| Suite | Result |
| --- | --- |
| RBAC flag ON (`admin-rbac/` + endpoint coverage + field security) | **225 PASS** |
| ALS memo + revocation next request | **4 PASS** |
| Wave A entitlement (`zharfa_wave_a_test`) | **11 PASS** |
| Worker queue reliability mock | **2 PASS** |

OWNER bypass, deny-by-default, refund≠update, publish≠write preserved.

## 6. Verification matrix

| Check | Result |
| --- | --- |
| Prisma validate / generate | PASS |
| Migration `20261124170000_wave14_order_spend_index` on wave14_test | PASS |
| API / Web / Worker typecheck | PASS |
| Web production build | PASS |
| Wave 13 visual browser evidence | **Still OPEN** (unchanged) |

## 7. Remaining limitations

- OFFSET pagination on very deep pages remains O(offset); keyset not required by current admin UI.
- Spend sort still aggregates matching users per request (correct, not a cached ledger).
- Dashboard / Signal Rail aggregation not rewritten this wave (no measured regression suite beyond inventory).
- Live HTTP API latency under Nest not separately load-tested (SQL-level load used to avoid touching Wave 13 servers).

## 8. GO / NO-GO

| Target | Verdict |
| --- | --- |
| **Staging** | **CONDITIONAL GO** — after staging migrate of additive index + smoke of customer spend sort & catalog pages |
| **Production** | **NO-GO** — no push, no Production migration, Wave 13 authenticated visual still OPEN |

## 9. Changed surfaces (summary)

- `apps/api/src/admin/admin.service.ts` — spend sort + paginated catalogs  
- `apps/api/src/admin/admin.controller.ts` + `dto/admin.dto.ts`  
- `apps/api/src/admin-rbac/*` ALS + wave14 DB allowlist  
- `apps/api/src/main.ts` — ALS middleware  
- `packages/database/prisma/schema.prisma` + migration  
- `apps/web/lib/admin.ts` + categories/coupons/paths/customers/courses pages  
- Specs + `scripts/wave14-perf-bench.mjs` + `scripts/wave14-load-test.mjs`  
- `docs/admin-v2/WAVE_14_CHECKPOINT.md`
