# 04 — Design System Spec (Admin V2 Premium)

**Phase:** 2  
**Brand source of truth:** `docs/BRANDING.md`, `packages/ui/src/tokens.css`  
**Rule:** Extend DXCode identity — do **not** invent a purple-on-white or cream/terracotta theme.

## 1. Design principles

1. **One system** — Admin and Instructor share tokens; marketing site may keep Disinab flourishes, admin stays operational.
2. **Density with calm** — High information density; no decorative card grids in heroes.
3. **Honest states** — Empty ≠ Error; Error never silent.
4. **RTL-native** — Logical properties (`inline-start`, etc.); Persian digits optional via `fa-IR` formatting utilities.
5. **Accessibility** — WCAG 2.2 AA: focus rings, contrast, keyboard tables, `aria-*` on dialogs/menus.

## 2. Semantic tokens (extend existing `--zharfa-*`)

Keep current names for backward compatibility. Add admin semantic aliases:

| Token | Maps to | Usage |
|-------|---------|-------|
| `--admin-canvas` | `--zharfa-bg-canvas` | App background |
| `--admin-surface` | `--zharfa-surface-card` | Panels |
| `--admin-surface-raised` | `--zharfa-surface-raised` | Sticky bars |
| `--admin-border` | `--zharfa-border-default` | Hairlines |
| `--admin-accent` | `--zharfa-action-primary` (`#276bff`) | Primary actions |
| `--admin-accent-cyan` | `--dx-cyan` | Focus / links |
| `--admin-success` | `--zharfa-status-success` | Paid / ok |
| `--admin-danger` | `--zharfa-status-error` | Refund / fail |
| `--admin-warning` | `--zharfa-tone-warning` | Pending |
| `--admin-font` | `--zharfa-font-persian` | UI |
| `--admin-font-mono` | `--zharfa-font-code` | IDs, keys masked |

**Light mode:** tokens already exist under `[data-theme="light"]` in `tokens.css`. Admin V2 must verify contrast on tables/forms in light; dark remains default for admin shell.

## 3. Typography scale (admin)

| Role | Size token | Weight | Notes |
|------|------------|--------|-------|
| Page title | `--zharfa-text-24`–`28` | 700 | One H1 per page |
| Section | `--zharfa-text-18` | 600 | |
| Body | `--zharfa-text-14` | 400 | |
| Table | `--zharfa-text-sm`–`14` | 400 | Tabular nums for money |
| Meta / eyebrow | `--zharfa-text-12` | 500 | Tracking slight |
| Brand mark | Orbitron | — | Header only, not overpower content |

Money: format with `fa-IR` + «تومان». Dates: `fa-IR` calendar display.

## 4. Spacing, radius, elevation

- Spacing: existing 4–80 scale; admin page padding `24` desktop / `16` mobile.
- Radius: controls `12`; plates `16–22` (align Disinab admin shell, avoid 999px everywhere except pills/tabs).
- Shadow: prefer hairline border + soft inset; avoid neon multi-glow stacks.
- Motion: `--zharfa-motion-fast` / `medium` only; respect `prefers-reduced-motion`.

## 5. Breakpoints

| Name | Width | Behavior |
|------|-------|----------|
| `sm` | &lt;640 | Single column; drawer nav |
| `md` | 640–1023 | Collapsible sidebar |
| `lg` | ≥1024 | Persistent sidebar |
| `xl` | ≥1280 | Wide tables, split panes |

## 6. Component inventory

### Already in `@zharfa/ui` — reuse
Button, Field, Badge, Notice, Dialog, CourseCard (storefront).

### Build / promote into `@zharfa/ui` or `apps/web/components/admin/ds/`

| Component | Priority | Notes |
|-----------|----------|-------|
| `AdminAppShell` | P1 | Evolve `admin-shell.tsx` |
| `AdminSidebar` / `AdminHeader` | P1 | Nested groups A–H |
| `PageHeader` | P1 | Title, subtitle, primary/secondary actions |
| `Breadcrumb` | P1 | RTL |
| `KpiStat` | P1 | Label, value, delta, source tooltip |
| `DataTable` | P0/P1 | Sort, select, pagination, sticky header |
| `FilterBar` | P1 | Search + chips + date range |
| `DateRangePicker` | P1 | fa-IR |
| `Tabs` | P1 | Evolve workspace tabs |
| `Drawer` | P2 | Mobile filters / detail |
| `ConfirmDialog` | P1 | Refund / revoke / role change |
| `Toast` | P1 | Success/fail; never fake success |
| `StatusPill` | P1 | Order, license, job, ticket |
| `ActivityTimeline` | P2 | Order + audit |
| `FileUpload` / `MediaPreview` | P1 | Review sessions |
| `VideoReviewPanel` | P1 | Instructor review |
| `EmptyState` / `Skeleton` / `ErrorState` | P1 | Distinct |
| `PermissionDenied` | P1 | For non-authorized admins (not 404 for staff UI once RBAC exists) |
| `BulkActionToolbar` | P2 | |
| `ChartFrame` | P2 | Wrap existing LineChart/Bar |

**Staff UX note:** Today non-OWNER gets 404. After RBAC, authenticated staff without permission should see `PermissionDenied` inside shell (still 404 for pure STUDENT to avoid admin existence leak — product decision in risks doc).

## 7. Chart & viz

- Reuse existing admin chart components; restyle axes to tokens.
- No decorative empty charts with fake series.
- If series empty → EmptyState, not zero-line fiction.

## 8. Implementation placement

1. Tokens stay in `packages/ui/src/tokens.css`.
2. New primitives prefer `packages/ui` when shared with instructor.
3. Admin-composed patterns in `apps/web/components/admin/ds/*`.
4. Do not duplicate Disinab marketing plates inside operational tables.

## 9. Preview strategy (no production route breakage)

See `11-ui-ux-preview-plan.md`: optional `/admin-v2-preview` behind OWNER flag or Story-like static route **only after approval**. This blueprint phase does not create it.
