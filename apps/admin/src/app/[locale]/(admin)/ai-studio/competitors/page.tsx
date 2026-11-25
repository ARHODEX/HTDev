import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAiStudioCompetitors, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/competitors");
  const rows = await fetchAiStudioCompetitors();
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="رقبا"
        description="دامنه‌های رقیب ثبت‌شده در Research Lab."
      />
      <DxcPanel>
        {!rows ? (
          <DxcErrorState title="بارگذاری رقبا ناموفق بود" />
        ) : rows.length === 0 ? (
          <DxcEmptyState title="رقیبی ثبت نشده" />
        ) : (
          <DxcDataTable headers={["دامنه", "نام", "به‌روزرسانی"]}>
            {rows.map((r) => (
              <DxcRow
                key={r.id}
                cells={[
                  r.domain,
                  r.displayName,
                  formatDateFa((r as { updatedAt?: string; createdAt?: string }).updatedAt || (r as { createdAt?: string }).createdAt || new Date().toISOString()),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
