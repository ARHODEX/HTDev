import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioStrategyPanel } from "@/components/dxc/ai-studio/ai-studio-strategy-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/strategy");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m5379427a9df1")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioStrategyPanel />
      </DxcPanel>
    </div>
  );
}
