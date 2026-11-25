import { AiStudioInternalLinksPanel } from "@/components/dxc/ai-studio/ai-studio-internal-links-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/internal-links");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="لینک داخلی"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioInternalLinksPanel />
      </DxcPanel>
    </div>
  );
}
