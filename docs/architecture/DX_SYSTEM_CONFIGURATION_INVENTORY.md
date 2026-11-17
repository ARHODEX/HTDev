# DX System Configuration Inventory

**Status:** Living document — source of truth for `/admin/settings` (مرکز تنظیمات)  
**Last audited:** 2026-11-17  
**Scope:** Monorepo root (`apps/api`, `apps/web`, `apps/worker`, `packages/*`, compose, env examples)  
**Rule:** No fictional integrations. Secrets never appear in Admin API responses.

## Precedence model

| Priority | Source | Behavior |
|----------|--------|----------|
| 1 | Environment / secret manager | Authoritative for deployment-controlled secrets and infra. Admin cannot falsely override. |
| 2 | Database (domain tables or `SystemConfigEntry`) | Operational flags and explicitly permitted credentials (encrypted). |
| 3 | Built-in defaults | Safe fallbacks only. |

**Hybrid keys:** When env is set, runtime uses env; Admin UI shows `source=environment` and rejects secret/value writes that would pretend to override. Empty DB secret + present env → status PRESENT (env).

**Reload policy:**

| Class | Effect |
|-------|--------|
| Domain DB flags (payments, SpotPlayer, finance, VOD security, SMS DB overrides, OpenAI model) | Next request / next resolve — no restart |
| Content-automation schedule (`CONTENT_AUTO_WEEKLY_*` / DB) | Boot-time queue registration — **restart-required** for cron/enable changes |
| Infra secrets (`DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, VOD crypto) | Env-only — restart / redeploy |

## Encryption

- Dedicated key: `SYSTEM_CONFIG_ENCRYPTION_KEY` (≥32 chars), independent of `SESSION_SECRET` / VOD secrets.
- Algorithm: AES-256-GCM (`iv:tag:ciphertext` hex).
- Missing/invalid key → **fail closed** on secret writes (never plaintext in DB).
- Legacy domain crypto (`SpotPlayerSetting`, `IntegrationCredential`) continues to use `credential-crypto.ts` (`SESSION_SECRET` / `SPOTPLAYER_CRYPTO_SECRET`).

## Existing domain stores (do not duplicate)

| Model | Secrets? | Admin surface |
|-------|----------|---------------|
| `PaymentGatewaySetting` | No (merchant secrets stay in env) | `/admin/payments` + Settings hub |
| `SpotPlayerSetting` | Yes (`apiKeyEncrypted`) | `/admin/spotplayer` + Settings hub |
| `IntegrationCredential` | Yes | `/admin/integrations` + Settings hub |
| `PlatformFinanceSetting` | No | Settings → عمومی / مالی |
| `VideoSecuritySetting` | No | Settings → فایل و رسانه |
| `SystemConfigEntry` | Optional encrypted | Settings center (SMS, AI ops, general) |

---

## Category A — پرداخت و امور مالی

| Key | Source | Consumer | Secret | Admin editable | Required | Env | Safe meta |
|-----|--------|----------|--------|----------------|----------|-----|-----------|
| `ZARINPAL_MERCHANT_ID` | env | `zarinpal.adapter.ts` | yes | no (env) | if live | both | present/missing |
| `ZARINPAL_SANDBOX` | env | zarinpal adapter | no | partial (DB `sandboxMode`) | opt | both | yes |
| `ZARINPAL_TECHNICAL_ENABLED` | env (code) | zarinpal adapter | no | partial (DB) | opt | code | yes |
| `AQAYE_PARDAKHT_PIN` | env | aqaye adapter | yes | no | prod if not sandbox | both | present/missing |
| `AQAYE_PARDAKHT_SANDBOX` | env | aqaye + seed | no | partial (DB) | opt | both | yes |
| `AQAYE_PARDAKHT_TECHNICAL_ENABLED` | env (code) | aqaye adapter | no | partial (DB) | opt | code | yes |
| `PAYMENT_MOCK_HOOKS` | env | gateway-registry | no | no | must false prod | both | yes |
| `API_PUBLIC_URL` | env | commerce callbacks | no | no | prod | both | yes |
| `payment.*.technicalEnabled` | DB | gateway registry | no | yes | — | — | yes |
| `payment.*.checkoutVisible` | DB | gateway registry | no | yes | — | — | yes |
| `payment.*.isDefault` | DB | gateway registry | no | yes | — | — | yes |
| `payment.*.sandboxMode` | DB | checkout | no | yes | — | — | yes |
| `finance.defaultInstructorCommissionBps` | DB `PlatformFinanceSetting` | instructor-finance | no | yes | — | — | yes |
| `finance.minWithdrawalToman` | DB | instructor-finance | no | yes | — | — | yes |
| `finance.settlementDays` | DB | instructor-finance | no | yes | — | — | yes |
| `finance.unassignedOrderRule` | DB | instructor-finance | no | yes | — | — | yes |

**Hardcoded bases:** ZarinPal sandbox/live hosts; Aqaye `https://panel.aqayepardakht.ir`.

---

## Category B — پیامک و اطلاع‌رسانی

| Key | Source | Consumer | Secret | Admin editable | Required | Notes |
|-----|--------|----------|--------|----------------|----------|-------|
| `SMS_IR_API_KEY` / `sms.sms_ir.api_key` | env wins → DB encrypted | `sms-ir-messaging.provider.ts` | yes | hybrid | prod api | DB only if env empty |
| `SMS_IR_OTP_TEMPLATE_ID` / `sms.sms_ir.otp_template_id` | env wins → DB | same | no | hybrid | prod api | numeric |
| `SMS_IR_OTP_PARAMETER_NAME` / `sms.sms_ir.otp_parameter_name` | env wins → DB | same | no | hybrid | opt | default `CODE` |
| `NOTIFY_RATE_LIMIT` | env | notifications/rate-limit | no | no | opt | restart |
| `NOTIFY_RATE_WINDOW_MS` | env | same | no | no | opt | restart |

Non-OTP SMS / email paths: **console log only** (no SMTP provider implemented).

---

## Category C — ایمیل

| Key | Status |
|-----|--------|
| SMTP / provider API | **Not implemented** — `sendEmail` logs to console |
| Admin support | Metadata-only: status `not_implemented` |

---

## Category D — سرویس‌های خارجی و API

| Key | Source | Consumer | Secret | Admin editable |
|-----|--------|----------|--------|----------------|
| SpotPlayer API key | env wins → DB | spotplayer + worker | yes | hybrid |
| `SPOTPLAYER_LICENSE_ENDPOINT` | env / DB | spotplayer | no | hybrid |
| `SPOTPLAYER_MOCK_*` | env | spotplayer | no | no |
| `SPOTPLAYER_CRYPTO_SECRET` | env | credential-crypto | yes | no |
| Google OAuth client | DB `IntegrationCredential` | google-connect | yes | yes |
| OpenAI API key | DB overrides env | integrations / AI | yes | yes |
| Anthropic | UI stub only | — | — | not active |

---

## Category E — احراز هویت و امنیت

| Key | Source | Secret | Admin editable | Notes |
|-----|--------|--------|----------------|-------|
| `SESSION_SECRET` | env | yes | no | immutable |
| `OTP_PEPPER` | env | yes | no | immutable |
| `INTERNAL_SECURITY_TOKEN` | env | yes | no | immutable |
| `AUTH_RATE_LIMIT` / `AUTH_RATE_WINDOW_MS` | env | no | no | restart |
| `ALLOW_INSECURE_HTTP` | env | no | no | dangerous |
| `ENABLE_HSTS` | env | no | no | restart |

---

## Category F — فایل، ذخیره‌سازی و رسانه

| Key | Source | Secret | Admin editable | Notes |
|-----|--------|--------|----------------|-------|
| `VIDEO_STORAGE_BACKEND` | env | no | no | `minio` throws (fail-closed) |
| `VIDEO_*_ROOT` | env | no | no | paths |
| `VOD_CONTENT_KEY_SECRET` | env | yes | no | immutable |
| `VOD_SESSION_IP_HMAC_SECRET` | env | yes | no | immutable |
| `VOD_BFF_CREDENTIAL_SECRET` | env | yes | no | immutable |
| `VOD_OPS_RETENTION_*` | env | no | no | restart |
| `MEDIA_UPLOAD_DIR` | env | no | no | |
| `TICKET_ATTACHMENT_ROOT` | env | no | no | |
| `CLAMAV_*` / `CLAMD_*` | env | no | no | |
| `S3_*` | example only | yes | no | **not wired in app code** |
| `video.security.*` | DB `VideoSecuritySetting` | no | yes | concurrent sessions, TTL, watermark, segment mode |

---

## Category G — هوش مصنوعی

| Key | Source | Secret | Admin editable | Notes |
|-----|--------|--------|----------------|-------|
| OpenAI key | IntegrationCredential / env | yes | yes | existing |
| `OPENAI_MODEL` / `ai.openai.model` | env wins → DB | no | hybrid | default `gpt-4o-mini` |
| `CONTENT_AUTO_WEEKLY_*` / `ai.content_auto.*` | env wins → DB | no | hybrid | cron/enable restart-required |
| Anthropic | stub | — | no | adapter inactive |

---

## Category H — زیرساخت و عملیات

| Key | Source | Secret | Admin editable |
|-----|--------|--------|----------------|
| `DATABASE_URL` / `POSTGRES_*` | env / compose | yes | **never** |
| `REDIS_URL` | env | maybe | **never** |
| `API_PORT` / `WORKER_HEALTH_PORT` | env | no | no |
| BullMQ queues | code + Redis | — | no |
| `FFMPEG_PATH` / `FFPROBE_PATH` | env | no | no |

---

## Category I — تنظیمات عمومی سیستم

| Key | Source | Secret | Admin editable | Notes |
|-----|--------|--------|----------------|-------|
| `WEB_ORIGIN` | env | no | no | |
| `NEXT_PUBLIC_SITE_URL` | env | no | no | |
| `NEXT_PUBLIC_API_URL` | env | no | no | |
| `API_INTERNAL_URL` | env | no | no | |
| `PUBLIC_WEB_ORIGIN` | env (code) | no | no | |
| `MAINTENANCE_MODE` | env | no | no | middleware; restart |
| `general.support_email` | DB SystemConfigEntry | no | yes | optional display |
| `general.support_telegram` | DB SystemConfigEntry | no | yes | optional display |

---

## Counts (discovery snapshot)

| Metric | Count |
|--------|------:|
| Env / code configuration keys inventoried | ~83 |
| Logical categories (A–I) | 9 |
| Prisma config-related models (pre-center) | 6 |
| New DB store | `SystemConfigEntry` |
| Secret / sensitive keys | ~25 |
| Env-authoritative (immutable in Admin) | majority of infra + auth + VOD + payment merchant secrets |
| Database-managed (editable where permitted) | payment flags, SpotPlayer, integrations, finance, video security, SystemConfigEntry hybrids |
| Integrations not implemented | Email/SMTP, S3/MinIO app adapter, Anthropic adapter |

## Admin hubs (pre-existing)

- `/admin/payments`, `/admin/spotplayer`, `/admin/integrations`, `/admin/seo/google`
- `/admin/journal/automation` (read-only env status)
- `/admin/vod-ops`, `/admin/security`, `/admin/cms`

**Unified entry:** `/admin/settings` — مرکز تنظیمات
