import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioOpportunitiesPanel } from "@/components/dxc/ai-studio/ai-studio-opportunities-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/opportunities");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "mdb70186efa2d")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioOpportunitiesPanel />
      </DxcPanel>
    </div>
  );
}
