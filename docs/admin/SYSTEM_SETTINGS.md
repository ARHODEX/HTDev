# مرکز تنظیمات (`/admin/settings`)

OWNER-only configuration hub for DXCode / Zharfa.

## What it does

- Inventory of discovered env + DB configuration (see `docs/architecture/DX_SYSTEM_CONFIGURATION_INVENTORY.md`)
- Category navigation, search, status badges, deep links to domain hubs
- Edit database-managed and hybrid settings (SMS, finance, VOD security policy, content-auto, support info)
- Encrypted secret storage for `SystemConfigEntry` secrets via `SYSTEM_CONFIG_ENCRYPTION_KEY`
- Audit trail (`ActivityLog` entityType `SystemConfig`)
- SMS test send to an explicit destination (rate-limited by operator care; requires credentials)

## Precedence

1. Environment (authoritative when set for hybrid/env keys)
2. Database (`SystemConfigEntry` or domain tables)
3. Defaults

Env-managed keys show as read-only. Hybrid keys reject Admin writes while the env var is present.

## Secret UX

- Empty secret field + keep → no change
- Replace → requires new value + encryption key
- Clear → only when `clearable`
- Responses never include plaintext secrets

## Development

```bash
# ensure SYSTEM_CONFIG_ENCRYPTION_KEY in .env (≥32 chars)
pnpm db:migrate
# open http://localhost:3000/admin/settings as OWNER (`pnpm --filter @zharfa/web dev`)
```

## Production

- Set a unique `SYSTEM_CONFIG_ENCRYPTION_KEY` (≥32 chars)
- Do not apply experimental migrations casually; use the normal migrate deploy flow after review
- Payment merchant PINs / VOD crypto / session secrets remain env-only
