# Wave 12 — Authenticated Visual & Product Acceptance Gate

Automated browser login with HttpOnly session cookies was **not** completed in Wave 12 (OTP requires human/device; cookie injection forbidden). Keep this gate **OPEN** until an OWNER completes it on Wave 12 ports only.

## Start Wave 12 only (dedicated ports)

```bash
cd /Users/dn/Desktop/htdev-admin-v2-wave-12-security-acceptance
git rev-parse HEAD   # expect Wave 12 acceptance commit (post-c8f5cd2)

# Isolated DB — already migrated in acceptance
export DATABASE_URL='postgresql://zharfa:zharfa@127.0.0.1:5432/zharfa_wave12_test?schema=public'
export ADMIN_RBAC_V1=false   # first pass OWNER-only; then retest with true + STAFF seed

# API :4030  Web :3030  (avoid other waves on :3000/:4000)
API_PORT=4030 pnpm --filter @zharfa/api dev
PORT=3030 NEXT_PUBLIC_API_URL=http://127.0.0.1:4030 API_INTERNAL_URL=http://127.0.0.1:4030 \
  pnpm --filter @zharfa/web dev
```

Login via real `/login` OTP for seeded OWNER (and later STAFF) phones. Do **not** paste session tokens into automation.

## Viewports

1440 · 1280 · 768 · 390 — overflow, nav drawer, focus trap, RTL.

## Journeys (OWNER, then STAFF subsets)

1. `/admin` dashboard + Signal Rail (no unauthorized KPI leak for STAFF)
2. Courses → workspace → attempt publish without `courses.publish` (STAFF)
3. Orders → detail → refund vs update (finance vs updater)
4. Settlements / withdrawals — finance only
5. Instructors → Review Studio
6. Customers → 360 → Tickets reply/status
7. CMS / Journal / SEO / automation
8. VOD ops / migration (no cutover) / SpotPlayer (no live provider mutate)
9. Analytics revenue (STAFF without `analytics.revenue.read` denied)
10. Settings / Integrations / Security (secrets masked)
11. Staff + Roles (OWNER mutate; STAFF read-only or 404)
12. Access-denied / `not-found` for unauthorized deep links

## Evidence rules

- Screenshots only from `:3030` / API `:4030` serving **this** worktree
- Label files `w12-owner-1440-dashboard.png` etc.
- Do not mark visual acceptance PASS without those artifacts

## Sign-off

| Role | Name | Date | Result |
| --- | --- | --- | --- |
| OWNER visual | | | OPEN |
| STAFF visual (finance/content/support/video) | | | OPEN |
