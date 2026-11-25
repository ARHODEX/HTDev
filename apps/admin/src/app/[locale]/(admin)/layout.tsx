import type { Metadata } from "next";
import AdminShell from "@/layout/app-layout/admin-shell";
import {
  fetchAdminNavBadges,
  fetchRecentAdminActivity,
} from "@/lib/admin";
import { requireAdmin } from "@/lib/require-admin";

export const metadata: Metadata = {
  title: {
    default: "DXCode Admin",
    template: "%s | DXCode Admin",
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, authz } = await requireAdmin();
  const [badges, activityPage] = await Promise.all([
    fetchAdminNavBadges(),
    fetchRecentAdminActivity(10),
  ]);
  const isOwner = Boolean(authz?.isOwner || user.role === "OWNER");
  const permissions = isOwner ? ["*"] : (authz?.permissions ?? []);

  return (
    <AdminShell
      data={{
        user,
        badges,
        activity: activityPage?.items ?? [],
        isOwner,
        permissions,
      }}
    >
      {children}
    </AdminShell>
  );
}
