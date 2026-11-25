import { ArticleEditorForm } from "@/components/dxc/article-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { fetchAdminArticle } from "@/lib/admin";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebUrl } from "@/lib/site-url";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function EditArticlePage({ params }: { params: Params }) {
  await requireAdminPage("/journal/[id]");
  const { id } = await params;
  const [article, topicOptions] = await Promise.all([
    fetchAdminArticle(id),
    loadTopicOptionsForEditors(),
  ]);
  if (!article) notFound();

  const web = publicWebUrl();

  return (
    <div>
      <DxcPageHeader
        title={article.title}
        description="ویرایش محتوا، سئو و انتشار."
        actions={
          <div className="flex gap-2">
            <a href={`${web}/journal/${article.slug}`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                پیش‌نمایش
              </Button>
            </a>
            <Link href="/journal">
              <Button variant="outline" size="sm" type="button">
                فهرست
              </Button>
            </Link>
          </div>
        }
      />
      <DxcPanel>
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
              article.readingMinutes != null ? String(article.readingMinutes) : "",
            sortOrder: String(article.sortOrder),
            topicIds: article.topicIds ?? article.topics?.map((t) => t.id) ?? [],
          }}
        />
      </DxcPanel>
    </div>
  );
}