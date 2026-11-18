import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  ARTICLE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { ArticleEditorForm } from "../../../../components/admin/article-editor-form";
import { fetchAdminArticle } from "../../../../lib/admin";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

type Params = Promise<{ id: string }>;

export default async function EditArticlePage({ params }: { params: Params }) {
  const { id } = await params;
  const [article, topicOptions] = await Promise.all([
    fetchAdminArticle(id),
    loadTopicOptionsForEditors(),
  ]);
  if (!article) notFound();

  return (
    <section className="admin-page admin-course-editor-page admin-article-editor-page">
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">ژورنال · فضای کاری پرمیوم · Wave 6</p>
          <h1 className="admin-page__title">{article.title}</h1>
          <p className="admin-page__subtitle">
            محتوا، موضوعات، انتشار، رسانه و سئو را جداگانه مدیریت کنید. انتشار
            تصادفی نکنید — وضعیت پیش‌نویس را تا تأیید نهایی حفظ کنید.
          </p>
          <div
            className="admin-course-workspace__meta"
            aria-label="وضعیت مقاله"
          >
            <Badge status={article.published ? "success" : "pending"}>
              {article.published ? "منتشرشده" : "پیش‌نویس"}
            </Badge>
            {article.readingMinutes != null ? (
              <span className="admin-course-workspace__chip">
                {article.readingMinutes.toLocaleString("fa-IR")} دقیقه مطالعه
              </span>
            ) : null}
            <span className="admin-course-workspace__chip">
              {(article.topicIds?.length ?? 0).toLocaleString("fa-IR")} موضوع
            </span>
            <code className="admin-course-workspace__slug" dir="ltr">
              /journal/{article.slug}
            </code>
          </div>
        </div>
        <div className="admin-course-workspace__hero-actions">
          <Link
            href={`/journal/${article.slug}`}
            className="admin-range__submit"
            target="_blank"
            rel="noreferrer"
          >
            مشاهده عمومی
          </Link>
          <Link href="/admin/journal" className="admin-course-workspace__ghost">
            بازگشت به فهرست
          </Link>
        </div>
      </header>

      <AdminWorkspaceTabs
        tabs={ARTICLE_WORKSPACE_TABS}
        ariaLabel="بخش‌های ویرایش مقاله"
      >
        <ArticleEditorForm
          articleId={article.id}
          topicOptions={topicOptions}
          initial={{
            slug: article.slug,
            title: article.title,
            summary: article.summary ?? "",
            body: article.body,
            coverAsset: article.coverAsset ?? "",
            seoTitle: article.seoTitle ?? "",
            seoDescription: article.seoDescription ?? "",
            ogImage: article.ogImage ?? "",
            noIndex: article.noIndex,
            published: article.published,
            readingMinutes:
              article.readingMinutes == null
                ? ""
                : String(article.readingMinutes),
            sortOrder: String(article.sortOrder),
            topicIds: article.topicIds ?? [],
          }}
        />
      </AdminWorkspaceTabs>
    </section>
  );
}
