import type { Metadata } from "next";
import { AdminShell } from "../../components/admin/admin-shell";
import { requireAdmin } from "../../components/admin/require-owner";
import { fetchAdminNavBadges } from "../../lib/admin";
import { fetchAdminOperationalSignals } from "../../components/admin/control/signals";
import { privateMetadata } from "../../lib/seo";
import "./admin-control.css";

export const metadata: Metadata = privateMetadata("پنل مدیریت");

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, authz } = await requireAdmin();
  const [badges, signals] = await Promise.all([
    fetchAdminNavBadges(),
    fetchAdminOperationalSignals(authz?.permissions ?? [], Boolean(authz?.isOwner)),
  ]);

  return (
    <div className="dx-control">
      <div className="shell shell--admin">
        <main className="shell__main">
          <AdminShell
            displayName={user.displayName}
            badges={badges}
            signals={signals}
            permissions={authz?.permissions ?? []}
            isOwner={Boolean(authz?.isOwner || user.role === "OWNER")}
          >
            {children}
          </AdminShell>
        </main>
      </div>
    </div>
  );
}
