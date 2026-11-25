# Wave 21 — Final Checkpoint

**Status: SUBSTANTIAL PROGRESS — not fully complete**

Worktree tip (uncommitted settings editor on top of): `4632e4bdf38982420b787be6b1610153aeed6ed9`  
Wave 20 TailAdmin tip: `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf`  
Verified UTC: 2026-11-25 ~04:23

## Runtime

| Service | Binding | Notes |
|---------|---------|-------|
| Admin | `http://localhost:3100` | **Must** use `--hostname localhost` (not `127.0.0.1`) — Next 16 + next-intl absolute rewrite loop |
| API | `http://127.0.0.1:4100` | Managed shell; `DATABASE_URL` → isolated `zharfa_wave21` |
| DB | `postgresql://…/zharfa_wave21` | Migrated + seeded; disposable; Production untouched |

## Done this wave

- Isolated Wave 21 worktree from TailAdmin adoption tip
- AI Studio operational panels (forms, approve/reject, no secret echo)
- Google/Integrations structured UI
- Staff / Roles mutation UIs
- System Settings full editor (`SystemSettingsCenter`) with secret masking
- Orders/commerce lists restored after schema gap fixed via isolated DB
- Authenticated browser smoke: dashboard, orders, settings, AI Studio settings
- `@zharfa/admin` `tsc --noEmit` **PASS**

## Commits

| Role | SHA |
|------|-----|
| Wave 20 TailAdmin tip | `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf` |
| Wave 21 implementation tip | `4632e4bdf38982420b787be6b1610153aeed6ed9` |
| Pending local | Settings editor + wave21 docs/screenshots (uncommitted) |

## Remaining before “Wave 21 complete”

- Full 75-route × Light/Dark × 4 viewport authenticated matrix
- API / web / worker typechecks + production builds on disposable DB
- RBAC integration regression (OWNER + STAFF) against Nest
- Every commerce/education write path exercised end-to-end in UI
- External credential blockers reported honestly (SMS.ir, SpotPlayer, xAI, GSC/Ads)

Do **not** treat mapped routes or TypeScript PASS alone as product acceptance.
No push / no Production migrate / no prior worktree mutation.
