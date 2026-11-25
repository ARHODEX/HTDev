import { AdminStaffPanel } from "@/components/dxc/staff-panel";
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
import { formatDateFa } from "@/lib/format-fa";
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
        description="عضویت STAFF، نقش‌ها و مجوزهای مؤثر — تغییرات از Nest اعمال می‌شوند."
      />

      <DxcPanel title="مدیریت کارکنان" className="mb-6">
        {!staff ? (
          <DxcErrorState title="خطا" description="دریافت کارکنان ناموفق بود." />
        ) : (
          <AdminStaffPanel initialStaff={staff} roles={roles ?? []} />
        )}
      </DxcPanel>

      <DxcPanel title="تاریخچه دسترسی">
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
