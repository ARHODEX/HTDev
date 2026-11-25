"use client";

import { AdminAccessProvider } from "@/components/dxc/admin-access";
import { AiStudioFab } from "@/components/dxc/ai-studio-fab";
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
            <div
              data-admin-page
              className="min-w-0 w-full max-w-none flex-1 p-4 pb-24 md:p-6 md:pb-28"
            >
              {children}
            </div>
          </SidebarInset>
          <AiStudioFab />
        </SidebarProvider>
      </AdminAccessProvider>
    </AdminShellProvider>
  );
}
