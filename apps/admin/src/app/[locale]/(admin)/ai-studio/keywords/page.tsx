import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioKeywordsPanel } from "@/components/dxc/ai-studio/ai-studio-keywords-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/keywords");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m88c6a2a285c8")}
        description={copy(locale, "mc8441129721f")}
      />
      <DxcPanel>
        <AiStudioKeywordsPanel />
      </DxcPanel>
    </div>
  );
}
