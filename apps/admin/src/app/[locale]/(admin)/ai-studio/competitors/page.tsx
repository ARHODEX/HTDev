import { AiStudioCompetitorsPanel } from "@/components/dxc/ai-studio/ai-studio-competitors-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/competitors");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="رقبا"
        description="گردش‌کار واقعی روی Nest — تأیید انسانی قبل از انتشار."
      />
      <DxcPanel>
        <AiStudioCompetitorsPanel />
      </DxcPanel>
    </div>
  );
}
