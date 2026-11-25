import { AiStudioArticlePanel } from "@/components/dxc/ai-studio/ai-studio-article-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/articles");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="تولید مقاله"
        description="گردش‌کار واقعی روی Nest — تأیید انسانی قبل از انتشار."
      />
      <DxcPanel>
        <AiStudioArticlePanel />
      </DxcPanel>
    </div>
  );
}
