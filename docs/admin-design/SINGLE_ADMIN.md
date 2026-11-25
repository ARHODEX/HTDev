# Single admin UX

DXCode has **one** admin panel: `@zharfa/admin` (TailAdmin + DXCodeGlassTheme), mounted **same-origin** at **`/admin` on port 3000**.

There is no separate admin origin for daily use. Loopback `:3100` is an internal rewrite target only (started automatically by the web `dev` script).

The legacy Disinab admin under `apps/web` (`shell--admin`, `disinab-admin`, `AdminSidebar`, «DXCode Control» command center) is **retired**. Storefront routes no longer render that UI.

## How to open admin

```bash
# API as usual, then one command for storefront + student auth + TailAdmin:
pnpm --filter @zharfa/web dev
# → http://localhost:3000          (storefront, /login, /dashboard)
# → http://localhost:3000/admin    (TailAdmin — OWNER/staff only)
```

Equivalent: `pnpm web:dev` from the repo root.

Optional (TailAdmin-only HMR on loopback; not needed daily):

```bash
pnpm admin:dev   # localhost:3100 with basePath /admin — used by web rewrites
```

## Env

| Variable | Default (dev) | Role |
|----------|---------------|------|
| `WEB_ORIGIN` / `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Public storefront + admin origin |
| `NEXT_PUBLIC_ADMIN_URL` / `ADMIN_APP_URL` | `http://localhost:3000` | Public admin links (same origin) |
| `ADMIN_INTERNAL_URL` | `http://localhost:3100` | Server-only rewrite target for `/admin/*` |

Session cookie remains `zharfa_session` (shared on the storefront host).

## Access control

| Who | `/admin` on :3000 |
|-----|-------------------|
| OWNER (or STAFF when `ADMIN_RBAC_V1`) with `zharfa_session` | TailAdmin UI |
| Not logged in / not admin | Public **404** (rewrite → `/internal-missing`) — **no** admin/access copy, **no** redirect to :3100 |
| Students | `/dashboard` only — `/admin` unavailable |

Sign-in for managers: storefront **`/login`** (same OTP / `zharfa_session`), then open `/admin`.

## What happened to old routes

| Old (apps/web) | Behavior |
|----------------|----------|
| `/admin`, `/admin/*` | Same-origin rewrite → `@zharfa/admin` (`basePath: /admin`) |
| `/dashboard/admin`, `/dashboard/admin/*` | 302 → `/admin…` on :3000 |
| `/api/admin/*` | Unchanged BFF proxies on web (Nest still authoritative) |
| Storefront `/courses`, `/journal`, `/paths`, `/dashboard` | Intact on :3000 |

## What happened to `apps/admin`

`@zharfa/admin` remains the TailAdmin + DXCodeGlassTheme Next app (Next 16 / Tailwind 4). It is **not** a second public origin:

- `basePath: "/admin"`
- Started on loopback by `apps/web`’s `dev` script
- Browser always uses `http://localhost:3000/admin`

## Do not

- Reintroduce `AdminShell` / `shell--admin` pages in `apps/web`
- Run two parallel admin UIs in the browser
- Tell people to open `http://localhost:3100` for daily work
- Hard-redirect storefront `/admin` to a separate port
