# Wave 10 — Authenticated Acceptance Gate

Authenticated browser automation with HttpOnly OWNER sessions was **not** completed in this wave (no cookie injection; OTP login requires human/device). Use this executable gate.

## Start Wave 10 only

```bash
cd /Users/dn/Desktop/htdev-admin-v2-wave-10-premium-completion
git rev-parse HEAD   # expect Wave 10 commit
# API on :4020, Web on :3020 (avoid other waves)
export DATABASE_URL='postgresql://zharfa:zharfa@127.0.0.1:5432/zharfa_wave9_test?schema=public'
# start API + web with PORT/HOST as used by this monorepo
```

Login via the real `/login` OTP flow for an OWNER phone seeded in the disposable DB.

## Viewports

1440 · 1280 · 768 · 390 — check overflow, nav drawer, drawer focus trap.

## Journeys

1. `/admin` → Courses → Course workspace  
2. Orders → Order detail → refund/entitlement/SpotPlayer status (read-only)  
3. Instructors → Review Studio  
4. Customers → Customer 360 → Tickets  
5. Journal → Article editor → CMS → SEO  
6. VOD ops → Assets → Jobs → Migration (no cutover)  
7. Activity → Security → Integrations → Settings  

## Evidence

Attach screenshots only from ports serving this worktree. Do not mark this gate passed without those artifacts.
