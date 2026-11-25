import { AiStudioClustersPanel } from "@/components/dxc/ai-studio/ai-studio-clusters-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/clusters");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="کلاسترها"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioClustersPanel />
      </DxcPanel>
    </div>
  );
}
