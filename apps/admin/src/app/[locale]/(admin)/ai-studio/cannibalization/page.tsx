import { AiStudioCannibalizationPanel } from "@/components/dxc/ai-studio/ai-studio-cannibalization-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/cannibalization");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="هم‌پوشانی کلمات"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioCannibalizationPanel />
      </DxcPanel>
    </div>
  );
}
