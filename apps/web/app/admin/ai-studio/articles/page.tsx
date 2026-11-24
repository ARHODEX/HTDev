import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioArticlePanel } from "../../../../components/admin/ai-studio/ai-studio-article-panel";

export default async function AiStudioArticlesPage() {
  await requireAdminPage("/admin/ai-studio/articles");

  return (
    <AdminPageContainer>
      <div className="dxc-ai-hero">
        <AdminPageHeader
          eyebrow="AI Studio · Content"
          title="Article Studio"
          description="موضوع → بریف → تأیید انسان → تولید → QA → Draft در Journal. انتشار فقط از Review Studio."
          actions={
            <Link className="button button--ghost" href="/admin/ai-studio/review">
              Review Studio
            </Link>
          }
        />
      </div>
      <AdminSurface className="dxc-editor-shell">
        <AdminSectionHeader
          title="گردش کار مقاله"
          description="متن کامل قبل از تأیید Outline تولید نمی‌شود."
        />
        <AiStudioArticlePanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
