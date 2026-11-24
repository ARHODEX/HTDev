import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioSeoIntelligencePanel } from "../../../../components/admin/ai-studio/ai-studio-seo-intelligence-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/seo-intelligence");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="هوشمندی سئو"
        description="مرکز فرمان SEO Intelligence — Wave 18."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            AI Studio
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioSeoIntelligencePanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
