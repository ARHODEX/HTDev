# Weekly journal content automation

OWNER-authorized pipeline that publishes up to **3** SEO journal articles per week from a curated keyword bank (Python / Flutter / Security).

## Flow

1. BullMQ queue `zharfa-content`, job `content-weekly-batch` (cron default `0 9 * * 1`)
2. Pick next ACTIVE keywords by `lastUsedAt` + `priority`
3. Fetch allowlisted sources (official docs / OWASP)
4. Write with OpenAI (`OPENAI_API_KEY` or Admin → Integrations) or **editorial fallback**
5. QA gate (length, SEO meta, anti-cliché, outline coverage, scannable blocks)
6. Auto-publish `Article` when `CONTENT_AUTO_PUBLISH=true`
7. Best-effort Next.js cache purge via `POST /api/internal/revalidate` (needs `INTERNAL_SECURITY_TOKEN` + `WEB_ORIGIN`)

## Admin

- UI: `/admin/journal/automation`
- API: `GET /admin/content-automation/status`, `POST /admin/content-automation/run`
- Internal: `POST /internal/content/run-weekly` (`x-internal-token`)

## Env

| Var | Default | Meaning |
| --- | --- | --- |
| `CONTENT_AUTO_WEEKLY_ENABLED` | `true` | Register cron + worker in API |
| `CONTENT_AUTO_WEEKLY_LIMIT` | `3` | Max articles per batch |
| `CONTENT_AUTO_PUBLISH` | `true` | Publish immediately after QA pass |
| `CONTENT_AUTO_WEEKLY_CRON` | `0 9 * * 1` | BullMQ repeat pattern |
| `OPENAI_API_KEY` / Integrations | — | Prefer live model; else fallback |
| `INTERNAL_SECURITY_TOKEN` | — | Cache purge + internal run |

## Seed keyword slate (week order by priority)

1. امنیت API OWASP Top 10  
2. مدیریت State در فلاتر (Riverpod / BLoC)  
3. asyncio در پایتون  
4. امنیت JWT  
5. Dio + API در فلاتر  
6. FastAPI  
7. BOLA  
8. pytest  
9. RTL و فارسی در فلاتر  

Sources: `docs.python.org`, `fastapi.tiangolo.com`, `docs.flutter.dev`, `riverpod.dev`, `pub.dev/packages/dio`, OWASP API Top 10 / JWT / REST cheat sheets.

## Ops notes

- Failed QA → run `FAILED`, article not published.
- Re-running the same keyword updates the same `suggestedSlug` article.
- Disable with `CONTENT_AUTO_WEEKLY_ENABLED=false`.
- Quality without OpenAI is lower; set a key when budget allows.
