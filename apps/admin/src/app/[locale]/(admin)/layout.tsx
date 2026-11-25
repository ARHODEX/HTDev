import AdminShell from "@/layout/app-layout/admin-shell";
import {
  fetchAdminActivity,
  fetchAdminNavBadges,
} from "@/lib/admin";
import { requireAdmin } from "@/lib/require-admin";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, authz } = await requireAdmin();
  const [badges, activityPage] = await Promise.all([
    fetchAdminNavBadges(),
    fetchAdminActivity({ pageSize: 8 }),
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
