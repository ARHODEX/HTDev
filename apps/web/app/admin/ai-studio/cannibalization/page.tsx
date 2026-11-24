import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioCannibalizationPanel } from "../../../../components/admin/ai-studio/ai-studio-cannibalization-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/cannibalization");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="تداخل کلمات کلیدی"
        description="تشخیص cannibalization بدون تغییر خودکار."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioCannibalizationPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
