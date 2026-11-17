# 12 — Risks & Open Decisions

## 1. Technical risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| SpotPlayer has no in-repo revoke API | High | Spike official docs; if missing, local revoke + manual ops + honest UI |
| Refund leaves access open today | High | Wave A before cosmetic UI rollout |
| RBAC misconfiguration locks OWNER out | High | Dual-mode flag; seed Super Admin; cannot delete last SA |
| Large dirty git tree conflicts with V2 PRs | Medium | Feature branch; small PRs; don’t mix unrelated WIP |
| Admin UI rewrite breaks SSR fetchers | Medium | Keep `lib/admin.ts` contracts; adapt components |
| PermissionDenied vs 404 policy leak | Medium | Students 404; staff PermissionDenied — document clearly |
| Dual gateway admin paths | Low-Med | Deprecate commerce path |
| Ticket empty-mask bugs | Medium | Fix in Wave E early |
| Email still console | Low (ops) | Out of V2 critical path unless support requires |
| Progressive media on “free” vs DX VOD policy | Medium | Explicit migration + UI honesty |

## 2. Open decisions (need OWNER / business)

| ID | Question | Default if unanswered |
|----|----------|----------------------|
| D1 | Is SpotPlayer revoke available via their API for our account? | Assume **no** until proven; local+manual |
| D2 | Refund money: gateway reverse vs offline bank only? | Offline/manual money; in-app status + access revoke |
| D3 | Should REFUND_REQUESTED be mandatory step or single confirm? | Single confirm with reason for v1; request step optional |
| D4 | Staff login: same phone OTP as students? | Yes (existing identity) |
| D5 | Reveal admin shell to staff without perm? | PermissionDenied inside shell |
| D6 | Settlements: dedicated route or instructor tab? | Dedicated `/admin/settlements` |
| D7 | Light mode required for admin day-1? | Dark default; light verified later |
| D8 | Preview route allowed on Dev? | Yes, OWNER-only |
| D9 | Timeline for killing SITE_PROGRESSIVE? | Track in VOD migration; not V2 blocker |
| D10 | Notifications admin center in V2 scope? | P2/P3 |

## 3. Explicit non-goals (reconfirmed)

- University LMS (quiz, certificate, live class, subscription)  
- Rebrand away from DXCode navy/blue  
- Full rewrite of Nest/Next  
- Fake DRM claims  

## 4. Git hygiene note

Working tree currently contains many unrelated modified/untracked files. Admin V2 implementation should:

- Use a clean feature branch from agreed base  
- Only include intentional V2 commits  
- Not commit `.env` or secrets  

## 5. Approval gate

**Stop here until product/architecture approval of:**

1. IA (`03`)  
2. Design system direction (`04`)  
3. Refund workflow including SpotPlayer limitation honesty (`07`)  
4. RBAC migration (`06`)  
5. Roadmap waves (`09`)  

Then start coding with Wave A (refund entitlement) or Wave C (shell) per preferred risk appetite — **Wave A recommended first**.
