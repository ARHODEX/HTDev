# Wave 12 — Staging Deployment Checklist & Rollback

**Authority:** Staging only after explicit ops authorize. **No Production** in this document’s default path.

## Pre-flight

- [ ] Deploy SHA ≥ Wave 11 `c8f5cd2` (+ Wave 12 acceptance docs commit)
- [ ] Staging Postgres backup taken
- [ ] `ADMIN_RBAC_V1` **unset/false** on first boot (OWNER-only)
- [ ] Secrets present: `SESSION_SECRET`, `OTP_PEPPER`, `SYSTEM_CONFIG_ENCRYPTION_KEY` (≥32), SMS.ir if OTP live
- [ ] Payment / SpotPlayer mocks **off** if staging mirrors prod boot gates
- [ ] Confirm S3/MinIO remain unused unless OWNER activates storage
- [ ] No Production `.env` copied into git

## Migrate (staging)

```bash
# staging only
pnpm db:migrate:deploy   # includes 20261118093000_admin_rbac_v1
```

- [ ] Migration applied; `_prisma_migrations` shows RBAC migration
- [ ] Smoke: OWNER login OTP → `/admin`
- [ ] Seed permission catalog + role templates (OWNER via `/admin/roles` seed or API)
- [ ] Create STAFF memberships for QA accounts (OWNER-only UI)
- [ ] Enable `ADMIN_RBAC_V1=true` → restart API/Web
- [ ] Re-run `WAVE_12_MANUAL_QA.md` for OWNER + STAFF
- [ ] Verify refund/publish/VOD denied paths for under-privileged STAFF (direct API)

## Functional smoke (no live money / license destroy)

- [ ] Course draft edit
- [ ] Order list + detail read
- [ ] Ticket reply on staging fixture
- [ ] Settings SMS test to **ops-owned** number only
- [ ] SpotPlayer list/read only unless staging sandbox keys

## Rollback

### Soft (recommended first)

1. Set `ADMIN_RBAC_V1=false` (or unset) on API + Web
2. Restart — behavior returns to OWNER-only Nest/Next gates
3. RBAC tables may remain (additive; harmless)

### Hard (code)

1. Redeploy previous SHA (`23c8072` Wave 10 or agreed prior)
2. Do **not** drop RBAC tables casually if memberships already used — coordinate DBA
3. SpotPlayer / gateway external state is **not** rolled back by app deploy

### Data

- Wave A refund entitlement rows are historical decisions — do not mass-delete
- No automatic gateway reverse on rollback

## Production gate (separate authorize)

Production remains **NO-GO** until:

1. Staging checklist signed
2. Authenticated visual gate closed
3. Explicit Production authorize message
4. Fresh Production backup + migrate plan reviewed

## Known external limits (carry forward)

| Limit | Ops implication |
| --- | --- |
| No gateway refund API | Manual money; admin REFUNDED ≠ bank proof |
| No automated SpotPlayer revoke | Manual reconcile; access may linger remotely |
| Historical chat-exposed secrets | Rotate SMS/S3/API keys out-of-band before staging if exposed |
