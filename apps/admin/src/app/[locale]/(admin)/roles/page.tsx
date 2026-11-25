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
        <>
          <DxcPanel title="نقش‌ها" className="mb-6">
            <DxcDataTable headers={["نام", "کلید", "اعضا", "مجوزها"]}>
              {roles.map((role) => (
                <DxcRow
                  key={role.id}
                  cells={[
                    role.nameFa,
                    <code key="k" dir="ltr">
                      {role.key}
                    </code>,
                    role.memberCount.toLocaleString("fa-IR"),
                    role.permissions.length.toLocaleString("fa-IR"),
                  ]}
                />
              ))}
            </DxcDataTable>
          </DxcPanel>

          <DxcPanel title="کاتالوگ مجوزها" className="mb-6">
            <DxcDataTable headers={["کلید", "دامنه", "برچسب"]}>
              {catalog.map((p) => (
                <DxcRow
                  key={p.key}
                  cells={[
                    <code key="k" dir="ltr">
                      {p.key}
                    </code>,
                    p.domain,
                    p.labelFa,
                  ]}
                />
              ))}
            </DxcDataTable>
          </DxcPanel>
        </>
      )}

      <DxcPanel title="ممیزی نقش‌ها">
        {!audit?.length ? (
          <p className="text-sm text-gray-500">رویدادی نیست.</p>
        ) : (
          <DxcDataTable headers={["زمان", "اقدام", "خلاصه"]}>
            {audit.slice(0, 15).map((a) => (
              <DxcRow
                key={a.id}
                cells={[
                  new Date(a.createdAt).toLocaleString("fa-IR"),
                  a.action,
                  a.summary,
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}