import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { IntegrationsPanel } from "@/components/dxc/integrations-panel";
import { DxcErrorState, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import {
  fetchAdminIntegrations,
  fetchAiStudioGoogleStatus,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/integrations");
  const [integrations, google] = await Promise.all([
    fetchAdminIntegrations(),
    fetchAiStudioGoogleStatus(),
  ]);

  return (
    <div className="space-y-6">
      <DxcPageHeader
        eyebrow="زیرساخت"
        title="یکپارچه‌سازی‌ها"
        description="کلیدها و وضعیت اتصال سرویس‌های خارجی — بدون JSON خام."
      />

      {!integrations ? (
        <DxcPanel title="ارائه‌دهندگان">
          <DxcErrorState title="بارگذاری یکپارچه‌سازی‌ها ناموفق بود" />
        </DxcPanel>
      ) : (
        <IntegrationsPanel initial={integrations} />
      )}

      <GoogleStatusPanel data={google} />
    </div>
  );
}
