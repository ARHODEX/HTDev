import { RbacAudit } from "../../../components/admin/rbac-audit";
import { adminFetchAuthzAudit } from "../../../lib/admin-staff";
import { requireAdminPage } from "../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSurface,
  AdminErrorState,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import { AdminRolesPanel } from "../../../components/admin/roles-panel";
import {
  adminFetchPermissionCatalog,
  adminFetchRoles,
} from "../../../lib/admin-staff";

export default async function AdminRolesPage() {
  const principal = await requireAdminPage("/admin/roles");
  const [roles, catalog] = await Promise.all([
    adminFetchRoles(),
    adminFetchPermissionCatalog(),
  ]);

  const audit = await adminFetchAuthzAudit("roles");

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-roles-heading">
      <AdminPageHeader
        titleId="admin-roles-heading"
        eyebrow="مدیریت دسترسی"
        title="نقش‌ها و ماتریس مجوز"
        description="ماتریس مجوزها، نقش‌های کارکنان و تاریخچه تغییرات. ایجاد و تغییر نقش‌ها فقط برای مالک مجاز است."
      />
      <AdminSurface>
        {!roles || !catalog ? <AdminErrorState title="دریافت نقش‌ها ناموفق بود" description="اتصال یا دسترسی را بررسی کنید." /> : <AdminRolesPanel
          initialRoles={roles ?? []}
          catalog={catalog ?? []}
        />}
        {audit ? <RbacAudit rows={audit} /> : <AdminErrorState title="تاریخچه در دسترس نیست" description="دریافت رخدادهای دسترسی ناموفق بود." />}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
