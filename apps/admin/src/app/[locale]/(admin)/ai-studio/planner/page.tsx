import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioPlannerPanel } from "@/components/dxc/ai-studio/ai-studio-planner-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/planner");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m6181f34aecb2")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioPlannerPanel />
      </DxcPanel>
    </div>
  );
}
