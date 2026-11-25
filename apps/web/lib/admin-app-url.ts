/**
 * Public admin UX is TailAdmin (`@zharfa/admin`) mounted same-origin at `/admin`
 * on the storefront port (default :3000). Internal rewrite may target loopback
 * `ADMIN_INTERNAL_URL` — browsers never need :3100.
 */

export function adminAppOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.WEB_ORIGIN?.trim() ||
    process.env.NEXT_PUBLIC_ADMIN_URL?.trim() ||
    process.env.ADMIN_APP_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

/** Loopback origin used by Next rewrites (not for browser redirects). */
export function adminInternalOrigin(): string {
  const raw =
    process.env.ADMIN_INTERNAL_URL?.trim() || "http://localhost:3100";
  return raw.replace(/\/$/, "");
}

/**
 * Normalize storefront paths `/admin…` or `/dashboard/admin…` → public
 * TailAdmin paths (always under `/admin` with basePath).
 */
export function toPublicAdminPath(pathname: string): string {
  let rest = pathname.split("?")[0] || "/";
  if (rest === "/dashboard/admin" || rest.startsWith("/dashboard/admin/")) {
    rest = `/admin${rest.slice("/dashboard/admin".length)}` || "/admin";
  }
  if (rest === "/admin" || rest.startsWith("/admin/")) return rest;
  return rest.startsWith("/") ? `/admin${rest}` : `/admin/${rest}`;
}

/** @deprecated Use toPublicAdminPath — kept for older call sites. */
export function toTailAdminPath(pathname: string): string {
  return toPublicAdminPath(pathname);
}

/** Absolute same-origin admin URL; preserves query string. */
export function adminAppAbsoluteUrl(
  pathname: string,
  search: string = "",
): string {
  const path = toPublicAdminPath(pathname);
  const qs =
    search && search !== "?"
      ? search.startsWith("?")
        ? search
        : `?${search}`
      : "";
  return `${adminAppOrigin()}${path}${qs}`;
}

export function isLegacyAdminUiPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/dashboard/admin" ||
    pathname.startsWith("/dashboard/admin/")
  );
}

/** True for UI mounts that should proxy to TailAdmin (not `/api/admin`). */
export function isAdminUiMountPath(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return false;
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/dashboard/admin" ||
    pathname.startsWith("/dashboard/admin/")
  );
}
