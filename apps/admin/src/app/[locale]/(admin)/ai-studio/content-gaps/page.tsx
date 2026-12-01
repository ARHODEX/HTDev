import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioContentGapsPanel } from "@/components/dxc/ai-studio/ai-studio-content-gaps-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/content-gaps");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "mf09851714567")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioContentGapsPanel />
      </DxcPanel>
    </div>
  );
}
