import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import SeoGoogleClient from "@/components/dxc/seo-google-client";
import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { requireAdminPage } from "@/lib/require-admin";
import { fetchAiStudioGoogleStatus } from "@/lib/admin";

export default async function Page() {
  const locale = await getLocale();

  await requireAdminPage("/seo/google");
  const googleBundle = await fetchAiStudioGoogleStatus();

  return (
    <div className="space-y-6">
      <SeoGoogleClient />
      <GoogleStatusPanel
        data={googleBundle}
        title={copy(locale, "m7a4e68a748bc")}
      />
    </div>
  );
}
