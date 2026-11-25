import { AiStudioKeywordsPanel } from "@/components/dxc/ai-studio/ai-studio-keywords-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/keywords");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="کلمات کلیدی"
        description="گردش‌کار واقعی روی Nest — تأیید انسانی قبل از انتشار."
      />
      <DxcPanel>
        <AiStudioKeywordsPanel />
      </DxcPanel>
    </div>
  );
}
