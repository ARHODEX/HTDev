import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioAuditPanel } from "@/components/dxc/ai-studio/ai-studio-audit-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/audit");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "md9f0969521f1")}
        description={copy(locale, "m059729483d19")}
      />
      <DxcPanel>
        <AiStudioAuditPanel />
      </DxcPanel>
    </div>
  );
}
