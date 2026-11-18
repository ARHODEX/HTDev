# Wave 9 — Authenticated Manual QA Checklist

Authenticated screenshots were **not** captured in automation (HttpOnly session cookies; no token bypass). Use this checklist on the Wave 9 worktree only.

## Environment

- Worktree: `/Users/dn/Desktop/htdev-admin-v2-wave-9-quality-hardening`
- Branch: `feat/admin-v2-wave-9-quality-hardening`
- Suggested ports: API `4019`, Web `3019` (avoid colliding with other waves)
- DB: disposable `zharfa_wave9_test` (never Production / shared `zharfa`)
- Login: OWNER OTP for a synthetic QA phone — do not paste cookies or OTP into tickets

## Viewports

- [ ] 1440 desktop
- [ ] 1280 laptop
- [ ] 768 tablet
- [ ] 390 mobile (drawer nav, no horizontal overflow)

## Smoke routes (after OWNER login)

- [ ] `/admin` — Signal Rail + KPIs
- [ ] `/admin/courses` — open Quick View → Tab cycles inside drawer only → Escape closes → focus returns
- [ ] `/admin/orders` — same Quick View focus trap
- [ ] `/admin/topics` — page 2 works when total > 30
- [ ] `/admin/categories`, `/admin/paths` — Premium tables render
- [ ] `/admin/coupons/{id}` — loads without fetching full coupon list
- [ ] `/admin/analytics/realtime` — auto-refresh stops after max cycles / when tab hidden
- [ ] `/admin/activity`, `/admin/security`, `/admin/settings`, `/admin/account`
- [ ] `/admin/vod-ops`, `/admin/spotplayer` — pagination intact

## RTL / a11y spot checks

- [ ] Persian labels + LTR technical IDs
- [ ] Focus ring visible on drawer close button
- [ ] Modal/drawer Escape works
- [ ] No off-screen interactive controls at 390px

## Evidence

Attach real authenticated screenshots only from this worktree. Do not substitute HTML fixtures.
