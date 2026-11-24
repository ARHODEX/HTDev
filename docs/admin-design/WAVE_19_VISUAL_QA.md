# Wave 19 — Visual QA

| Field | Value |
|-------|-------|
| Status | **PENDING — environment gated** |
| Evidence dir | `docs/admin-design/wave19-screenshots/` |
| Authenticated screenshots captured this wave | **0** (blocker below) |

## Blocker

Wave 19 worktree has no committed local `.env` (by design). Autonomously probing sibling worktree secrets / shared DBs was refused by the safety gate.

Without an isolated QA `.env` + database, OWNER/STAFF login and screenshot capture cannot be honestly marked PASS.

## Manual QA procedure (reproducible)

1. Copy `.env.example` → repo-root `.env` in this worktree only.
2. Point `DATABASE_URL` at a **dedicated** DB (suggested name: `zharfa_admin_wave19_test`). Never use Production.
3. `pnpm db:generate && pnpm db:migrate` (or project-equivalent) against that DB.
4. Start API (`API_PORT` e.g. 4019) and Web (`PORT` e.g. 3019) from this worktree only.
5. Login via real `/login` OTP flow as OWNER, then STAFF profiles — do not inject cookies.
6. Capture viewports: 1440×900, 1280×800, 1024×768, 768×1024, 390×844, 360×800.
7. Required routes (minimum):
   - `/admin`
   - `/admin/orders`, `/admin/orders/[id]`
   - `/admin/courses`, `/admin/courses/[id]`
   - `/admin/customers`, `/admin/customers/[id]`
   - `/admin/instructors`, `/admin/instructor-sessions`
   - `/admin/transactions`, `/admin/settlements`
   - `/admin/tickets`
   - `/admin/journal`
   - `/admin/vod-ops`, `/admin/spotplayer`
   - `/admin/analytics/revenue`
   - `/admin/settings`, `/admin/staff`, `/admin/roles`
   - `/admin/ai-studio`, `/admin/ai-studio/research`, `/admin/ai-studio/review`
8. Store PNGs under `docs/admin-design/wave19-screenshots/` with names like `1440-orders.png`.
9. Check: no horizontal overflow, RTL alignment, LTR technical IDs, focus rings, drawer/dialog clip, permission-aware nav.

## Shell checklist (to execute during manual run)

- [ ] Sidebar desktop / collapsed
- [ ] Mobile drawer
- [ ] Topbar + breadcrumbs
- [ ] Command search
- [ ] Theme switch
- [ ] User menu + logout
- [ ] Active + nested nav
- [ ] OWNER vs STAFF nav difference

## Honesty rule

Do not mark this document PASS until real authenticated PNGs exist in `wave19-screenshots/`.
