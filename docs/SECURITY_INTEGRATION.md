# Security history on the unified candidate

Both source heads are ancestors. The last column identifies tests changed by the original commit. Ancestry establishes inclusion. Behavioral acceptance depends on executed gates and the deployment rehearsal.

| Commit | Change | Candidate files differing from this commit among its touched paths | Original test evidence (filename) |
|---|---|---|---|
| 4fcf0726e7 | fix(security): harden Redis-backed authentication rate limiting | 2 / 2 | rate-limit.security.spec.ts |
| 683d10bc66 | fix(deps): patch vulnerable PostCSS Multer and Effect dependencies | 2 / 2 | Reviewed in integrated gates |
| efff56e1dd | fix(deps): patch Prisma deepmerge-ts security vulnerability | 2 / 2 | Reviewed in integrated gates |
| 567146bad4 | test(security): verify order and ticket resource ownership | 1 / 1 | resource-ownership.security.spec.ts |
| 02b1e32656 | fix(security): serialize refund entitlement revocation and test concurrent refunds | 1 / 2 | course-entitlement.wave-a.integration.spec.ts |
| 3b540a688e | fix(security): recover failed refund entitlement and ledger operations | 1 / 2 | refund-recovery.security.spec.ts |
| 5b087e5e88 | fix(security): harden payment callback concurrency and side-effect idempotency | 2 / 2 | payment-concurrency.security.integration.spec.ts |
| beb78aadb6 | fix(security): enforce atomic OTP issuance and destination cooldown | 2 / 2 | otp-concurrency.security.integration.spec.ts |
| 09e06de396 | fix(security): bound Redis command timeouts and verify rate limiter reconnection | 1 / 2 | redis-reconnection.security.integration.spec.ts |
| 2eaa86c322 | fix(security): harden session validation CSRF and logout revocation handling | 7 / 12 | session.security.spec.ts, bff-csrf.security.spec.ts, admin-logout.security.spec.ts, logout.security.spec.ts, vitest.admin-security.config.mts |
| a149f05b80 | fix(security): enforce atomic rolling daily OTP destination quota | 1 / 2 | otp-concurrency.security.integration.spec.ts |
| 000b915422 | fix(security): verify OTP ownership before disclosing account state | 1 / 2 | account-enumeration.security.spec.ts |
| 2eb0a61364 | fix(security): authorize course uploads before multipart parsing and bound multipart fields | 2 / 4 | video-upload.security.spec.ts |
| 1e8ae61ff6 | fix(security): validate attachment encoding and enforce malware scanner fail-closed policy | 1 / 4 | attachment-hardening.security.spec.ts |
| 2ee5a9b875 | fix(security): stream private video uploads and bound concurrent ingest | 3 / 11 | video-upload-streaming.security.spec.ts, video-upload.integration.spec.ts, video-upload.rules.spec.ts |
| 4e486071a9 | fix(security): harden private storage paths permissions and upload concurrency lifecycle | 2 / 5 | storage-hardening.security.spec.ts, video-upload-lifecycle.security.spec.ts |
| 8c4b41720f | test(security): verify real HTTP multipart authorization limits and temporary cleanup | 0 / 1 | video-upload-http.security.spec.ts |
| 3afa1da09f | fix(security): validate session credentials and require explicit logout confirmation | 2 / 6 | session-extraction.security.spec.ts |
| 632bfa7c4a | fix(security): pin research DNS destinations and bound outbound response lifecycle | 3 / 5 | research-network.security.spec.ts |
| 2c715edd30 | fix(security): correct research content-length validation and verify stream disposal | 0 / 2 | research-network.security.spec.ts |
| 401f06759f | fix(security): unify bounded DNS-pinned transport for competitor and SEO audits | 0 / 5 | bounded-research-http.security.spec.ts |
| 31fd261e76 | fix(security): protect content automation outbound fetches and internal job authentication | 4 / 7 | content-source.security.spec.ts |
| 0ae99cfe1a | fix(security): centralize constant-time internal API authentication | 0 / 4 | internal-token.security.spec.ts |
| 4fc717d8af | fix(security): restrict editorial source hosts and harden internal cache revalidation | 0 / 7 | content-source-allowlist.security.spec.ts, content-source.security.spec.ts, internal-revalidation.security.spec.ts |
| 38890f1fed | fix(security): restrict AI credential destinations and bound provider responses | 0 / 6 | grok.provider.spec.ts, provider-network.security.spec.ts |
| fd895c6300 | fix(security): bound OpenAI transport and prevent sensitive provider error disclosure | 0 / 2 | openai-provider.security.spec.ts |
| a408ee568c | fix(security): bound payment gateway transport and reject contradictory verification responses | 4 / 6 | aqayepardakht.adapter.spec.ts, aqayepardakht.client.spec.ts, payment-network.security.spec.ts |
| d29ed24ee2 | fix(security): preserve uncertain payment states for authoritative reconciliation | 2 / 4 | payment-verification-policy.security.spec.ts |
| 745f96e896 | fix(security): preserve pending payment UX and verify retry recovery against PostgreSQL | 5 / 5 | payment-concurrency.security.integration.spec.ts |
| 6b02070bf4 | fix(security): serialize checkout reservations and atomically persist gateway transactions | 2 / 4 | checkout-reservation.security.integration.spec.ts, checkout-reservation.security.spec.ts |
| 96b0860572 | fix(security): bound checkout requests and validate payment callback parameters | 3 / 4 | payment-callback-policy.security.spec.ts |
| 1063decfa8 | fix(security): bound checkout BFF responses and preserve uncertain payment outcomes | 1 / 3 | checkout-bff.security.spec.ts |
