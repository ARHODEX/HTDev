import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";

async function fetchJson<T>(path: string): Promise<T | null> {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export type StaffRow = {
  id: string;
  status: "ACTIVE" | "DISABLED";
  permissionVersion: number;
  effectivePermissions: string[];
  notes: string | null;
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    role: string;
    phone?: string | null;
  };
  roles: Array<{ id: string; key: string; nameFa: string }>;
};

export type RoleRow = {
  id: string;
  key: string;
  nameFa: string;
  description: string | null;
  isSystem: boolean;
  memberCount: number;
  permissions: Array<{
    key: string;
    labelFa: string;
    domain: string;
    ownerGrantOnly: boolean;
  }>;
};

export type PermissionCatalogItem = {
  key: string;
  domain: string;
  labelFa: string;
  ownerGrantOnly?: boolean;
};

export function adminFetchStaff() {
  return fetchJson<StaffRow[]>("/admin/staff");
}

export function adminFetchRoles() {
  return fetchJson<RoleRow[]>("/admin/roles");
}

export function adminFetchPermissionCatalog() {
  return fetchJson<PermissionCatalogItem[]>("/admin/roles/catalog");
}

export type AdminAuthzAuditRow = {
  id: string; action: string; summary: string; createdAt: string;
  actor: { id: string; displayName: string } | null;
  target: { id: string; displayName: string } | null;
};
export function adminFetchAuthzAudit(domain: "staff" | "roles") {
  return fetchJson<AdminAuthzAuditRow[]>(`/admin/${domain}/audit`);
}
