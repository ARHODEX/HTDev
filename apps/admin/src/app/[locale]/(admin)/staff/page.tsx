import { copy } from "@/i18n/copy";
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
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

export default async function StaffPage() {
  const locale = await getLocale();

  const principal = await requireAdminPage("/staff");
  const t = await getTranslations("ops");
  const [staff, roles, audit] = await Promise.all([
    adminFetchStaff(),
    principal.authz?.isOwner ? adminFetchRoles() : Promise.resolve([]),
    adminFetchAuthzAudit("staff"),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="RBAC"
        title={t("staffTitle")}
        description={t("staffDescription")}
      />

      <DxcPanel title={copy(locale, "me781ccd457b9")} className="mb-6">
        {!staff ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m5723122d15d6")} />
        ) : (
          <AdminStaffPanel initialStaff={staff} roles={roles ?? []} />
        )}
      </DxcPanel>

      <DxcPanel title={copy(locale, "md41aa70b5ad8")}>
        {!audit ? (
          <DxcErrorState title={copy(locale, "mfc7ce98b18d7")} />
        ) : audit.length === 0 ? (
          <p className="text-sm text-gray-500">{copy(locale, "m17d6cbb447e3")}</p>
        ) : (
          <DxcDataTable headers={[copy(locale, "m133bc3507ca3"), copy(locale, "m84f38c0ef9ce"), copy(locale, "m0890e940239c")]}>
            {audit.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  row.summary,
                  row.actor?.displayName ?? "—",
                  formatDateFa(locale, row.createdAt),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
