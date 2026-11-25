import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { fetchCurrentUser, type PublicUser } from "./session";
import {
  fetchAdminPermissions,
  isAdminRbacV1Enabled,
  canAccessAdminPath,
  type AdminPermissionsPayload,
  SESSION_COOKIE_NAME,
} from "./admin-rbac";

/** Map TailAdmin app path (no /admin prefix) → Nest/web RBAC path. */
export function toAdminPermissionPath(appPath: string): string {
  const clean = appPath.replace(/\/$/, "") || "/";
  if (clean === "/") return "/admin";
  return clean.startsWith("/admin") ? clean : `/admin${clean}`;
}

export async function requireOwner(): Promise<PublicUser> {
  const user = await fetchCurrentUser();
  // Same-origin /admin: unauthenticated / non-OWNER → «در دسترس نیست» (notFound).
  if (!user || user.role !== "OWNER") notFound();
  return user;
}

export type AdminPrincipal = {
  user: PublicUser;
  authz: AdminPermissionsPayload | null;
};

export async function requireAdmin(_returnTo?: string): Promise<AdminPrincipal> {
  const user = await fetchCurrentUser();
  // Do not redirect to /signin — storefront `/login` + middleware gate
  // already enforce access; missing session shows «در دسترس نیست».
  if (!user) notFound();

  if (!isAdminRbacV1Enabled()) {
    if (user.role !== "OWNER") notFound();
    return {
      user,
      authz: {
        rbacEnabled: false,
        isOwner: true,
        isStaff: false,
        permissionVersion: null,
        permissions: ["*"],
        roleKeys: ["__owner__"],
      },
    };
  }

  if (user.role === "OWNER") {
    return {
      user,
      authz: {
        rbacEnabled: true,
        isOwner: true,
        isStaff: false,
        permissionVersion: null,
        permissions: ["*"],
        roleKeys: ["__owner__"],
      },
    };
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) notFound();
  const authz = await fetchAdminPermissions(token);
  if (!authz || (!authz.isOwner && !authz.isStaff)) notFound();
  return { user, authz };
}

/** @param appPath path inside @zharfa/admin (e.g. `/courses`) */
export async function requireAdminPage(
  appPath: string,
): Promise<AdminPrincipal> {
  const principal = await requireAdmin(appPath);
  const pathname = toAdminPermissionPath(appPath);
  if (principal.user.role === "OWNER" || principal.authz?.isOwner) {
    return principal;
  }
  if (
    !principal.authz ||
    !canAccessAdminPath(pathname, principal.authz.permissions)
  ) {
    notFound();
  }
  return principal;
}
