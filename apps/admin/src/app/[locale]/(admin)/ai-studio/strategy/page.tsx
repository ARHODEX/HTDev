import { AiStudioStrategyPanel } from "@/components/dxc/ai-studio/ai-studio-strategy-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/strategy");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="استراتژی"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioStrategyPanel />
      </DxcPanel>
    </div>
  );
}
