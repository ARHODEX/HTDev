import { AiStudioAuditPanel } from "@/components/dxc/ai-studio/ai-studio-audit-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/audit");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="ممیزی محتوا"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioAuditPanel />
      </DxcPanel>
    </div>
  );
}
