import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioClustersPanel } from "../../../../components/admin/ai-studio/ai-studio-clusters-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/clusters");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="خوشه‌های کلیدواژه"
        description="خوشه‌بندی معنایی و توصیه سطح خوشه."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioClustersPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
