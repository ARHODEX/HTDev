import { AiStudioTopicMapPanel } from "@/components/dxc/ai-studio/ai-studio-topic-map-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/topic-map");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="نقشه موضوعی"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioTopicMapPanel />
      </DxcPanel>
    </div>
  );
}
