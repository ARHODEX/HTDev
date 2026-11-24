import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { fetchCurrentUser, type PublicUser } from "../../lib/session";
import {
  fetchAdminPermissions,
  isAdminRbacV1Enabled,
  canAccessAdminPath,
  type AdminPermissionsPayload,
  SESSION_COOKIE_NAME,
} from "../../lib/admin-rbac";

/** Legacy OWNER-only gate (flag-off path and OWNER-only pages). */
export async function requireOwner(): Promise<PublicUser> {
  const user = await fetchCurrentUser();
  if (!user || user.role !== "OWNER") notFound();
  return user;
}

export type AdminPrincipal = {
  user: PublicUser;
  authz: AdminPermissionsPayload | null;
};

/**
 * Admin gate for `/admin` layout.
 * Flag off → OWNER only (identical to requireOwner).
 * Flag on → OWNER or active STAFF membership (verified via Nest).
 */
export async function requireAdmin(): Promise<AdminPrincipal> {
  const user = await fetchCurrentUser();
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

/** Deny page if STAFF lacks the permission for this path (OWNER always ok). */
export async function requireAdminPage(
  pathname: string,
): Promise<AdminPrincipal> {
  const principal = await requireAdmin();
  if (principal.user.role === "OWNER" || principal.authz?.isOwner) {
    return principal;
  }
  if (!principal.authz || !canAccessAdminPath(pathname, principal.authz.permissions)) notFound();
  return principal;
}
