import { AiStudioSeoIntelligencePanel } from "@/components/dxc/ai-studio/ai-studio-seo-intelligence-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/seo-intelligence");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="هوش سئو"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioSeoIntelligencePanel />
      </DxcPanel>
    </div>
  );
}
