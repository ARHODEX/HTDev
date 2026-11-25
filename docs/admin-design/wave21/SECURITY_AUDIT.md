# Wave 21 — Security Audit

Tip: `b4d96612828206c62ff453cff8d2dbbb1ffb5cdf` · 2026-11-25 04:01 UTC

## Controls preserved

- OTP sign-in BFF (`/api/auth/otp/*`)
- Session cookie HttpOnly / SameSite=Lax
- `requireAdminPage` + Nest permission checks on every admin API
- OWNER bypass + STAFF membership model unchanged
- AI publish requires human review endpoints
- API keys accepted only as write-only secrets (masked status in UI)

## Frontend permission UX

`AdminAccessProvider` mirrors OWNER/permissions for disabling controls. **Nest rejects unauthorized mutations** regardless of UI state.

## Residual risks

- Browser QA of STAFF-denied routes still needed for evidence.
- Settings secret fields must remain write-only when full editor lands.
