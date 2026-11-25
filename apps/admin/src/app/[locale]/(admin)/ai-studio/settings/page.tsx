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
        eyebrow="AI Studio"
        title="تنظیمات AI"
        description="بودجه، مدل پیش‌فرض و کلید ارائه‌دهنده — بدون نمایش secret."
      />
      <DxcPanel>
        {!settings ? (
          <DxcErrorState title="بارگذاری تنظیمات ناموفق بود" />
        ) : (
          <AiStudioSettingsForm initial={settings} models={models} />
        )}
      </DxcPanel>
    </div>
  );
}
