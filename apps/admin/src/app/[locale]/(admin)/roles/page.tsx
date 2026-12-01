import { copy } from "@/i18n/copy";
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
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

export default async function RolesPage() {
  const locale = await getLocale();

  await requireAdminPage("/roles");
  const t = await getTranslations("ops");
  const [roles, catalog, audit] = await Promise.all([
    adminFetchRoles(),
    adminFetchPermissionCatalog(),
    adminFetchAuthzAudit("roles"),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="RBAC"
        title={t("rolesTitle")}
        description={t("rolesDescription")}
      />

      {!roles || !catalog ? (
        <DxcErrorState title={t("error")} description={t("rolesError")} />
      ) : (
        <DxcPanel title={t("rolesEditor")} className="mb-6">
          <AdminRolesPanel initialRoles={roles} catalog={catalog} />
        </DxcPanel>
      )}

      <DxcPanel title={copy(locale, "m7a0aa1ce2928")}>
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
