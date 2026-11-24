import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioContentGapsPanel } from "../../../../components/admin/ai-studio/ai-studio-content-gaps-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/content-gaps");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="شکاف محتوا"
        description="مقایسه شواهدی DXCode با رقبا."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioContentGapsPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
