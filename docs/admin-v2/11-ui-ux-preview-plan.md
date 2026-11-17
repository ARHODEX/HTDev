# 11 — UI/UX Preview Plan

**Goal:** Validate Premium look & IA before touching all production admin routes.

## 1. Recommended preview approach (after approval)

| Option | Description | Risk |
|--------|-------------|------|
| **A. Flagged route** `/admin-v2-preview/*` | OWNER-only mirror pages using DS components + same APIs | Low if isolated |
| **B. Story/canvas static** | Cursor Canvas or internal styleguide page with mock **structural** data labeled DEMO | Low; must not ship as ops UI |
| **C. Branch-only restyle** | Restyle `/admin` on feature branch | Medium — merges carefully |

**Recommendation:** A for interactive flows (orders/refund), B for pure visual DS review.

This documentation phase creates **neither** route.

## 2. Prototype pages to design first

1. Dashboard  
2. Courses list  
3. Course edit workspace  
4. Order detail + refund  
5. Instructor session review  
6. Roles & permissions  

## 3. Screenshots / recordings needed from OWNER (Dev)

| # | Artifact | Type | Why |
|---|----------|------|-----|
| 1 | Full admin nav expanded | SS | Density / grouping |
| 2 | Dashboard with real Dev data | SS | KPI reality |
| 3 | Course edit all tabs | Rec | Workflow length |
| 4 | Order PAID detail + licenses | SS | Refund UI baseline |
| 5 | Refund attempt today (if any) | Rec | Current gaps |
| 6 | Session review queue + action | Rec | Media review needs |
| 7 | SpotPlayer admin + license row | SS | License fields |
| 8 | VOD ops alerts | SS | Alerts hub inputs |
| 9 | Settings + Integrations | SS | Merge IA |
| 10 | Mobile admin drawer | SS | Responsive |
| 11 | Instructor portal (contrast) | SS | Boundary vs admin |
| 12 | Non-owner hitting /admin | SS | 404 behavior |

Do **not** send Production secrets, tokens, or personal customer data.

## 4. Visual QA checklist for previews

- [ ] Tokens match `tokens.css` / BRANDING  
- [ ] No purple-on-white / cream cliché themes  
- [ ] Tables readable at 1280 and 375 widths  
- [ ] Focus rings visible  
- [ ] Empty/Error/Loading distinct  
- [ ] Persian truncation/overflow handled  

## 5. Handoff to implementation

After preview sign-off:

1. Lock DS component APIs  
2. Start Wave C shell on feature branch  
3. Port one prototype page at a time with feature flag if needed  
