import {
  AdminWorkspaceTabs,
  ARTICLE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { ArticleEditorForm } from "../../../../components/admin/article-editor-form";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

export default async function NewArticlePage() {
  const topicOptions = await loadTopicOptionsForEditors();
  return (
    <section className="admin-page admin-course-editor-page admin-article-editor-page">
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">ژورنال · مقاله جدید</p>
          <h1 className="admin-page__title">ساخت مقاله</h1>
          <p className="admin-page__subtitle">
            ابتدا محتوا و انتشار را ذخیره کنید؛ بعد می‌توانید سئو و رسانه را
            تکمیل کنید.
          </p>
        </div>
      </header>
      <AdminWorkspaceTabs
        tabs={ARTICLE_WORKSPACE_TABS}
        ariaLabel="بخش‌های ویرایش مقاله"
      >
        <ArticleEditorForm topicOptions={topicOptions} />
      </AdminWorkspaceTabs>
    </section>
  );
}
