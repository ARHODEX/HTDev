# DX VOD — Phase 7 M3 Real HTTP E2E Verification Report

**Date:** 2026-11-16  
**Authorization:** M3 test strengthening only (Phase 7 Dev conditional acceptance)  
**Phase 8 / Production / Nginx / MinIO / Player:** Not touched  

---

## Verdict

M3 residual is **closed for the Development gate** with a genuine Nest HTTP E2E suite that uses **real `AuthGuard`**, **real `SessionService`**, **real `VodDeliveryService`**, and real entitlement/session validation on the wire.

Mock-based `vod-delivery.http.spec.ts` was **removed** so it cannot provide false confidence.

---

## 1. Architecture and test setup

| Piece | Detail |
|-------|--------|
| Module | `VodDeliveryE2EModule` → `PrismaModule` + `ObjectStorageModule` + `IdentityModule` + `VodModule` |
| App | `Test.createTestingModule({ imports: [VodDeliveryE2EModule] }).createNestApplication()` |
| Guards | Production `AuthGuard` + `RateLimitStubGuard` (not overridden) |
| Auth | Real user `Session` rows via `SessionService.createSession`; requests use `X-Session-Token` |
| Playback | Real `PlaybackSessionService.createSession` / `revokeSession` |
| Delivery | Real controllers + `VodDeliveryService` + authz/entitlement/key path |
| Metadata | Vitest uses `unplugin-swc` with `decoratorMetadata: true` so Nest DI works |
| Suite file | `apps/api/src/vod/delivery/vod-delivery.m3-e2e.spec.ts` |

DI assertions in `beforeAll`: `AuthGuard`, `SessionService`, `PlaybackSessionService`, `VodDeliveryService`, `LocalObjectStorage` are real class instances.

---

## 2. Real vs substituted dependencies

| Dependency | Status |
|------------|--------|
| `AuthGuard` | **Real** |
| `SessionService` / Prisma `Session` | **Real** |
| `RateLimitStubGuard` | **Real** (dev memory path; `NODE_ENV=test`) |
| `VodDeliveryService` + delivery/key authz | **Real** |
| `VodEntitlementService` / `PlaybackSessionService` | **Real** |
| Controllers / routing | **Real** |
| `LocalObjectStorage` | **Real** implementation |
| Storage roots | **Substituted env only**: `VIDEO_*_ROOT` → isolated temp dir for fixture isolation (same adapter, real path checks) |
| `VOD_CONTENT_KEY_SECRET` | Test-only secret for wrap/unwrap fixtures |
| Filesystem/MinIO | MinIO not used; local adapter only |

No AuthGuard bypass. No VodDeliveryService mock.

---

## 3. Scenario coverage matrix

| # | Scenario | Exercised how | Result |
|---|----------|---------------|--------|
| 1.1 | Missing user session | HTTP GET media | 401 |
| 1.2 | Invalid user session | HTTP | 401 |
| 1.3 | Missing playback token | HTTP | 401 |
| 1.4 | Invalid playback token | HTTP | 401 |
| 1.5 | Expired playback session | HTTP after DB expire | 403 |
| 1.6 | Revoked playback session | HTTP after revoke | 403 |
| 1.7 | Other user’s playback session | HTTP | 403 |
| 2.1 | Valid student + approved asset | HTTP master | 200 + student URLs |
| 2.2 | Unpaid PAID course | Session create (no valid session exists) | Denied |
| 2.3 | Refunded after session create | HTTP master after refund | 403 |
| 2.4 | Other user’s order | Session create | Denied |
| 2.5 | Order for another course | Session create | Denied |
| 2.6 | Unpublished lesson/course | HTTP after status change | 404 |
| 2.7 | Asset no longer approved | HTTP | 403 |
| 2.8 | READY_FOR_REVIEW for student | Session create | Denied |
| 3.1 | OWNER review route only | HTTP review 200 / student 403; review URLs only | Pass |
| 3.2 | Assigned INSTRUCTOR review | HTTP same pattern | Pass |
| 3.3 | Student on review route | HTTP | 403 |
| 3.4 | Unassigned instructor | Session create | Denied |
| 4.1 | Master / variant / segment / key | Real HTTP | 200; types; no-store; 16-byte key; segment bytes |
| 4.2 | Wrong keyId | HTTP | 404 |
| 5.1 | Revoke after playlist → key/seg deny | HTTP | 403 |
| 5.2 | Cross-session token | HTTP | 401 |
| 5.3 | Bad filenames | HTTP | 400/404 |
| 5.4 | Internal delivery-auth absent | HTTP | 404 |

**Honesty notes**

- Scenarios that **cannot** produce a valid student playback session (unpaid, foreign order, wrong course, READY_FOR_REVIEW, unassigned instructor) are proven at **session creation** (real service used by the product), then there is no legitimate token to call delivery with. Refund / unpublish / demote / revoke prove **post-session HTTP denial**.
- “Review token against student route” is covered by OWNER and INSTRUCTOR HTTP cases.

---

## 4. Exact commands and results

```bash
cd apps/api && pnpm exec vitest run src/vod/delivery/vod-delivery.m3-e2e.spec.ts --reporter=verbose
# Test Files 1 passed | Tests 26 passed (26)

cd apps/api && pnpm exec vitest run src/vod/delivery
# Test Files 6 passed | Tests 56 passed (56)

cd apps/api && pnpm exec vitest run src/vod/session src/vod/entitlement src/vod/storage
# Test Files 5 passed | Tests 26 passed (26)

cd apps/api && pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

cd apps/api && pnpm run lint
# stub: "lint: pending eslint setup"
```

---

## 5. Remaining gaps

1. Full `AppModule` (admin/commerce SMS) is not booted — slim `VodDeliveryE2EModule` only. Security path for delivery is included.  
2. Cookie-based auth path not separately asserted (header `X-Session-Token` uses the same `AuthGuard` extractor).  
3. M2/M4/M5/M6 Production deferrals unchanged.  
4. Unpaid/foreign-order cases are not “orphan delivery HTTP” (by design no session is issued).

---

## 6. Changed files

| Path | Change |
|------|--------|
| `apps/api/src/vod/delivery/vod-delivery.m3-e2e.spec.ts` | **Added** — real HTTP E2E |
| `apps/api/src/vod/delivery/vod-delivery.e2e-module.ts` | **Added** — slim Nest module |
| `apps/api/src/vod/delivery/vod-delivery.http.spec.ts` | **Removed** — mocked AuthGuard/service suite |
| `apps/api/vitest.config.ts` | SWC decorator metadata for Nest DI |
| `apps/api/package.json` / lockfile | `unplugin-swc`, `@swc/core` (prior `@nestjs/testing`, `supertest`) |
| `docs/security/DX_VOD_PHASE7_M3_HTTP_E2E_REPORT.md` | This report |

No production authorization logic weakened. No player/SpotPlayer/migration/Nginx/MinIO/Phase 8 code.

---

## 7. Confirmation

- Phase 8 / Player: **not started**  
- Production deploy/migrate/Nginx/MinIO: **untouched**  
- SpotPlayer / legacy lessons / `playbackProvider` / `activeVideoAssetId`: **untouched**  

**STOP** — await separate OWNER authorization for Phase 8.
