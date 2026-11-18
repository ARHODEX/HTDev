# Wave 9 Checkpoint — Enterprise UX Audit & Quality Hardening

**Branch:** `feat/admin-v2-wave-9-quality-hardening`  
**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-9-quality-hardening`  
**Base:** `eee34f25ebb68d32f54fd4eecaba0d6d399c9716` (Wave 8)

## Validation

| Check | Result |
| --- | --- |
| Web typecheck | PASS |
| API typecheck | PASS |
| Worker typecheck | PASS |
| Web production build | PASS |
| Wave 9 isolated vitest (`zharfa_wave9_test`) | 3/3 PASS |
| Wave 8 + audit-redact + Wave 7 | 10/10 PASS on `zharfa_wave9_test` |
| Wave A entitlement | 11/11 PASS on `zharfa_wave_a_test` |
| Authenticated screenshots | Incomplete — see `WAVE_9_MANUAL_QA.md` |

## Fixes shipped

- Shared `useFocusTrap` on course + order Quick View drawers
- Topics list pagination + Premium shell; topic editors load full course/topic options
- Categories / paths Premium list surfaces
- `GET /admin/coupons/:id` + BFF; coupon edit no longer loads full list
- Hard caps: coupons/categories/paths `take: 500`; customer spend-sort candidate `500`
- Manual QA checklist for authenticated visual gate

## Honest deferred status (unchanged)

| Capability | Class |
| --- | --- |
| SpotPlayer provider revoke | EXTERNAL DEPENDENCY / PARTIAL |
| Gateway money reversal | NOT IMPLEMENTED (honest finance) |
| GA4/GSC sync + Google OAuth callback | NOT IMPLEMENTED |
| CMS FAQ UI | PARTIAL |
| PlaybackSession admin | PARTIAL |
| In-studio VOD preview | PARTIAL |
| Mass media migration | NOT IMPLEMENTED (by design) |
| Some SecurityEvent emitters | PARTIAL |

## Defect register (post-Wave 9)

| ID | Severity | Status |
| --- | --- | --- |
| Quick View focus trap incomplete | P2 | Fixed |
| Topics silent 30-row truncate | P1 | Fixed |
| Topic editor course options truncated | P1 | Fixed |
| Coupon edit full-list fetch | P2 | Fixed |
| Unbounded catalog dumps | P2 | Soft-capped |
| Customer spend sort memory | P2 | Cap 500 |
| Authenticated screenshot automation | P2 | Manual checklist |
| Legacy workspace heroes (course/journal editors) | P3 | Deferred |
