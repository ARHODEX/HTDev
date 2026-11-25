"use client";

import { AdminAccessProvider } from "@/components/dxc/admin-access";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppHeader from "@/layout/app-layout/header";
import AppSidebar from "@/layout/app-layout/sidebar";
import {
  AdminShellProvider,
  type AdminShellData,
} from "./admin-shell-context";

export default function AdminShell({
  data,
  children,
}: {
  data: AdminShellData;
  children: React.ReactNode;
}) {
  return (
    <AdminShellProvider value={data}>
      <AdminAccessProvider
        value={{ isOwner: data.isOwner, permissions: data.permissions }}
      >
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset>
            <AppHeader />
            <div className="mx-auto w-full max-w-(--breakpoint-2xl) p-4 md:p-6">
              {children}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </AdminAccessProvider>
    </AdminShellProvider>
  );
}
