# Wave 21 — Functional Audit

- Tip: `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf`
- Generated: 2026-11-25 04:01 UTC

## Method

Each `apps/admin` page was inspected for:

1. Real Nest/BFF data source (`fetchAdmin*` / `authFetch` / `adminFetch*`)
2. Empty / error / loading states
3. Mutations (forms, POST/PATCH/DELETE)
4. JSON-dump placeholders

## Wave 21 changes so far

### System Settings

- `/settings` — **FUNCTIONAL** full SystemSettingsCenter (categories, search, secret modes, SMS test, audit). Secrets masked; env-owned keys read-only.

### AI Studio (was PLACEHOLDER JSON dumps)

Ported operational panels from `apps/web` into TailAdmin admin with local UI shim:

- settings, planner, strategy, audit, technical-audit, seo-intelligence
- opportunities, clusters, content-gaps, topic-map, cannibalization, internal-links
- articles, courses, review, research, competitors, keywords
- google status uses structured `GoogleStatusPanel` (no raw JSON)

Human approval gates preserved in review/publish flows. Secrets never rendered.

### Integrations / SEO Google

- `/integrations` uses `IntegrationsPanel` + Google status cards
- `/seo/google` uses `SeoGoogleClient` + Google status cards

### RBAC

- `/staff` and `/roles` wired to mutation panels (`AdminStaffPanel`, `AdminRolesPanel`)
- Nest remains source of truth for authorization

## Remaining gaps (tracked in DEFECT_REGISTER)

- Some list/detail commerce & education routes are READ_ONLY tables with create/edit on sibling routes — verify each mutation end-to-end in browser.
- Settings overview still lacks full SystemConfig editor (read + links).
- VOD migration cutover UX depth.
- Authenticated Light/Dark + viewport QA evidence pack still in progress.
