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
        eyebrow="امنیت · RBAC"
        title="نقش‌ها و ماتریس مجوز"
        description="ماتریس مجوزها و نقش‌های کارکنان. ایجاد/ویرایش نقش فقط برای OWNER. منطق ADMIN_RBAC_V1 بدون تغییر."
      />
      <AdminSurface className="dxc-editor-shell">
        {!roles || !catalog ? (
          <AdminErrorState
            title="دریافت نقش‌ها ناموفق بود"
            description="اتصال یا دسترسی را بررسی کنید."
          />
        ) : (
          <AdminRolesPanel
            initialRoles={roles ?? []}
            catalog={catalog ?? []}
          />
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
