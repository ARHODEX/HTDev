import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioCompetitorsPanel } from "@/components/dxc/ai-studio/ai-studio-competitors-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/competitors");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m86bde6f89248")}
        description={copy(locale, "mc8441129721f")}
      />
      <DxcPanel>
        <AiStudioCompetitorsPanel />
      </DxcPanel>
    </div>
  );
}
