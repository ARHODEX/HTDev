# 02 — Gap Analysis (Audit × Product Decisions × Source)

**Phase:** 0  
**Product decisions locked:** video course sales; multi-admin RBAC; refund → revoke access/license; single-sale; SpotPlayer paid / DX VOD free; Premium RTL UI; no university LMS scope.

## 1. Decision × current capability

| Decision | Current state | Gap | Severity |
|----------|---------------|-----|----------|
| Multi-admin with roles | Only `OWNER` can access `/admin` | Need AdminRole/Permission models + API guards + UI | P0/P1 |
| Refund revokes access + license | Status + ledger only | Enrollment revoke + SpotPlayer revoke/reconcile + UX | P0 |
| Paid = SpotPlayer | Mostly true when mapped | Enforce product rule; clarify progressive/DX on paid | P1 |
| Free = DX VOD | DX path exists; progressive legacy | Migration ops UI; policy enforcement | P1 |
| Premium enterprise UI | Functional admin CSS | Design system expansion + IA redesign | P1–P3 |
| Advanced admin ops | Broad feature set | Pagination, alerts hub, staff mgmt, refund workflow | P1–P2 |
| No fake functionality | Generally honest | Ticket empty-mask; some dual paths | P1 |

## 2. Feature gaps (keep existing; extend)

| Module | Keep | Extend | New |
|--------|------|--------|-----|
| Dashboard | KPIs from analytics | Action queue widgets (tickets, reviews, withdrawals, VOD alerts) | Alerts center |
| Courses | Full CRUD | Server pagination; clearer playback provider UX | — |
| Orders | Detail + status | Explicit RefundRequest → Confirm → Revoke pipeline | Transactions list view |
| Instructors | Profiles + withdrawals | Unified “settlements” IA | — |
| Sessions review | Queue actions | Richer video review panel in DS | — |
| SpotPlayer | Config/mappings/licenses | License revoke/retry/reconcile UI | Status honesty if API lacks revoke |
| VOD | Ops page | Wire migration BFF/UI | Media library hub |
| CMS | Home/footer/paths | FAQ UI | — |
| Settings | System config center | Merge IA with integrations/payments | Staff & roles |
| Security/Activity | Read feeds | Permission-aware views | — |
| SEO/Automation | Present | — | — |
| Notifications | Backend model | Admin notification center | — |
| Email | Console only | — | Provider (optional P2) |

## 3. Out of scope (explicit non-goals)

- Quizzes, assignments, certificates, live classes, subscriptions, campus LMS
- Inventing SpotPlayer DRM / screen-capture prevention beyond real API
- Replacing Nest/Next/Prisma stack
- Changing public brand identity without cause (keep DXCode tokens)

## 4. Evidence gaps (need screenshots / runtime)

See `11-ui-ux-preview-plan.md` and audit REPORT 10. Highest: refund after-state, SpotPlayer license lifecycle, admin nav density, course editor tabs.

## 5. Rebuild vs reuse decision matrix

| Area | Verdict | Why |
|------|---------|-----|
| Domain services (commerce, vod, spotplayer) | **Reuse** | Proven patterns + tests |
| Admin page markup | **Redesign UI** | Premium IA; keep data hooks |
| `OwnerGuard` | **Evolve** | Compatibility: OWNER → Super Admin with all perms |
| `@zharfa/ui` | **Extend** | Too thin for enterprise admin |
| Nav structure | **Reorganize** | Product groups A–H |
| Refund path | **Redesign workflow** | Business-critical correctness |
| SpotPlayer revoke | **Investigate + implement or constrain** | May be external API limit |

## 6. Compatibility constraints

- Existing OWNER users must retain full access after RBAC migration (seed Super Admin).
- Existing PAID enrollments/licenses must remain valid until explicit refund.
- Env-managed secrets remain env-authoritative (SystemConfig precedence).
- Do not break student storefront or instructor portal while admin shell changes.
