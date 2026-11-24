import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioSettingsForm } from "../../../../components/admin/ai-studio/ai-studio-settings-form";
import {
  fetchAiStudioModels,
  fetchAiStudioSettings,
} from "../../../../lib/admin";

export default async function AiStudioSettingsPage() {
  await requireAdminPage("/admin/ai-studio/settings");

  let settings: Awaited<ReturnType<typeof fetchAiStudioSettings>> | null = null;
  let models: Array<{ id: string; ownedBy?: string; contextLength?: number }> =
    [];
  let error: string | null = null;

  try {
    settings = await fetchAiStudioSettings();
    try {
      const listed = await fetchAiStudioModels();
      models = listed?.models ?? [];
    } catch {
      models = [];
    }
  } catch (e) {
    error =
      e instanceof Error
        ? e.message
        : "بارگذاری تنظیمات ناموفق بود (AI_STUDIO_V1؟).";
  }

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="تنظیمات AI Studio"
        description="کلید xAI رمزنگاری‌شده در Backend ذخیره می‌شود؛ Frontend فقط Mask می‌بیند."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            بازگشت به Command Center
          </Link>
        }
      />

      {error ? <AdminErrorState title="خطا" description={error} /> : null}

      {settings ? (
        <AdminSurface>
          <AdminSectionHeader
            title="Provider · xAI Grok"
            description={`Provider پیش‌فرض: ${settings.defaultProvider ?? "—"}`}
          />
          <AiStudioSettingsForm initial={settings} models={models} />
        </AdminSurface>
      ) : null}
    </AdminPageContainer>
  );
}
