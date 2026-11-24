import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import { AdminPageHeader } from "../../../../components/admin/control/primitives";
import { AiStudioGooglePanel } from "../../../../components/admin/ai-studio/ai-studio-google-panel";

export default async function AiStudioGooglePage() {
  await requireAdminPage("/admin/ai-studio/google");

  return (
    <div className="admin-stack">
      <AdminPageHeader
        title="Google Research"
        description="وضعیت واقعی GSC / Ads / GA4. همگام‌سازی فقط با توکن و ملک تأییدشده."
        actions={
          <Link className="button button--ghost" href="/admin/seo/google">
            اتصال OAuth
          </Link>
        }
      />
      <AiStudioGooglePanel />
    </div>
  );
}
