import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioKeywordsPanel } from "../../../../components/admin/ai-studio/ai-studio-keywords-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/keywords");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="کلمات کلیدی"
        description="نرمال‌سازی، provenance، intent و نگاشت."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioKeywordsPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
