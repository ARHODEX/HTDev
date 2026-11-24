import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioResearchPanel } from "../../../../components/admin/ai-studio/ai-studio-research-panel";
import { fetchAiStudioResearchAllowlist } from "../../../../lib/admin";

export default async function AiStudioResearchPage() {
  await requireAdminPage("/admin/ai-studio/research");

  let hosts: string[] = [];
  let error: string | null = null;
  try {
    const data = await fetchAiStudioResearchAllowlist();
    hosts = data.hosts;
  } catch (e) {
    error =
      e instanceof Error
        ? e.message
        : "بارگذاری Research Lab ناموفق بود (مجوز research / AI_STUDIO_V1؟).";
  }

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="Research Lab"
        description="تحقیق رقبا روی allowlist عمومی، با حفاظت SSRF. محتوای صفحات غیرقابل‌اعتماد است."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />

      {error ? <AdminErrorState title="خطا" description={error} /> : null}

      {!error ? (
        <AdminSurface>
          <AdminSectionHeader
            title="تحقیق و کلمات کلیدی"
            description="حجم جست‌وجوی Google فقط وقتی GSC/Ads متصل باشد VERIFIED می‌شود؛ در غیر این صورت UNAVAILABLE/AI_SUGGESTED."
          />
          <AiStudioResearchPanel hosts={hosts} />
        </AdminSurface>
      ) : null}
    </AdminPageContainer>
  );
}
