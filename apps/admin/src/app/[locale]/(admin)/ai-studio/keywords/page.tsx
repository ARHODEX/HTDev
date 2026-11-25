import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { fetchContentAutomationKeywords } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/keywords");
  const data = await fetchContentAutomationKeywords();
  const items = Array.isArray(data)
    ? data
    : ((data as { items?: unknown[] } | null)?.items ?? []);
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="کلمات کلیدی"
        description="کلیدواژه‌های اتوماسیون محتوا."
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="بارگذاری ناموفق بود" />
        ) : items.length === 0 ? (
          <DxcEmptyState title="کلیدواژه‌ای نیست" />
        ) : (
          <DxcDataTable headers={["کلیدواژه", "وضعیت / جزئیات"]}>
            {items.map((row, idx) => {
              const r = row as Record<string, unknown>;
              return (
                <DxcRow
                  key={String(r.id || r.keyword || idx)}
                  cells={[
                    String(r.keyword || r.term || r.id || idx),
                    String(r.status || r.cluster || r.intent || "—"),
                  ]}
                />
              );
            })}
          </DxcDataTable>
        )}
      </DxcPanel>
    </div>
  );
}
