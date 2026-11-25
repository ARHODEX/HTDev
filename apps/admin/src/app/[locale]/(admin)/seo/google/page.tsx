import SeoGoogleClient from "@/components/dxc/seo-google-client";
import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { requireAdminPage } from "@/lib/require-admin";
import { fetchAiStudioGoogleStatus } from "@/lib/admin";

export default async function Page() {
  await requireAdminPage("/seo/google");
  const googleBundle = await fetchAiStudioGoogleStatus();

  return (
    <div className="space-y-6">
      <SeoGoogleClient />
      <GoogleStatusPanel
        data={googleBundle}
        title="نمای سرویس‌های مرتبط"
      />
    </div>
  );
}
