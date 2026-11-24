import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioPlannerPanel } from "../../../../components/admin/ai-studio/ai-studio-planner-panel";

export default async function AiStudioPlannerPage() {
  await requireAdminPage("/admin/ai-studio/planner");
  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="Content Planner"
        description="سه محتوای هفتگی با اولویت سئو — انتشار هرگز خودکار نیست."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />
      <AdminSurface>
        <AdminSectionHeader
          title="تقویم هفته"
          description="Clusters: Flutter · Python · Cyber Security · Computer Networks"
        />
        <AiStudioPlannerPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
