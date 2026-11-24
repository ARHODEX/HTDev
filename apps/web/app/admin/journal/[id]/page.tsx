import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  ARTICLE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { ArticleEditorForm } from "../../../../components/admin/article-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { fetchAdminArticle } from "../../../../lib/admin";
import { loadTopicOptionsForEditors } from "../../../../lib/admin-topic-options";

type Params = Promise<{ id: string }>;

export default async function EditArticlePage({ params }: { params: Params }) {
  await requireAdminPage("/admin/journal/[id]");
  const { id } = await params;
  const [article, topicOptions] = await Promise.all([
    fetchAdminArticle(id),
    loadTopicOptionsForEditors(),
  ]);
  if (!article) notFound();

  return (
    <AdminPageContainer>
      <section className="admin-page admin-course-editor-page admin-article-editor-page">
      <AdminPageHeader
        eyebrow="ژورنال · Wave 10"
        title={article.title}
        description="محتوا، موضوعات، انتشار، رسانه و سئو را جداگانه مدیریت کنید. انتشار تصادفی نکنید."
        actions={
          <>
            <Link
              href={`/journal/${article.slug}`}
              className="dxc-row-actions__btn"
              target="_blank"
              rel="noreferrer"
            >
              مشاهده عمومی
            </Link>
            <Link href="/admin/journal" className="dxc-row-actions__btn">
              بازگشت
            </Link>
          </>
        }
        meta={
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
        }
      />

      <AdminSurface className="dxc-editor-shell">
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
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
