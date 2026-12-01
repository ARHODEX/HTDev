import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcBadge,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAiStudioJobs, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/history");
  const data = await fetchAiStudioJobs();
  const items = data?.items ?? [];
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m880f3fc9b0ae")}
        description={copy(locale, "m400ae7675007")}
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title={copy(locale, "mcfdaf5d75d16")} />
        ) : items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "md5f77bf8e41c")} />
        ) : (
          <DxcDataTable headers={[copy(locale, "md2e35a1f2c99"), copy(locale, "m55518965c603"), copy(locale, "m5432ab7955a9"), copy(locale, "m15802062d864")]}>
            {items.map((j) => (
              <DxcRow
                key={j.id}
                cells={[
                  j.type,
                  <DxcBadge key="s" variant="light" color="primary" size="sm">
                    {j.status}
                  </DxcBadge>,
                  j.model || "—",
                  formatDateFa(locale, j.createdAt),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
