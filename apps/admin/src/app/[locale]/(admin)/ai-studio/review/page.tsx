import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioReviewPanel } from "@/components/dxc/ai-studio/ai-studio-review-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/review");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m5a68b41d9867")}
        description={copy(locale, "mc8441129721f")}
      />
      <DxcPanel>
        <AiStudioReviewPanel />
      </DxcPanel>
    </div>
  );
}
