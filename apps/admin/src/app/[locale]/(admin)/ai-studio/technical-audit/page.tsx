import { AiStudioTechnicalAuditPanel } from "@/components/dxc/ai-studio/ai-studio-technical-audit-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/technical-audit");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="ممیزی فنی"
        description="گردش‌کار واقعی روی Nest — بدون JSON خام."
      />
      <DxcPanel>
        <AiStudioTechnicalAuditPanel />
      </DxcPanel>
    </div>
  );
}
