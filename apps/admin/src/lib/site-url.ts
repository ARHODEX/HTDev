/** Public marketing site (journal preview, home CMS preview). */
export function publicWebUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.WEB_ORIGIN?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

/** Absolute URL on the public web origin, or `null` when path/slug is missing. */
export function publicWebHref(
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized === "/") return publicWebUrl();
  return `${publicWebUrl()}${normalized}`;
}

export function siteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_ADMIN_URL ??
    process.env.ADMIN_URL ??
    process.env.VERCEL_URL;
  if (explicit) {
    const raw = explicit.startsWith("http") ? explicit : `https://${explicit}`;
    return raw.replace(/\/$/, "");
  }
  return "http://localhost:3100";
}