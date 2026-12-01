import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioInternalLinksPanel } from "@/components/dxc/ai-studio/ai-studio-internal-links-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/internal-links");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "mc83b07e993ef")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioInternalLinksPanel />
      </DxcPanel>
    </div>
  );
}
