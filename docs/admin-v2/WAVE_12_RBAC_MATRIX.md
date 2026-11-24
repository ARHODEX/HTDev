# Wave 12 — RBAC Permission Test Matrix (Acceptance)

**Source of truth for IDs:** `apps/api/src/admin-rbac/permission-catalog.ts`  
**HTTP harness:** `apps/api/src/admin-rbac/admin-rbac.http.integration.spec.ts`  
**DB:** `zharfa_wave12_test` · `WAVE11_RBAC_INTEGRATION=1` · `ADMIN_RBAC_V1=true|false`

## Principals

| Alias | Identity | Membership | Notable grants |
| --- | --- | --- | --- |
| owner | `UserRole.OWNER` | none | implicit all |
| student / instructor | STUDENT / INSTRUCTOR | none | none |
| empty | STUDENT | ACTIVE, zero perms | self `/admin/me/permissions` only |
| readonly | STAFF | courses.read (+ limited) | catalog read |
| finance | STAFF | orders.read, orders.refund, transactions, instructor finance/withdrawals | refund path |
| updater | STAFF | orders.update (no refund) | non-refund status |
| content | STAFF | courses.write, articles.write (no publish) | drafts |
| publisher | STAFF | write + publish | publication |
| support | STAFF | customers / tickets domain | support |
| reviewer | STAFF | vod.migration.read/review, spotplayer.read | no cutover |
| operator | STAFF | cutover/rollback, spotplayer.retry/reconcile | no settings |
| escalator | STAFF | staff/roles/purge keys without OWNER | mutations blocked |

## Matrix (observed)

| Scenario | Expected | Observed |
| --- | --- | --- |
| OWNER + flag undefined/false/true → courses + me/permissions | 200 + isOwner | PASS |
| student/instructor/empty/readonly + flag false → me/permissions | 404 | PASS |
| student/instructor + flag true → courses | 404 | PASS |
| anonymous → courses | 404 | PASS |
| empty membership → courses | 403 | PASS |
| readonly → courses OK; staff denied | 200 / 403 | PASS |
| finance → transactions OK; articles denied | 200 / 403 | PASS |
| content → articles OK; transactions denied | 200 / 403 | PASS |
| support → customers OK; revenue analytics denied | 200 / 403 | PASS |
| unclassified OwnerGuard route | STAFF 403 code `ADMIN_ENDPOINT_UNCLASSIFIED`; OWNER 200 | PASS |
| readonly/updater PATCH order REFUNDED | 403; DB stays PAID | PASS |
| finance PATCH REFUNDED | 200; enrollment.revokedAt set; RefundAccessEvent | PASS |
| updater PATCH → PAID | 403; OWNER 200 | PASS |
| content publish course/article | 403; publisher 200 | PASS |
| SpotPlayer read vs retry vs config | enforced | PASS |
| migration review vs cutover/rollback | enforced | PASS |
| retention purge with purge key on STAFF | 403 OWNER_ONLY; service not called | PASS |
| STAFF roles/staff POST | 403 | PASS |
| disable membership / bump version | next request denied; version increments | PASS |
| privilege grant of unheld / ownerGrantOnly | Forbidden | PASS (service + HTTP) |

## Endpoint inventory reconciliation

- Documented: **152** Nest administrative endpoints (`WAVE_11_ENDPOINT_COVERAGE.md`)
- Spec: `admin-endpoint-coverage.spec.ts` (**155** assertions including class/method metadata)
- Fail-closed: any OwnerGuard handler without `@RequireAdminPermissions` / `@AdminAnyMember` / `@AdminOwnerOnly` denies STAFF when RBAC on

## Web / BFF

| Check | Result |
| --- | --- |
| ≥54 `/admin/**/page.tsx` call `requireAdminPage` | PASS |
| Unknown path denied for STAFF | PASS |
| Flag off denies STAFF before Nest fetch | PASS |
| BFF uploads/cache require permission | PASS |
| Sidebar filters via `canAccessAdminPath` | Implemented (shell) |
