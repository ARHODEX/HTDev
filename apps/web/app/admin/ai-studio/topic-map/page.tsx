import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioTopicMapPanel } from "../../../../components/admin/ai-studio/ai-studio-topic-map-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/topic-map");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="نقشه اعتبار موضوعی"
        description="امتیاز پوشش داخلی — نه Google Authority."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioTopicMapPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
