"use client";

import {
  createContext,
  useContext,
  type ComponentType,
  type ReactNode,
} from "react";

export type AdminAccess = { isOwner: boolean; permissions: string[] };

const AdminAccessContext = createContext<AdminAccess>({
  isOwner: false,
  permissions: [],
});

export function AdminAccessProvider({
  value,
  children,
}: {
  value: AdminAccess;
  children: ReactNode;
}) {
  return (
    <AdminAccessContext.Provider value={value}>
      {children}
    </AdminAccessContext.Provider>
  );
}

export function useAdminAccess() {
  const access = useContext(AdminAccessContext);
  return {
    ...access,
    can: (...permissions: string[]) =>
      access.isOwner ||
      access.permissions.includes("*") ||
      permissions.some((p) => access.permissions.includes(p)),
  };
}

export function AdminPermission({
  permission,
  ownerOnly = false,
  children,
}: {
  permission?: string;
  ownerOnly?: boolean;
  children: ReactNode;
}) {
  const access = useAdminAccess();
  return (ownerOnly ? access.isOwner : permission && access.can(permission)) ? (
    <>{children}</>
  ) : null;
}

/** Presentation only. Nest checks current permissions on every mutation. */
export function withAdminPermission<P extends object>(
  Component: ComponentType<P>,
  permission: string,
) {
  return function PermissionAwareControl(props: P) {
    const { can } = useAdminAccess();
    return (
      <fieldset disabled={!can(permission)}>
        {!can(permission) ? (
          <p className="mb-2 text-sm text-gray-500" role="status">
            دسترسی فقط برای مشاهده؛ مجوز این عملیات را ندارید.
          </p>
        ) : null}
        <Component {...props} />
      </fieldset>
    );
  };
}
