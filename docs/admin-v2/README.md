# DXCode Admin V2 — Premium UI/UX & Architecture Blueprint

**Status:** Phase 0–3 complete (analysis & specifications only)  
**Date:** 2026-11-17  
**Code changes:** none (except this documentation folder)  
**Awaiting:** architecture & design approval before Wave A implementation

## Document index

| # | File | Contents |
|---|------|----------|
| 01 | [01-current-architecture.md](./01-current-architecture.md) | Verified stack & reuse boundaries |
| 02 | [02-gap-analysis.md](./02-gap-analysis.md) | Decisions × gaps |
| 03 | [03-information-architecture.md](./03-information-architecture.md) | Nav groups A–H, routes, perms |
| 04 | [04-design-system-spec.md](./04-design-system-spec.md) | Tokens, components, a11y |
| 05 | [05-page-specifications.md](./05-page-specifications.md) | Page specs + prototype set |
| 06 | [06-rbac-permission-matrix.md](./06-rbac-permission-matrix.md) | Roles, permissions, migration |
| 07 | [07-critical-workflows.md](./07-critical-workflows.md) | Refund revoke, async patterns |
| 08 | [08-api-data-dependencies.md](./08-api-data-dependencies.md) | APIs, schema impact |
| 09 | [09-implementation-roadmap.md](./09-implementation-roadmap.md) | Phased safe rollout |
| 10 | [10-acceptance-criteria.md](./10-acceptance-criteria.md) | DoD checklists |
| 11 | [11-ui-ux-preview-plan.md](./11-ui-ux-preview-plan.md) | Preview + screenshot asks |
| 12 | [12-risks-and-open-decisions.md](./12-risks-and-open-decisions.md) | Risks & decisions |
| 13 | [13-implementation-readiness-review.md](./13-implementation-readiness-review.md) | Pre-Wave A readiness (Git, Refund, SpotPlayer, RBAC, UI) |
| 14 | [14-wave-a-git-safety-gate-stop.md](./14-wave-a-git-safety-gate-stop.md) | Wave A STOP: Git gate failed; isolation plan (no code) |

Upstream audit: [`../../ADMIN_PANEL_AUDIT_REPORT.md`](../../ADMIN_PANEL_AUDIT_REPORT.md)

## Executive answers

### 1. Final panel structure?
Grouped IA A–H (Command, Catalog, Sales, Users, Content, Media, Reports, Settings) with nested routes under `/admin`, preserving capabilities via redirects. See `03`.

### 2. Design system?
Extend DXCode tokens (`--zharfa-*` / `--dx-*`), IRANSans RTL, dark-first admin, expand `@zharfa/ui` + admin DS (DataTable, PageHeader, etc.). No brand pivot. See `04`.

### 3. Reusable today?
Commerce verify pipeline, SpotPlayer create/provision honesty, DX VOD security, Prisma domains, AuditService, SystemConfig, most Nest admin APIs, thin UI primitives, brand tokens.

### 4. Must rebuild / redesign?
Admin IA/shell UI, enterprise components, RBAC, refund→access/license revoke workflow, tickets admin detail UX, VOD migration UI wiring, pagination UX. Not the whole backend.

### 5. Best page to start practical redesign?
After P0 refund spike: **Orders detail (refund)** for correctness, then **Dashboard + Courses list** for Premium shell proof. Roadmap recommends Wave A (refund) before cosmetics.

### 6. Safe order?
Verify → IA/DS approve → Wave A refund → Wave B RBAC → Wave C shell/DS → prototype pages → remaining modules → E2E → Prod readiness. Feature flags + additive migrations.

### 7. Screenshots needed?
See `11` — especially nav, dashboard, course editor, PAID order/licenses, refund behavior, session review, SpotPlayer, VOD alerts, mobile drawer, non-owner 404.

## Critical finding for planning

**SpotPlayer license revoke is not implemented in-repo** (create-only adapter). Refund access revocation must include Enrollment cut + honest external revoke/reconcile strategy — never fake “license revoked” success.
