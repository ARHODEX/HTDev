import { AiStudioOpportunitiesPanel } from "@/components/dxc/ai-studio/ai-studio-opportunities-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/opportunities");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="فرصت‌ها"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioOpportunitiesPanel />
      </DxcPanel>
    </div>
  );
}
