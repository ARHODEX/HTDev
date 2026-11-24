# Wave 12 Checkpoint — Final Security Acceptance & Staging Readiness

**Branch / worktree:** `feat/admin-v2-wave-12-security-acceptance`  
**Path:** `/Users/dn/Desktop/htdev-admin-v2-wave-12-security-acceptance`  
**Baseline:** `c8f5cd2` (Wave 11 RBAC)  
**Acceptance DB:** `zharfa_wave12_test` (isolated; no Production migrate)

## Scope

Cross-module security, functional, and release-prep acceptance of the **existing** DXCode Control admin. No second application. No Production push/deploy.

## Evidence index

| # | Artifact | Status |
| --- | --- | --- |
| 1 | Endpoint coverage (`WAVE_11_ENDPOINT_COVERAGE.md` — 152 Nest routes) | **PASS** (AST + `admin-endpoint-coverage.spec.ts` 155 asserts) |
| 2 | RBAC permission matrix (HTTP+DB on `zharfa_wave12_test`) | **PASS** — 221 RBAC/coverage/field tests |
| 3 | OWNER / STAFF browser acceptance | **OPEN** — see `WAVE_12_MANUAL_QA.md` |
| 4 | Cross-module regression (Waves A, 3–9) | **PASS** |
| 5 | Secret / audit leakage checks | **PASS** (unit + field-security + redact) |
| 6 | Authenticated screenshots | **OPEN** (OTP / HttpOnly; no cookie injection) |
| 7 | Prisma migrate deploy on `zharfa_wave12_test` | **PASS** through `20261118093000_admin_rbac_v1` |
| 8 | Typecheck API/Web/Worker + Web production build | **PASS** |
| 9 | Remaining issues | See P0/P1/P2 below |
| 10 | Staging readiness | **CONDITIONAL GO** |
| 11 | Production readiness | **NO-GO** |
| 12 | Local commit SHA | Evidence pack introduced in `01732c0`; confirm tip with `git rev-parse HEAD` on this branch |

## RBAC acceptance summary

| Check | Flag off | Flag on |
| --- | --- | --- |
| OWNER full access without membership | PASS | PASS |
| Non-OWNER / no membership → 404 | PASS | PASS |
| STAFF domain allow / cross-domain 403 | N/A (denied) | PASS |
| Unclassified endpoint fail-closed | N/A | PASS (`ADMIN_ENDPOINT_UNCLASSIFIED`) |
| `orders.update` ≠ refund; refund persists + Wave A revoke | N/A | PASS |
| Manual `PAID` OWNER-only | N/A | PASS |
| `courses.write` / `articles.write` ≠ publish | N/A | PASS |
| VOD cutover/rollback permission split; retention purge OWNER-only | N/A | PASS |
| SpotPlayer read ≠ retry ≠ settings | N/A | PASS |
| Role/staff mutate OWNER-only; no self-escalation | N/A | PASS |
| Membership disable / perm bump → next request DENY | N/A | PASS |
| Revenue / finance field filtering | N/A | PASS (`admin-field-security`) |
| Web page gates + BFF upload/cache | Flag-off OWNER | PASS (`admin-rbac.spec` 19) |

Synthetic principals exercised in HTTP suite: Owner, Finance, Content/Publisher, Support, Read-only, Updater, Video reviewer/operator, Escalator (blocked).

## Cross-module functional (no live providers)

| Suite | DB | Result |
| --- | --- | --- |
| Wave A entitlement | `zharfa_wave_a_test` | 19 PASS |
| Wave 3 orders list | `zharfa_wave_a_test` | 3 PASS |
| Wave 4 instructors | `zharfa_wave_a_test` | 9 PASS |
| Wave 5 customers/tickets | `zharfa_wave_a_test` | 6 PASS |
| Wave 6 content/SEO | `zharfa_wave_a_test` | 7 PASS |
| Wave 7 VOD/SpotPlayer ops | `zharfa_wave9_test` | 4 PASS |
| Wave 8 system intelligence | `zharfa_wave8_test` | 4 PASS |
| Wave 9 quality | `zharfa_wave9_test` | 4 PASS |
| Analytics + audit-redact unit | any | 5 PASS |

**Not invoked:** real payment capture, gateway money refund, SpotPlayer remote license mutate, live SMS/email, Production migrate.

## Release audit (prep only)

| Topic | Finding |
| --- | --- |
| Ancestry | Linear Waves A→11 into `c8f5cd2`; Wave 12 docs/acceptance on top |
| Prisma | Additive RBAC migration `20261118093000_admin_rbac_v1`; User.role unchanged |
| Env | `ADMIN_RBAC_V1` default unset/false = OWNER-only; staging may enable after staff seed |
| API/Web/Worker | Typecheck PASS; Web build PASS |
| Rollback | Flag off restores OWNER-only; DB tables additive (safe leave-in-place); code rollback → pre-`c8f5cd2` |
| S3 | `S3_*` example placeholders only; MinIO **not wired** in app; media = filesystem. Rotate any historically shared real keys out-of-band |
| Entitlement provenance | Wave A internal revoke verified; provider SpotPlayer revoke still manual |
| Gateway refund | Admin `REFUNDED` = decision + ledger/entitlement; **no** gateway reverse API |
| SpotPlayer | Retry/reconcile paths permissioned; remote revoke not automated |
| Visual | Authenticated gate still open |

## P0 / P1 / P2

| ID | Sev | Item |
| --- | --- | --- |
| V12-P0-1 | P0 | Authenticated OWNER+STAFF visual acceptance not closed (OTP/HttpOnly) |
| V12-P1-1 | P1 | SpotPlayer provider-side revoke remains manual (`PROVIDER_REVOKE_REQUIRED`) |
| V12-P1-2 | P1 | Gateway money refund not implemented — ops must not claim payout success |
| V12-P1-3 | P1 | Staging must seed STAFF + roles **before** `ADMIN_RBAC_V1=true` |
| V12-P2-1 | P2 | Email/SMTP still console; non-OTP SMS paths console |
| V12-P2-2 | P2 | S3/MinIO adapter unused — leave filesystem until OWNER activates storage |

## GO / NO-GO

| Decision | Status |
| --- | --- |
| Controlled **staging** acceptance | **CONDITIONAL GO** — after seed + SMS/OTP path + `WAVE_12_MANUAL_QA.md` signed off |
| **Production** deployment | **NO-GO** until staging visual+RBAC sign-off + separate authorize |
| Merge/push | **Not authorized** in this wave |

See also: `WAVE_12_MANUAL_QA.md`, `WAVE_12_STAGING_CHECKLIST.md`, `WAVE_12_RBAC_MATRIX.md`.
