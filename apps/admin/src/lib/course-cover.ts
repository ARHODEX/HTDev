import { publicWebUrl } from "./site-url";

/**
 * Resolve a course cover for admin list/detail.
 * Prefer `coverAsset`; fall back to seeded artwork under `/artwork/courses/{slug}.svg`.
 * Absolute `/media/…` paths are served by the public web origin.
 */
export function courseCoverSrc(
  coverAsset: string | null | undefined,
  slug: string,
): string {
  const raw = coverAsset?.trim();
  if (raw) {
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("/media/")) {
      return `${publicWebUrl()}${raw}`;
    }
    return raw;
  }
  return `/artwork/courses/${slug}.svg`;
}
