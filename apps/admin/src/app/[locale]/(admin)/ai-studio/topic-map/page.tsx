import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioTopicMapPanel } from "@/components/dxc/ai-studio/ai-studio-topic-map-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/topic-map");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "md39240484dc6")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioTopicMapPanel />
      </DxcPanel>
    </div>
  );
}
