# Wave 13 — Visual / UX Defect Register

| ID | Sev | Area | Finding | Disposition |
| --- | --- | --- | --- | --- |
| W13-D1 | P1 | Staff UX | Create membership required opaque `userId` only | **Fixed** — phone / userId segmented lookup |
| W13-D2 | P1 | Roles bootstrap | Only `support_readonly` system template | **Fixed** — content/finance/support/video templates + bootstrap script |
| W13-D3 | P2 | Access denied | Sparse not-found without dashboard link | **Fixed** — Premium header + CTA group |
| W13-D4 | P2 | a11y | `aria-labelledby` targets missing on staff/roles | **Fixed** — `AdminPageHeader` `titleId` |
| W13-D5 | P2 | CSS | Roles matrix / actions weak on narrow viewports | **Fixed** — wrap, overflow, mobile grid |
| W13-D6 | P0 | Visual evidence | Authenticated screenshots not captured (IDE browser cannot hit host localhost) | **Open** — host manual gate |
| W13-D7 | P2 | Deferred | SpotPlayer revoke / gateway refund / GA4 / OAuth / mass migration | Tracked, out of scope |

Confirmed API permission UX (not visual): finance cannot open articles/settings/staff; content cannot open orders/settings — **PASS** via live OTP sessions on `:4031`.
