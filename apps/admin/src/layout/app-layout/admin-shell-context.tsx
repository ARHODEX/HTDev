"use client";

import type { AdminActivityItem, AdminNavBadges } from "@/lib/admin";
import type { PublicUser } from "@/lib/session";
import { createContext, useContext } from "react";

export type AdminShellData = {
  user: PublicUser;
  badges: AdminNavBadges;
  activity: AdminActivityItem[];
  isOwner: boolean;
  permissions: string[];
};

const AdminShellContext = createContext<AdminShellData | null>(null);

export function AdminShellProvider({
  value,
  children,
}: {
  value: AdminShellData;
  children: React.ReactNode;
}) {
  return (
    <AdminShellContext.Provider value={value}>
      {children}
    </AdminShellContext.Provider>
  );
}

export function useAdminShell(): AdminShellData {
  const ctx = useContext(AdminShellContext);
  if (!ctx) {
    throw new Error("useAdminShell must be used within AdminShellProvider");
  }
  return ctx;
}
