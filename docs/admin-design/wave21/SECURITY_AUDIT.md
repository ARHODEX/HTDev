# Wave 21 — Security Audit

Tip base: `4632e4bdf38982420b787be6b1610153aeed6ed9` · 2026-11-25

## Controls preserved

- OTP sign-in BFF (`/api/auth/otp/*`)
- Session cookie HttpOnly / SameSite=Lax
- `requireAdminPage` + Nest permission checks on every admin API
- OWNER bypass + STAFF membership model unchanged
- AI publish requires human review endpoints
- API keys accepted only as write-only secrets (masked status in UI)
- System Settings editor: secret keep/replace/clear; never renders stored secret plaintext

## Frontend permission UX

`AdminAccessProvider` mirrors OWNER/permissions for disabling controls. **Nest rejects unauthorized mutations** regardless of UI state.

## Verified locally

- OWNER OTP login against disposable `zharfa_wave21`
- Settings PATCH gated by `settings.manage` in UI; Nest remains authority
- AI Studio settings form does not echo existing API key

## Residual risks

- STAFF-denied route matrix still needs authenticated evidence
- Hydration warning observed on `/tickets` (W21-005) — UX, not authz
- External providers (SMS.ir, SpotPlayer, xAI, GSC) unconfigured — fail closed / DEV OTP only
