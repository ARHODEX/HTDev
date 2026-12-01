import { apiBaseUrl, SESSION_COOKIE_NAME } from "./auth-constants";

export type AdminPermissionsPayload = {
  rbacEnabled: boolean;
  isOwner: boolean;
  isStaff: boolean;
  permissionVersion: number | null;
  permissions: string[];
  roleKeys: string[];
};

export function isAdminRbacV1Enabled(): boolean {
  return (
    process.env.ADMIN_RBAC_V1 === "true" || process.env.ADMIN_RBAC_V1 === "1"
  );
}

/** Explicit page policy, shared by server page gates and navigation. */
export const ADMIN_PAGE_PERMISSIONS: Record<string, string[]> = {
  "/admin": ["dashboard.read"],
  "/admin/account": [],
  "/admin/analytics/realtime": ["analytics.read"],
  "/admin/analytics/traffic": ["analytics.read"],
  "/admin/analytics/courses": ["analytics.read"],
  "/admin/analytics/revenue": ["analytics.revenue.read"],
  "/admin/activity": ["activity.read"],
  "/admin/security": ["security.read"],
  "/admin/courses": ["courses.read"],
  "/admin/categories": ["categories.read"],
  "/admin/topics": ["topics.read"],
  "/admin/paths": ["paths.read"],
  "/admin/instructors": ["instructors.read"],
  "/admin/instructor-sessions": ["instructor_sessions.read"],
  "/admin/orders": ["orders.read"],
  "/admin/transactions": ["transactions.read"],
  "/admin/settlements": ["instructor_finance.read", "instructor_withdrawals.manage"],
  "/admin/coupons": ["coupons.read"],
  "/admin/payments": ["payments.read", "payments.settings.manage"],
  "/admin/customers": ["customers.read"],
  "/admin/tickets": ["tickets.read"],
  "/admin/cms": ["cms.read"],
  "/admin/journal": ["articles.read"],
  "/admin/media": ["articles.read"],
  "/admin/journal/automation": ["automation.read"],
  "/admin/ai-studio": ["ai_studio.read"],
  "/admin/ai-studio/settings": ["ai_studio.read"],
  "/admin/ai-studio/history": ["ai_studio.read"],
  "/admin/ai-studio/research": ["ai_studio.research"],
  "/admin/ai-studio/articles": ["ai_studio.generate"],
  "/admin/ai-studio/courses": ["ai_studio.generate"],
  "/admin/ai-studio/review": ["ai_studio.review"],
  "/admin/ai-studio/planner": ["ai_studio.schedule.manage"],
  "/admin/ai-studio/audit": ["ai_studio.audit.read"],
  "/admin/seo": ["seo.read"],
  "/admin/seo/google": ["seo.manage"],
  "/admin/vod-ops": ["vod.read"],
  "/admin/vod-ops/assets": ["vod.read"],
  "/admin/vod-ops/jobs": ["vod.read"],
  "/admin/vod-migration": ["vod.migration.read", "vod.migration.review"],
  "/admin/spotplayer": ["spotplayer.read"],
  "/admin/integrations": ["integrations.read"],
  "/admin/settings": ["settings.read"],
  "/admin/staff": ["staff.read"],
  "/admin/roles": ["roles.read", "roles.manage"],
};

const EDITOR_PERMISSIONS: Record<string, string> = {
  courses: "courses.write",
  categories: "categories.manage",
  topics: "topics.manage",
  paths: "paths.manage",
  coupons: "coupons.manage",
  journal: "articles.write",
  instructors: "instructors.manage",
};

/** null means unclassified; [] means any authenticated admin principal. */
export function permissionForAdminPath(pathname: string): string[] | null {
  const path = pathname.replace(/\/$/, "");
  if (Object.hasOwn(ADMIN_PAGE_PERMISSIONS, path)) return ADMIN_PAGE_PERMISSIONS[path] ?? null;
  const segments = path.split("/").filter(Boolean);
  if (segments[0] !== "admin") return null;
  const domain = segments[1] ?? "";
  if (segments.length === 3 && segments[2] === "new" && EDITOR_PERMISSIONS[domain]) {
    return [EDITOR_PERMISSIONS[domain]!];
  }
  if (segments.length === 3 && ["courses", "categories", "topics", "paths", "coupons", "journal", "customers", "orders", "tickets", "instructors", "instructor-sessions"].includes(domain)) {
    return ADMIN_PAGE_PERMISSIONS[`/admin/${domain}`] ?? null;
  }
  if (segments.length === 5 && domain === "paths" && segments[3] === "steps") {
    return [segments[4] === "new" ? "paths.manage" : "paths.read"];
  }
  return null;
}

export function canAccessAdminPath(pathname: string, permissions: readonly string[], isOwner = false): boolean {
  if (isOwner) return true;
  const required = permissionForAdminPath(pathname);
  return required !== null && (required.length === 0 || required.some((p) => permissions.includes(p)));
}

export function allowedOrderTransitions(statuses: readonly string[], permissions: readonly string[], isOwner: boolean): string[] {
  return statuses.filter((status) => isOwner || (status !== "PAID" && permissions.includes(status === "REFUNDED" ? "orders.refund" : "orders.update")));
}

export async function fetchAdminPermissions(
  sessionToken: string,
): Promise<AdminPermissionsPayload | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/me/permissions`, {
      headers: {
        Authorization: `Bearer ${sessionToken}`,
        "x-session-token": sessionToken,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminPermissionsPayload;
  } catch {
    return null;
  }
}

export { SESSION_COOKIE_NAME };
