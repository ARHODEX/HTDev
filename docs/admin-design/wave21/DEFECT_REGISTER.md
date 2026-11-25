# Wave 21 — Defect Register

Tip base: `4632e4bdf38982420b787be6b1610153aeed6ed9` · 2026-11-25

| ID | Severity | Area | Status | Notes |
|----|----------|------|--------|-------|
| W21-001 | High | AI Studio | Fixed | JSON FactGrid dumps replaced with panels |
| W21-002 | High | Integrations/Google | Fixed | Raw JSON status cards replaced |
| W21-003 | High | Staff/Roles | Fixed | Mutation panels ported |
| W21-004 | Med | Settings | Fixed | Full TailAdmin SystemConfig workspace on `/settings` (table, drawer, typed controls, hub-only guards) |
| W21-005 | Med | Hydration | Open | Occasional locale date hydration noise — monitor |
| W21-006 | Med | QA evidence | Open | Full viewport/dark matrix incomplete; partial screenshots in `screenshots/` |
| W21-007 | Low | AI CSS | Open | Ported panels use utility classes; not full Disinab chrome |
| W21-008 | High | Runtime | Fixed | Next 16 + next-intl 307 loop when admin bound to `127.0.0.1` — bind `localhost` |
| W21-009 | High | Commerce | Fixed | `/admin/orders` 500 — DB missing `Order.adminRefundDecidedAt`; resolved via isolated `zharfa_wave21` migrate+seed |
| W21-010 | Med | External | Open | SMS.ir / SpotPlayer / xAI / GSC credentials absent — boundaries honest; no fake success |
| W21-011 | Low | PARTIAL routes | Open | `/account`, `/instructor-sessions` depth, `/journal/automation` cron ops — functional but not fully polished |
