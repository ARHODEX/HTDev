import { SetMetadata } from "@nestjs/common";

export const REQUIRE_ADMIN_PERMISSIONS_KEY = "admin_require_permissions";
export const ADMIN_OWNER_ONLY_KEY = "admin_owner_only";
/** When true, any active admin membership (OWNER or STAFF) may pass without a specific permission. */
export const ADMIN_ANY_MEMBER_KEY = "admin_any_member";

/**
 * Require at least one of the listed permissions (STAFF).
 * OWNER always bypasses when RBAC flag is on.
 * When RBAC flag is off, OwnerGuard remains OWNER-only regardless of this metadata.
 */
export function RequireAdminPermissions(...permissionKeys: string[]) {
  return SetMetadata(REQUIRE_ADMIN_PERMISSIONS_KEY, permissionKeys);
}

/** Endpoint restricted to User.role === OWNER even when RBAC is enabled. */
export function AdminOwnerOnly() {
  return SetMetadata(ADMIN_OWNER_ONLY_KEY, true);
}

/** Authenticated admin principal (OWNER or active STAFF membership) — e.g. /admin/me/permissions. */
export function RequireAdminMember() {
  return SetMetadata(ADMIN_ANY_MEMBER_KEY, true);
}
