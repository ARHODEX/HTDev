import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchAiStudioOpportunities } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/seo-intelligence");
  const data = await fetchAiStudioOpportunities();
  const items = Array.isArray(data)
    ? data
    : ((data as { items?: Record<string, unknown>[] } | null)?.items ?? []);
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="SEO Intelligence"
        description="خروجی واقعی SEO Intelligence."
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="بارگذاری ناموفق بود" />
        ) : items.length === 0 ? (
          <DxcEmptyState title="موردی نیست" />
        ) : (
          <DxcDataTable headers={["عنوان / کلید", "جزئیات"]}>
            {items.map((row, idx) => {
              const r = row as Record<string, unknown>;
              const titleCell = String(
                r.title || r.keyword || r.cluster || r.query || r.id || idx,
              );
              const detail = String(
                r.summary || r.reason || r.status || JSON.stringify(r).slice(0, 120),
              );
              return (
                <DxcRow key={String(r.id || idx)} cells={[titleCell, detail]} />
              );
            })}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
