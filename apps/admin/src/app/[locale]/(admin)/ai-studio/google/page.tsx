import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { DxcPageHeader } from "@/components/dxc/page-kit";
import { fetchAiStudioGoogleStatus } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/google");
  const data = await fetchAiStudioGoogleStatus();

  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={nav("aiGoogle")}
        description={copy(locale, "m6f348dc59169")}
      />
      <GoogleStatusPanel data={data} />
    </div>
  );
}
