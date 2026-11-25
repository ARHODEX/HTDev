import {
  DxcEmptyState,
  DxcErrorState,
  DxcFactGrid,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { fetchAiStudioStatus } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/technical-audit");
  const data = await fetchAiStudioStatus();
  const entries = data
    ? Object.entries(data as Record<string, unknown>).slice(0, 24)
    : [];
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="ممیزی فنی"
        description="پیکربندی و وضعیت واقعی از Nest."
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="بارگذاری ناموفق بود" />
        ) : entries.length === 0 ? (
          <DxcEmptyState title="داده‌ای نیست" />
        ) : (
          <DxcFactGrid
            facts={entries.map(([k, v]) => ({
              label: k,
              value:
                typeof v === "object" && v !== null
                  ? JSON.stringify(v).slice(0, 160)
                  : String(v ?? "—"),
            }))}
          />
        )}
      </DxcPanel>
    </div>
  );
}
