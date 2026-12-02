import { publicWebUrl } from "./site-url";

/** Matches `basePath` in `next.config.ts`. Public files are served under it. */
const ADMIN_BASE = "/admin";

/**
 * Artwork in `public/` is requested as `/admin/artwork/…` because the admin
 * app is mounted with `basePath`. A root `/artwork/…` URL 404s and the
 * browser draws a broken image.
 */
function adminPublicPath(path: string): string {
  if (path.startsWith(`${ADMIN_BASE}/`)) return path;
  return `${ADMIN_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Turn a stored asset path into a URL the admin browser can load.
 * The saved value stays a public path (`/artwork/…`, `/media/…`).
 * Artwork ships in this app's `public/` folder and must be requested under `basePath`.
 * Uploaded media is served by the storefront.
 */
export function previewAssetSrc(stored: string | null | undefined): string {
  const raw = stored?.trim() ?? "";
  if (!raw) return "";
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (raw.startsWith("/media/")) return `${publicWebUrl()}${raw}`;
  if (raw.startsWith("/artwork/") || raw.startsWith(`${ADMIN_BASE}/artwork/`)) {
    const path = raw.startsWith(ADMIN_BASE) ? raw.slice(ADMIN_BASE.length) : raw;
    return adminPublicPath(path);
  }
  return raw;
}

/**
 * Resolve a course cover for admin list/detail.
 * Prefer `coverAsset`; fall back to seeded artwork under `/artwork/courses/{slug}.svg`.
 */
export function courseCoverSrc(
  coverAsset: string | null | undefined,
  slug: string,
): string {
  const raw = coverAsset?.trim();
  if (raw) return previewAssetSrc(raw);
  return adminPublicPath(`/artwork/courses/${slug}.svg`);
}
