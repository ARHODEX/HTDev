import { AdminRolesPanel } from "@/components/dxc/roles-panel";
import {
  DxcDataTable,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import {
  adminFetchAuthzAudit,
  adminFetchPermissionCatalog,
  adminFetchRoles,
} from "@/lib/admin-staff";
import { formatDateFa } from "@/lib/format-fa";
import { requireAdminPage } from "@/lib/require-admin";

export default async function RolesPage() {
  await requireAdminPage("/roles");
  const [roles, catalog, audit] = await Promise.all([
    adminFetchRoles(),
    adminFetchPermissionCatalog(),
    adminFetchAuthzAudit("roles"),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="RBAC"
        title="نقش‌ها و مجوزها"
        description="ماتریس نقش از API — ویرایش فقط OWNER."
      />

      {!roles || !catalog ? (
        <DxcErrorState title="خطا" description="دریافت نقش‌ها ناموفق بود." />
      ) : (
        <DxcPanel title="ویرایشگر نقش" className="mb-6">
          <AdminRolesPanel initialRoles={roles} catalog={catalog} />
        </DxcPanel>
      )}

      <DxcPanel title="تاریخچه نقش‌ها">
        {!audit ? (
          <DxcErrorState title="تاریخچه در دسترس نیست" />
        ) : audit.length === 0 ? (
          <p className="text-sm text-gray-500">رویدادی ثبت نشده.</p>
        ) : (
          <DxcDataTable headers={["خلاصه", "عامل", "زمان"]}>
            {audit.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  row.summary,
                  row.actor?.displayName ?? "—",
                  formatDateFa(row.createdAt),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
