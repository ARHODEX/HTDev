import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAiStudioCompetitors } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/research");
  const rows = await fetchAiStudioCompetitors();
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="Research Lab"
        description="رقبا و سیگنال‌های تحقیق محتوا."
      />
      <DxcPanel>
        {!rows ? (
          <DxcErrorState title="بارگذاری Research ناموفق بود" />
        ) : rows.length === 0 ? (
          <DxcEmptyState title="رقیبی ثبت نشده" />
        ) : (
          <DxcDataTable headers={["دامنه", "نام"]}>
            {rows.map((r) => (
              <DxcRow key={r.id} cells={[r.domain, r.displayName]} />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
