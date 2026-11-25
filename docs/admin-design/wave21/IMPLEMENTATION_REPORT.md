# Wave 21 — Implementation Report

## Base

| Item | Value |
|------|-------|
| Wave 20 tip | `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf` |
| Branch | `feat/dxcode-admin-wave-21-functional-completion` |
| Worktree | `/Users/dn/Desktop/htdev-admin-wave-21-functional-completion` |
| Runtime | http://localhost:3100 (hostname **localhost**) |
| Disposable DB | `zharfa_wave21` |

## What was implemented

1. Established Wave 20 TailAdmin tip commit and isolated Wave 21 worktree.
2. Replaced AI Studio JSON FactGrid dumps with real workflow panels.
3. Structured Google service status UI (Search Console / Ads / GA4).
4. Restored Integrations keys UI.
5. Staff + Roles mutation UIs with confirmation dialogs.
6. Admin shell shows real DXCode user, ops badges, activity feed.
7. **System Settings editor** ported (`SystemSettingsCenter`) — category nav, search, secret keep/replace/clear, SMS test, audit trail; secrets never echoed.
8. **Isolated DB** migrated through refund + RBAC + AI Studio migrations; seed applied; API pointed at `zharfa_wave21` so `/admin/orders` no longer 500s on missing `adminRefundDecidedAt`.
9. Documented Next 16 + next-intl bind-host requirement (`localhost` vs `127.0.0.1`).
10. `@zharfa/admin` TypeScript check: **PASS**.

## Conventions

- Currency display: shared `formatTomanFa` (presentation only; storage unchanged)
- Dates: `formatDateFa` with `Asia/Tehran`
- Auth: HttpOnly `zharfa_session` + Nest RBAC; frontend `useAdminAccess` is presentation-only
- AI keys: write-only fields; never render stored secrets

## Non-goals respected

- No production migrate/deploy/push
- No prior worktree mutation after branch cut
