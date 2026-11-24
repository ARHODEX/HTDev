import { RbacAudit } from "../../../components/admin/rbac-audit";
import { adminFetchAuthzAudit } from "../../../lib/admin-staff";
import { requireAdminPage } from "../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSurface,
  AdminErrorState,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import { AdminStaffPanel } from "../../../components/admin/staff-panel";
import { adminFetchStaff, adminFetchRoles } from "../../../lib/admin-staff";

export default async function AdminStaffPage() {
  const principal = await requireAdminPage("/admin/staff");
  const [staff, roles] = await Promise.all([
    adminFetchStaff(),
    principal.authz?.isOwner ? adminFetchRoles() : Promise.resolve([]),
  ]);

  const audit = await adminFetchAuthzAudit("staff");

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-staff-heading">
      <AdminPageHeader
        titleId="admin-staff-heading"
        eyebrow="امنیت · RBAC"
        title="کارکنان"
        description="عضویت STAFF، نقش‌ها و مجوزهای مؤثر. غیرفعال‌سازی از درخواست بعدی اعمال می‌شود. OWNER قابل تنزل از این صفحه نیست."
      />
      <AdminSurface className="dxc-editor-shell">
        {!staff ? (
          <AdminErrorState
            title="دریافت کارکنان ناموفق بود"
            description="اتصال یا دسترسی را بررسی کنید."
          />
        ) : (
          <AdminStaffPanel initialStaff={staff ?? []} roles={roles ?? []} />
        )}
      </AdminSurface>
      <AdminSurface>
        {audit ? (
          <RbacAudit rows={audit} />
        ) : (
          <AdminErrorState
            title="تاریخچه در دسترس نیست"
            description="دریافت رخدادهای دسترسی ناموفق بود."
          />
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
