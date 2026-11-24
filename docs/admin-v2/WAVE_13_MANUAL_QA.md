# Wave 13 — Host Browser Authenticated Visual Gate

Cursor’s embedded browser cannot reach `http://127.0.0.1:3031` in this environment. Complete this gate in a **normal host browser** (Chrome/Safari/Firefox) with real OTP.

## Start Wave 13 only

```bash
cd /Users/dn/Desktop/htdev-admin-v2-wave-13-visual-acceptance
git rev-parse HEAD

export DATABASE_URL='postgresql://zharfa:zharfa@127.0.0.1:5432/zharfa_wave13_test?schema=public'
export SESSION_SECRET='wave13-session-secret-local-only-32chars'
export OTP_PEPPER='wave13-otp-pepper-local-only-32charsxx'
export SYSTEM_CONFIG_ENCRYPTION_KEY='wave13-system-config-encryption-key-32'
export WEB_ORIGIN='http://127.0.0.1:3031'
export NEXT_PUBLIC_SITE_URL='http://127.0.0.1:3031'
export NEXT_PUBLIC_API_URL='http://127.0.0.1:4031'
export API_INTERNAL_URL='http://127.0.0.1:4031'
# First pass:
export ADMIN_RBAC_V1=false
# After OWNER smoke, restart API/Web with:
# export ADMIN_RBAC_V1=true

# Optional fixtures (idempotent):
pnpm --filter @zharfa/database exec tsx ../../scripts/wave13-rbac-bootstrap.ts

API_PORT=4031 pnpm --filter @zharfa/api exec nest start
PORT=3031 pnpm --filter @zharfa/web exec next dev --port 3031 --hostname 127.0.0.1
```

Open `http://127.0.0.1:3031/login`. OTP appears in API console as `[DEV OTP → …]` when SMS.ir is unset. Do not paste OTP into tickets/docs.

## QA phones (synthetic)

| Role | Phone |
| --- | --- |
| OWNER | `09120000000` |
| Content | `09120001001` |
| Finance | `09120001002` |
| Support | `09120001003` |
| Video | `09120001004` |
| Empty STAFF | `09120001005` |

## Viewports

1440 · 1280 · 768 · 390

## OWNER journeys

Dashboard · Courses · Orders/settlements · Instructors · Customers/Tickets · Journal/CMS/SEO · VOD/SpotPlayer · Analytics · Security/Integrations/Settings · Staff · Roles matrix.

## STAFF journeys

- Finance: orders OK; settings/security/staff denied UI + API  
- Content: courses/articles OK; orders/settings denied  
- Empty: shell entry may 404/deny deep data routes  
- Direct URL to forbidden pages → access-denied surface

## Evidence naming

`docs/admin-v2/screenshots/w13-owner-1440-dashboard.png` etc. Only from `:3031`.

## Sign-off

| Gate | Result | Date |
| --- | --- | --- |
| OWNER visual | OPEN | |
| STAFF visual | OPEN | |
