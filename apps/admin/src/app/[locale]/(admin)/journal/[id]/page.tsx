import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { ArticleEditorForm } from "@/components/dxc/article-editor-form";
import { ArticleInsightsPanel } from "@/components/dxc/article-insights-panel";
import { DxcPageHeader } from "@/components/dxc/page-kit";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  fetchAdminArticle,
  fetchAdminPathInsights,
} from "@/lib/admin";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebUrl } from "@/lib/site-url";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

function defaultInsightRange() {
  const to = new Date();
  const from = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - 29),
  );
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export default async function EditArticlePage({ params }: { params: Params }) {
  const locale = await getLocale();

  await requireAdminPage("/journal/[id]");
  const { id } = await params;
  const [article, topicOptions] = await Promise.all([
    fetchAdminArticle(id),
    loadTopicOptionsForEditors(),
  ]);
  if (!article) notFound();

  const range = defaultInsightRange();
  const insights = await fetchAdminPathInsights({
    path: `/journal/${article.slug}`,
    from: range.from,
    to: range.to,
  });

  const web = publicWebUrl();

  return (
    <div>
      <DxcPageHeader
        title={article.title}
        description={copy(locale, "mf76ea2f3dbdf")}
        actions={
          <div className="flex gap-2">
            <a href={`${web}/journal/${article.slug}`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "maae3833000f8")}</Button>
            </a>
            <Link href="/journal">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "md0a83471114b")}</Button>
            </Link>
          </div>
        }
      />
      <ArticleInsightsPanel slug={article.slug} insights={insights} />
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
    </div>
  );
}