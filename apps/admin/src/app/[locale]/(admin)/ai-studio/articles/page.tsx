import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioArticlePanel } from "@/components/dxc/ai-studio/ai-studio-article-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/articles");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m06cbd153a6b3")}
        description={copy(locale, "mc8441129721f")}
      />
      <DxcPanel>
        <AiStudioArticlePanel />
      </DxcPanel>
    </div>
  );
}
