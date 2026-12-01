import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioTechnicalAuditPanel } from "@/components/dxc/ai-studio/ai-studio-technical-audit-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/technical-audit");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m4c787fe0e04a")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioTechnicalAuditPanel />
      </DxcPanel>
    </div>
  );
}
