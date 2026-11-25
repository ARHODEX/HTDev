# Wave 21 — Visual QA

Runtime: `http://localhost:3100` · OWNER session · Light theme sampled 2026-11-25

## Captured (authenticated)

| Viewport (approx) | Route | File |
|-------------------|-------|------|
| ~1280 desktop | `/` dashboard | `screenshots/dashboard-light.png` |
| ~1280 desktop | `/orders` | `screenshots/orders-light.png` |
| ~1280 desktop | `/settings` (payments) | `screenshots/settings-payments-light.png` |
| ~1280 desktop | `/ai-studio/settings` | `screenshots/ai-studio-settings-light.png` |

## Observations

- RTL Persian shell; brand DXCode Control present
- Financial amounts use Toman presentation (`میلیون تومان`)
- Orders table: status chips, gateway labels, Persian dates
- Settings: category nav + editable DB fields; env secrets read-only/masked
- AI Studio settings: no secret echo; clear/test/save actions present
- Mobile drawer control present (`باز و بسته کردن منو`)

## Not yet captured

- Dark theme systematic pass
- 1440×900 / 768×1024 / 390×844 formal matrix for all 75 routes
