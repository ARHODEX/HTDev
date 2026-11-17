import { ADMIN_NAV } from "../admin-nav";
import type { AdminBreadcrumbItem } from "./types";

export function buildAdminBreadcrumb(pathname: string): AdminBreadcrumbItem[] {
  const items: AdminBreadcrumbItem[] = [{ href: "/admin", label: "مرکز فرمان" }];
  if (pathname === "/admin" || pathname === "/admin/") {
    return [{ label: "مرکز فرمان" }];
  }

  const match = ADMIN_NAV.filter((item) => {
    if (item.exact) {
      return pathname === item.match || pathname === `${item.match}/`;
    }
    return pathname === item.match || pathname.startsWith(`${item.match}/`);
  }).sort((a, b) => b.match.length - a.match.length)[0];

  if (match) {
    items.push({
      href: match.href,
      label: match.label,
    });
    if (pathname !== match.href && pathname !== `${match.href}/`) {
      items.push({ label: "جزئیات" });
    }
  } else {
    items.push({ label: "صفحه" });
  }

  return items;
}
