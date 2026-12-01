import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioResearchPanel } from "@/components/dxc/ai-studio/ai-studio-research-panel";
import {
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { fetchAiStudioResearchAllowlist } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/research");
  let hosts: string[] = [];
  let loadError: string | null = null;
  try {
    const allowlist = await fetchAiStudioResearchAllowlist();
    hosts = allowlist.hosts;
  } catch (err) {
    loadError = err instanceof Error ? err.message : copy(locale, "m0d173d21b87b");
  }

  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m87ce6278c64a")}
        description={copy(locale, "mf6448f76f5e9")}
      />
      <DxcPanel>
        {loadError ? (
          <DxcErrorState title={copy(locale, "m70dced65da3b")} description={loadError} />
        ) : (
          <AiStudioResearchPanel hosts={hosts} />
        )}
      </DxcPanel>
    </div>
  );
}
