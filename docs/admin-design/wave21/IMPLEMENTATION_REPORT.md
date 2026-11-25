# Wave 21 — Implementation Report

## Base

| Item | Value |
|------|-------|
| Wave 20 tip | `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf` |
| Branch | `feat/dxcode-admin-wave-21-functional-completion` |
| Worktree | `/Users/dn/Desktop/htdev-admin-wave-21-functional-completion` |
| Runtime target | http://localhost:3100 |

## What was implemented

1. Established Wave 20 TailAdmin tip commit and isolated Wave 21 worktree.
2. Replaced AI Studio JSON FactGrid dumps with real workflow panels.
3. Structured Google service status UI (Search Console / Ads / GA4).
4. Restored Integrations keys UI.
5. Staff + Roles mutation UIs with confirmation dialogs.
6. Admin shell shows real DXCode user, ops badges, activity feed.
7. `@zharfa/admin` TypeScript check: **PASS** (0 errors) after Wave 21 AI/RBAC ports.

## Conventions

- Currency display: shared `formatTomanFa` (presentation only; storage unchanged)
- Dates: `formatDateFa` with `Asia/Tehran`
- Auth: HttpOnly `zharfa_session` + Nest RBAC; frontend `useAdminAccess` is presentation-only

## Non-goals respected

- No production migrate/deploy/push
- No prior worktree mutation after branch cut
