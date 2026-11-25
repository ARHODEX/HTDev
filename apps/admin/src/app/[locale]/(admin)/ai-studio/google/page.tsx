import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { DxcPageHeader } from "@/components/dxc/page-kit";
import { fetchAiStudioGoogleStatus } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/google");
  const data = await fetchAiStudioGoogleStatus();

  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="Google"
        description="وضعیت واقعی Search Console، Ads و GA4 از Nest."
      />
      <GoogleStatusPanel data={data} />
    </div>
  );
}
