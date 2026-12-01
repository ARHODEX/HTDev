import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioSeoIntelligencePanel } from "@/components/dxc/ai-studio/ai-studio-seo-intelligence-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/seo-intelligence");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "mdb6c073bf976")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioSeoIntelligencePanel />
      </DxcPanel>
    </div>
  );
}
