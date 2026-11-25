import { AiStudioPlannerPanel } from "@/components/dxc/ai-studio/ai-studio-planner-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/planner");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="برنامه‌ریز محتوا"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioPlannerPanel />
      </DxcPanel>
    </div>
  );
}
