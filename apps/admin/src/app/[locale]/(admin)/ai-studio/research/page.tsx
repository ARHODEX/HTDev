import { AiStudioResearchPanel } from "@/components/dxc/ai-studio/ai-studio-research-panel";
import {
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { fetchAiStudioResearchAllowlist } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/research");
  let hosts: string[] = [];
  let loadError: string | null = null;
  try {
    const allowlist = await fetchAiStudioResearchAllowlist();
    hosts = allowlist.hosts;
  } catch (err) {
    loadError = err instanceof Error ? err.message : "بارگذاری allowlist ناموفق بود";
  }

  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="تحقیق رقیب"
        description="فقط میزبان‌های allowlist؛ بدون شبیه‌سازی موفقیت."
      />
      <DxcPanel>
        {loadError ? (
          <DxcErrorState title="Research Lab در دسترس نیست" description={loadError} />
        ) : (
          <AiStudioResearchPanel hosts={hosts} />
        )}
      </DxcPanel>
    </div>
  );
}
