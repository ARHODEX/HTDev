import { cookies } from "next/headers";
import {
  fetchAdminPermissions,
  isAdminRbacV1Enabled,
  SESSION_COOKIE_NAME,
} from "./admin-rbac";
import { apiBaseUrl } from "./auth-constants";

/**
 * BFF gate for web-only admin routes (uploads, cache).
 * Flag off: OWNER only. Flag on: OWNER or permission check via Nest.
 */
export async function assertAdminBffAccess(
  permission: string,
): Promise<{ ok: true } | { ok: false; status: number }> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return { ok: false, status: 404 };

  const me = await fetch(`${apiBaseUrl()}/identity/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
    },
    cache: "no-store",
  });
  if (!me.ok) return { ok: false, status: 404 };
  const profile = (await me.json()) as { user?: { role?: string } };
  if (profile.user?.role === "OWNER") return { ok: true };

  if (!isAdminRbacV1Enabled()) return { ok: false, status: 404 };

  const authz = await fetchAdminPermissions(token);
  if (!authz?.isStaff) return { ok: false, status: 404 };
  if (!authz.permissions.includes(permission)) {
    return { ok: false, status: 403 };
  }
  return { ok: true };
}
