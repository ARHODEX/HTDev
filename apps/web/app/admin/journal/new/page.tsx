import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminWorkspaceTabs,
  ARTICLE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { ArticleEditorForm } from "../../../../components/admin/article-editor-form";
import { AdminPageHeader } from "../../../../components/admin/control/primitives";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

export default async function NewArticlePage() {
  await requireAdminPage("/admin/journal/new");
  const topicOptions = await loadTopicOptionsForEditors();
  return (
    <section className="admin-page admin-course-editor-page admin-article-editor-page">
      <AdminPageHeader
        eyebrow="ژورنال · Wave 10"
        title="ساخت مقاله"
        description="ابتدا محتوا و انتشار را ذخیره کنید؛ بعد سئو و رسانه را تکمیل کنید."
        actions={
          <Link href="/admin/journal" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminWorkspaceTabs
        tabs={ARTICLE_WORKSPACE_TABS}
        ariaLabel="بخش‌های ویرایش مقاله"
      >
        <ArticleEditorForm topicOptions={topicOptions} />
      </AdminWorkspaceTabs>
    </section>
  );
}
