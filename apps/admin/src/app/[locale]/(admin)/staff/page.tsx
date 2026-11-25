import {
  DxcDataTable,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import {
  adminFetchAuthzAudit,
  adminFetchRoles,
  adminFetchStaff,
} from "@/lib/admin-staff";
import { requireAdminPage } from "@/lib/require-admin";

export default async function StaffPage() {
  const principal = await requireAdminPage("/staff");
  const [staff, roles, audit] = await Promise.all([
    adminFetchStaff(),
    principal.authz?.isOwner ? adminFetchRoles() : Promise.resolve([]),
    adminFetchAuthzAudit("staff"),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="RBAC"
        title="کارکنان"
        description="عضویت STAFF و نقش‌های مؤثر از API."
      />

      <DxcPanel title="فهرست کارکنان" className="mb-6">
        {!staff ? (
          <DxcErrorState title="خطا" description="دریافت کارکنان ناموفق بود." />
        ) : staff.length === 0 ? (
          <p className="text-sm text-gray-500">کارمندی ثبت نشده است.</p>
        ) : (
          <DxcDataTable headers={["کاربر", "وضعیت", "نقش‌ها", "مجوزها"]}>
            {staff.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  <div key="u">
                    <p className="font-medium">
                      {row.user.displayName || row.user.username}
                    </p>
                    <p className="text-xs text-gray-500">{row.user.email}</p>
                  </div>,
                  row.status,
                  row.roles.map((r) => r.nameFa).join("، ") || "—",
                  <span key="p" className="text-xs text-gray-500">
                    {row.effectivePermissions.length.toLocaleString("fa-IR")} مجوز
                  </span>,
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>

      {principal.authz?.isOwner && roles && roles.length > 0 ? (
        <DxcPanel title="نقش‌های موجود" className="mb-6">
          <ul className="text-sm space-y-1">
            {roles.map((r) => (
              <li key={r.id}>
                <strong>{r.nameFa}</strong> ({r.key}) ·{" "}
                {r.memberCount.toLocaleString("fa-IR")} عضو
              </li>
            ))}
          </ul>
        </DxcPanel>
      ) : null}

      <DxcPanel title="ممیزی اخیر">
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

      <p className="mt-4 text-xs text-gray-500">
        پنل ویرایش کارکنان/نقش (AdminStaffPanel) در موج بعدی.
      </p>
    </div>
  );
}