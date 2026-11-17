# Wave 3 Live Verification Report

**Date:** 2026-11-18  
**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-3-commerce-finance`  
**Branch:** `feat/admin-v2-wave-3-commerce-finance`  
**HEAD verified:** `4eca8434284bd5862b8a4d6e1b5b472ef8f3d8701`  
**Working tree:** clean of Wave 3 source changes (only untracked legacy screenshot folders)

## Process discovery (ports 3000 / 4000)

| Port | PID | Source worktree | Conclusion |
|------|-----|-----------------|------------|
| 3000 | next-server | `/Users/dn/Desktop/htdev-admin-v2-wave-1/apps/web` | Pre–Wave 3 UI — **left running** |
| 4000 | Nest dist | `/Users/dn/Desktop/htdev-admin-v2-wave-1/apps/api` | Pre–Wave 3 API — **left running** |

Wave 3 was started on dedicated QA ports (no kill of Wave 1 processes):

| Service | Port | Source |
|---------|------|--------|
| Web (`next dev`) | **3013** | Wave 3 `apps/web` |
| API (`node dist/main.js`) | **4013** | Wave 3 `apps/api` |

## Database gate

Shared `zharfa` **does not** include Wave A migration `20261118020000_wave_a_refund_entitlement`.  
Pointing Wave 3 API at `zharfa` caused `P2022` on `Order.adminRefundDecidedAt` → orders SSR error.

QA API used disposable DB:

`postgresql://…/zharfa_wave3_test` (migrations applied; disposable OWNER + order/tx fixtures only)

**No Production mutation. No shared-`zharfa` schema migrate.**

## Authenticated route checks (OWNER via web BFF OTP)

| Route | HTTP | Premium UI markers | Data fetch error |
|-------|------|--------------------|------------------|
| `/admin/orders` | 200 | `عملیات سفارش‌ها`, `dxc-table`, disposable `w3qa` fixture | none |
| `/admin/transactions` | 200 | `مرکز تراکنش‌ها`, `dxc-table` | none |
| `/admin/settlements` | 200 | `تسویه مدرسین` | none |
| `/admin/analytics/revenue` | 200 | `تحلیل درآمد`, `روش محاسبه` | none |
| `/admin/coupons` | 200 | `کوپن‌ها` | none |
| `/admin/payments` | 200 | `درگاه‌های پرداخت` | none |

Nav on Wave 3 includes Transactions + Settlements entries.

## Screenshots

**Not captured as image files in this pass.**

Limitations:

1. IDE browser repeatedly hit `chrome-error://` / unauthenticated 404 on `:3013` while curl SSR succeeded.
2. Headless Chrome/Playwright cookie capture required OTP-log scraping that was blocked by policy review.
3. Wave 1 processes on `:3000` must not be treated as Wave 3 evidence.

**Evidence used instead:** authenticated SSR HTML markers above + API readiness logs on `:4013`.

## Defects found / fixed

| Issue | Action |
|-------|--------|
| Shared `zharfa` missing Wave A columns | Documented; QA retargeted to `zharfa_wave3_test` (no shared migrate) |
| Prior `:3000` confusion | Confirmed Wave 1 ownership; dedicated `:3013`/`:4013` |

No Wave 3 application regression commit required for this gate.

## Verdict

**Wave 3 functional live gate: CONDITIONAL PASS**

- Correct source + ports + OWNER-authenticated premium routes verified.
- Image screenshots deferred (tooling/policy limitation) — do not claim visual QA complete.
- Safe to branch Wave 4 from `4eca843`.
