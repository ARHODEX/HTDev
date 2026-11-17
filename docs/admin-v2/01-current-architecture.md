# 01 — Current Architecture (Verified)

**Phase:** 0 — Technical Verification  
**Date:** 2026-11-17  
**Sources:** `ADMIN_PANEL_AUDIT_REPORT.md` + live source spot-checks  
**Git:** branch `main`, large dirty working tree (unrelated ongoing work). This phase only adds docs under `docs/admin-v2/`.

## 1. Stack confirmation

| Layer | Claim in audit | Verified in source | Notes |
|-------|----------------|--------------------|-------|
| Web | Next `^15.3.3`, React `^19.1.0` | Yes — `apps/web/package.json` | App Router |
| API | Nest `^11.1.3` | Yes — `apps/api/package.json` | No `@nestjs/config`; env via `process.env` |
| DB | Prisma `^6.9.0` + PostgreSQL | Yes — `packages/database` | |
| Queue | BullMQ + Redis | Yes — api/worker | |
| UI kit | `@zharfa/ui` | Yes — thin: Button, Field, Badge, Notice, Dialog, CourseCard | Admin mostly CSS in `globals.css` |
| Brand tokens | `--zharfa-*` / `--dx-*` | Yes — `packages/ui/src/tokens.css`, `docs/BRANDING.md` | Dark navy primary; IRANSans RTL |
| Roles | `STUDENT \| OWNER \| INSTRUCTOR` | Yes — Prisma `UserRole` | No permission matrix |
| Admin gate | 404 obfuscation | Yes — `OwnerGuard`, `requireOwner`, middleware | Some BFF still 401 |

**Conclusion:** Audit stack claims match source. No architecture rewrite required for V2 foundation.

## 2. Runtime topology

```
Browser (RTL Persian)
  → apps/web (Next :3000)
      → RSC adminFetch → apps/api (/admin/*)
      → BFF /api/admin/* → apps/api (mutations)
  → apps/api (Nest :4000)
      → PostgreSQL (Prisma)
      → Redis (rate limit + BullMQ)
      → External: ZarinPal, AqayePardakht, SMS.ir, SpotPlayer, OpenAI, Google OAuth
  → apps/worker (:4001 health)
      → video transcode + SpotPlayer provisioning
```

## 3. Admin surface map (current)

| Area | UI | Nest | Notes |
|------|----|------|-------|
| Shell | `/admin/*` + `admin-nav.ts` (~28 nav) | OwnerGuard | Detail routes not in nav |
| Catalog | courses, categories, topics, paths, journal | `AdminController` | Real Prisma CRUD |
| Commerce | orders, customers, coupons, payments | Admin + Commerce | Dual gateway path |
| Instructors | instructors, sessions, finance | Instructor admin/content | Portal `/instructor` separate |
| Media | spotplayer, vod-ops | SpotPlayer + VodOps + Migration | Migration UI incomplete |
| Growth | seo, google, cms, automation | Seo + CMS + ContentAutomation | FAQ API without UI |
| System | settings, security, integrations, activity, account | SystemConfig + Security + Integrations | |
| Analytics | dashboard, realtime, traffic, courses, revenue | Analytics services | First-party events |

## 4. Design system today

**Reusable (`packages/ui`):** Button, Field, Badge, Notice, Dialog, CourseCard.  
**Admin chrome:** `.admin-shell`, `.admin-page`, `.admin-panel`, `.admin-table`, Disinab overlay on shell.  
**Brand:** DXCode — deep navy `#070b16`/`#080C16`, blue `#276bff`, cyan `#29d8ff`, violet `#7657f6`, IRANSans + Orbitron wordmark.

**Gap:** No shared Admin DataTable, FilterBar, PageHeader, KPI Card, PermissionDenied, Bulk Toolbar as package components. Pages re-implement patterns ad hoc.

## 5. Playback boundary (product decision aligned)

| Course kind | Provider (target policy) | Current code reality |
|-------------|--------------------------|----------------------|
| Paid | SpotPlayer | Mapping + license queue; on-site playback often blocked when mapped |
| Free | DX VOD | Entitlement + HLS pipeline; progressive still exists for legacy |

`SITE_PROGRESSIVE` remains a legacy path — V2 must not pretend it is gone until migration complete.

## 6. Critical verified gaps (for later phases)

1. **Refund** sets `OrderStatus.REFUNDED` + ledger reverse; **does not** delete Enrollment or revoke SpotPlayer license in traced admin path (`admin.service.ts` ~1645–1673).
2. **SpotPlayer adapter** implements license **create** (`POST …/license/edit/`); **no revoke/delete client** in repo.
3. **RBAC** is binary OWNER vs not — multi-admin roles require schema + guards.
4. **Pagination** often API-ready, UI-missing.
5. **Tickets** list masks fetch failure as empty.

## 7. What must NOT be rebuilt

- Payment verify + idempotency pipeline
- SpotPlayer create/provision worker honesty (no fake licenses)
- DX VOD fail-closed security model
- ActivityLog audit pattern
- SystemConfig encryption model
- Prisma domain for Course/Order/Enrollment/Ticket/Instructor finance

V2 is **UI + IA + RBAC + refund access revocation + module completion**, not a greenfield rewrite.
