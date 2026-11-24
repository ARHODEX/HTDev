import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioInternalLinksPanel } from "../../../../components/admin/ai-studio/ai-studio-internal-links-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/internal-links");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="لینک‌سازی داخلی"
        description="پیشنهاد لینک و تشخیص لینک شکسته."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioInternalLinksPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
