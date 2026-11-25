import { AiStudioContentGapsPanel } from "@/components/dxc/ai-studio/ai-studio-content-gaps-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/content-gaps");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="شکاف محتوا"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioContentGapsPanel />
      </DxcPanel>
    </div>
  );
}
