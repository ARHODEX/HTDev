import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioSettingsForm } from "@/components/dxc/ai-studio/ai-studio-settings-form";
import {
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import {
  fetchAiStudioModels,
  fetchAiStudioSettings,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/settings");
  let settings = null;
  let models: Array<{ id: string; ownedBy?: string; contextLength?: number }> = [];
  try {
    settings = await fetchAiStudioSettings();
  } catch {
    settings = null;
  }
  try {
    const listed = await fetchAiStudioModels();
    models = listed?.models ?? [];
  } catch {
    models = [];
  }

  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "m09926c1b8f0b")}
        description={copy(locale, "m195d757e6392")}
      />
      <DxcPanel>
        {!settings ? (
          <DxcErrorState title={copy(locale, "m9f352d3b4d4e")} />
        ) : (
          <AiStudioSettingsForm initial={settings} models={models} />
        )}
      </DxcPanel>
    </div>
  );
}
