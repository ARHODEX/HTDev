import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioReviewPanel } from "../../../../components/admin/ai-studio/ai-studio-review-panel";

export default async function AiStudioReviewPage() {
  await requireAdminPage("/admin/ai-studio/review");

  return (
    <AdminPageContainer>
      <div className="dxc-ai-hero">
        <AdminPageHeader
          eyebrow="AI Studio · Governance"
          title="Review Studio"
          description="دروازهٔ انتشار. تأیید به نسخهٔ مشخص محتوا قفل است؛ ویرایش بعد از تولید تأیید را باطل می‌کند."
          actions={
            <Link
              className="button button--ghost"
              href="/admin/ai-studio/articles"
            >
              Article Studio
            </Link>
          }
        />
      </div>
      <AdminSurface className="dxc-editor-shell">
        <AdminSectionHeader
          title="صف تأیید"
          description="انتشار مقاله نیازمند ai_studio.publish و تطبیق hash نسخه است."
        />
        <AiStudioReviewPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
