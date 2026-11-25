import { AiStudioReviewPanel } from "@/components/dxc/ai-studio/ai-studio-review-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/review");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="بازبینی و تأیید"
        description="گردش‌کار واقعی روی Nest — تأیید انسانی قبل از انتشار."
      />
      <DxcPanel>
        <AiStudioReviewPanel />
      </DxcPanel>
    </div>
  );
}
