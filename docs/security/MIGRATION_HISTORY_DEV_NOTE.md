# Dev migration history note — `migrate resolve` incident

**Environment:** local development Postgres only (`zharfa@127.0.0.1`).  
**Production:** **not** modified. This note is mandatory reading before any production `prisma migrate deploy`.

---

## What happened

1. Instructor Studio finance schema (`20261116160000_instructor_studio_finance`) was applied earlier on the **dev** database via manual/`db execute` style recovery because `migrate dev` was blocked by historical drift (`cms_brand_dxcode`) and **database reset was forbidden**.
2. `_prisma_migrations` did not record that migration as finished (`finished_at` null) while enum/tables (`InstructorProfileStatus`, `InstructorProfile`, …) already existed.
3. Later `prisma migrate deploy` attempted to re-apply the same SQL → `ERROR: type "InstructorProfileStatus" already exists` (P3018).
4. Recovery on **dev only**:
   ```bash
   pnpm exec dotenv -e ../../.env -- prisma migrate resolve --applied 20261116160000_instructor_studio_finance
   pnpm exec dotenv -e ../../.env -- prisma migrate deploy
   ```
   Then `20261116180000_dx_vod_phase2` applied cleanly.

---

## Why this is risky for Production

`migrate resolve --applied` **marks a migration as done without running its SQL**. Safe only when an operator has **independently verified** that every object the migration would create already matches the intended schema (enums, tables, FKs, indexes, data backfills).

If Production is missing any of those objects, marking applied would leave the schema permanently behind while Prisma thinks it is current.

---

## Required before Production migrate

1. Inventory Production `_prisma_migrations` vs `packages/database/prisma/migrations/*`.
2. Diff live schema against each pending migration SQL (enums, tables, constraints, indexes, seed rows).
3. If a migration was applied out-of-band, document the exact objects and only then consider `migrate resolve --applied` under change control — or apply a carefully reviewed forward SQL.
4. Prefer clean `migrate deploy` with no resolve when Production history is linear.
5. **Do not** copy this dev resolve blindly. **Do not** `migrate reset` on Production.

---

## Related migrations

| Migration | Dev status after recovery |
|-----------|---------------------------|
| `20261116160000_instructor_studio_finance` | Marked applied via resolve (objects pre-existed) |
| `20261116180000_dx_vod_phase2` | Applied normally via deploy |

Owner acceptance of DX VOD Phase 2/3 reports does **not** authorize Production migration.
