import type { AdminNavBadges } from "./admin";

/** Map TailAdmin path (`/tickets`) → API badge key (`/admin/tickets`). */
export function adminBadgePath(appPath: string): string {
  const clean = appPath.replace(/\/$/, "") || "/";
  if (clean === "/") return "/admin";
  return clean.startsWith("/admin") ? clean : `/admin${clean}`;
}

export function badgeCount(
  badges: AdminNavBadges,
  appPath: string,
): number {
  return badges[adminBadgePath(appPath)] ?? 0;
}

export function sumBadgeCounts(
  badges: AdminNavBadges,
  appPaths: string[],
): number {
  return appPaths.reduce((sum, path) => sum + badgeCount(badges, path), 0);
}

/** Locale digits; caps the visible count at 99+. */
export function formatBadgeCount(locale: string, count: number): string {
  const tag = locale === "en" ? "en-US" : "fa-IR";
  if (count <= 0) return "";
  if (count > 99) return `${(99).toLocaleString(tag)}+`;
  return count.toLocaleString(tag);
}
