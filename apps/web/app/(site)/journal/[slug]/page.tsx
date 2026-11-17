import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "../../../../components/article-body";
import { ArticleCard } from "../../../../components/article-card";
import { ArticleShareLink } from "../../../../components/article-share-link";
import { DisinabArticleCarousel } from "../../../../components/disinab-article-carousel";
import {
  DisinabBadge,
  DisinabPlate,
} from "../../../../components/disinab";
import {
  inlinePlainText,
  parseArticleMarkdown,
  type Block,
} from "../../../../lib/article-markdown";
import { fetchArticle, fetchArticles } from "../../../../lib/catalog";
import {
  INSTRUCTOR_NAME,
  SHOW_INSTRUCTOR_NAME,
} from "../../../../lib/instructor-display";
import { buildPageMetadata } from "../../../../lib/seo";
import { absoluteUrl } from "../../../../lib/site-url";
import { articlePageGraph } from "../../../../lib/structured-data";

type Params = Promise<{ slug: string }>;

function plainFromBlocks(blocks: Block[]): string {
  return blocks
    .map((block) => {
      if (
        block.type === "h2" ||
        block.type === "h3" ||
        block.type === "h4" ||
        block.type === "p" ||
        block.type === "quote"
      ) {
        return inlinePlainText(block.inlines);
      }
      if (block.type === "ul" || block.type === "ol") {
        return block.items.map((item) => inlinePlainText(item)).join(" ");
      }
      if (block.type === "code") return block.text;
      if (block.type === "faq") {
        return `${inlinePlainText(block.question)} ${plainFromBlocks(block.answer)}`;
      }
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractFaqs(blocks: Block[]): Array<{ question: string; answer: string }> {
  const out: Array<{ question: string; answer: string }> = [];
  for (const block of blocks) {
    if (block.type === "faq") {
      const question = inlinePlainText(block.question);
      const answer = plainFromBlocks(block.answer);
      if (question && answer) out.push({ question, answer });
    }
  }
  return out;
}

function formatFaDate(value: string | null | undefined) {
  if (!value) return null;
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(
    new Date(value),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchArticle(slug);
  if (!article) {
    return buildPageMetadata({
      title: "مقاله یافت نشد",
      description: "این مقاله منتشر نشده است.",
      path: `/journal/${slug}`,
      noIndex: true,
    });
  }
  const topicNames = (article.topics ?? []).map((topic) => topic.name);
  return buildPageMetadata({
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.summary || article.title,
    path: article.href,
    imagePath: article.ogImage || article.coverAsset,
    noIndex: article.noIndex,
    kind: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt ?? article.publishedAt,
    authors: SHOW_INSTRUCTOR_NAME ? [INSTRUCTOR_NAME] : ["DXCode"],
    keywords: topicNames.length > 0 ? topicNames : [article.title, "مقالات DXCode"],
    section: topicNames[0] ?? "مقالات",
    tags: topicNames,
  });
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { slug } = await params;
  const article = await fetchArticle(slug);
  if (!article) notFound();

  const others = (await fetchArticles())
    .filter((item) => item.slug !== article.slug)
    .slice(0, 4);

  const blocks = parseArticleMarkdown(article.body);
  const toc = blocks
    .filter((block) => block.type === "h2" || block.type === "h3")
    .map((block) => {
      if (block.type !== "h2" && block.type !== "h3") return null;
      return {
        id: block.id,
        label: inlinePlainText(block.inlines),
        level: block.type === "h2" ? 2 : 3,
      };
    })
    .filter(
      (item): item is { id: string; label: string; level: 2 | 3 } =>
        Boolean(item && item.label),
    );

  const description =
    article.seoDescription || article.summary || article.title;
  const shareImage = article.ogImage || article.coverAsset;
  const pageUrl = absoluteUrl(article.href);
  const wordCount = article.body
    .replace(/[#>*`_\-[\]()]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  const topics = article.topics ?? [];
  const topicNames = topics.map((topic) => topic.name);
  const faqs = extractFaqs(blocks);
  const publishedLabel = formatFaDate(article.publishedAt);
  const updatedLabel = formatFaDate(article.updatedAt);

  const jsonLd = articlePageGraph({
    headline: article.title,
    description,
    path: article.href,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    image: shareImage,
    readingMinutes: article.readingMinutes,
    wordCount,
    articleSection: topicNames[0] ?? "مقالات",
    keywords:
      topicNames.length > 0 ? topicNames : [article.title, "مقالات DXCode"],
    about: topics.map((topic) => ({ name: topic.name, url: topic.href })),
    faqs,
    toc: toc.map((item) => ({
      name: item.label,
      url: `${pageUrl}#${item.id}`,
    })),
  });

  return (
    <article
      className="reading disinab-article"
      itemScope
      itemType="https://schema.org/BlogPosting"
      lang="fa"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <DisinabPlate
        className="disinab-article__hero"
        aria-labelledby="article-title"
      >
        <nav className="crumbs disinab-article__crumbs" aria-label="مسیر صفحه">
          <Link href="/">خانه</Link>
          <span aria-hidden="true">/</span>
          <Link href="/journal">مقالات</Link>
          {topics[0] ? (
            <>
              <span aria-hidden="true">/</span>
              <Link href={topics[0].href}>{topics[0].name}</Link>
            </>
          ) : null}
        </nav>

        <div className="disinab-article__hero-grid">
          <div className="disinab-article__intro">
            <div className="disinab-article__brand-row">
              <p className="disinab__brand">مقالات DXCode</p>
              {topics.length > 0 ? (
                <div className="disinab-article__badges">
                  {topics.slice(0, 2).map((topic) => (
                    <Link
                      key={topic.slug}
                      href={topic.href}
                      className="topic-chip"
                    >
                      {topic.name}
                    </Link>
                  ))}
                </div>
              ) : (
                <DisinabBadge tone="muted">ژورنال</DisinabBadge>
              )}
            </div>

            <h1 id="article-title" itemProp="headline">
              {article.title}
            </h1>

            {article.summary ? (
              <p className="disinab__line" itemProp="description">
                {article.summary}
              </p>
            ) : null}
          </div>

          {article.coverAsset ? (
            <figure className="disinab-article__cover" itemProp="image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.coverAsset}
                alt={`تصویر شاخص مقاله «${article.title}»`}
                decoding="async"
                fetchPriority="high"
              />
              <figcaption className="visually-hidden">
                تصویر شاخص مقاله {article.title}
              </figcaption>
            </figure>
          ) : (
            <div
              className="disinab-article__cover disinab-article__cover--blank"
              aria-hidden="true"
            >
              <span>DXCODE</span>
              <em>ARTICLE</em>
            </div>
          )}
        </div>

        <div className="disinab-article__hero-foot">
          <dl className="disinab-article__meta">
            <div>
              <dt>زمان مطالعه</dt>
              <dd>
                {article.readingMinutes.toLocaleString("fa-IR")} دقیقه
                <meta
                  itemProp="timeRequired"
                  content={`PT${Math.round(article.readingMinutes)}M`}
                />
              </dd>
            </div>
            <div>
              <dt>انتشار</dt>
              <dd>
                {article.publishedAt ? (
                  <time dateTime={article.publishedAt} itemProp="datePublished">
                    {publishedLabel}
                  </time>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>بروزرسانی</dt>
              <dd>
                {article.updatedAt ? (
                  <time dateTime={article.updatedAt} itemProp="dateModified">
                    {updatedLabel}
                  </time>
                ) : article.publishedAt ? (
                  <>
                    {publishedLabel}
                    <meta itemProp="dateModified" content={article.publishedAt} />
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div
              itemProp={SHOW_INSTRUCTOR_NAME ? "author" : "publisher"}
              itemScope
              itemType={
                SHOW_INSTRUCTOR_NAME
                  ? "https://schema.org/Person"
                  : "https://schema.org/Organization"
              }
            >
              <dt>{SHOW_INSTRUCTOR_NAME ? "نویسنده" : "ناشر"}</dt>
              <dd itemProp="name">
                {SHOW_INSTRUCTOR_NAME ? INSTRUCTOR_NAME : "DXCode"}
              </dd>
            </div>
          </dl>
          <div className="disinab-article__tools">
            <ArticleShareLink url={pageUrl} />
            <Link href="/journal" className="disinab-article__index-link">
              همهٔ مقالات
            </Link>
          </div>
        </div>
      </DisinabPlate>

      <div className="disinab-article__layout">
        <aside className="disinab-article__toc" aria-label="فهرست مطالب">
          <DisinabPlate className="disinab-article__panel" aura={false}>
            <p className="disinab-article__panel-title" id="article-toc-title">
              در این مقاله
            </p>
            {toc.length > 0 ? (
              <ol className="disinab-article__toc-list" aria-labelledby="article-toc-title">
                {toc.map((item) => (
                  <li key={item.id} data-level={item.level}>
                    <a href={`#${item.id}`}>{item.label}</a>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="disinab__line">
                این مقاله به‌صورت یکپارچه نوشته شده و سرفصل جدا ندارد.
              </p>
            )}
          </DisinabPlate>
        </aside>

        <div className="disinab-article__main">
          <DisinabPlate className="disinab-article__sheet" aura={false}>
            <div className="disinab-article__sheet-chrome" aria-hidden="true">
              <span />
              <span />
              <span />
              <code>article.md</code>
            </div>
            <section
              className="disinab-article__body"
              itemProp="articleBody"
              aria-label="متن مقاله"
            >
              <ArticleBody body={article.body} />
            </section>
            <footer className="disinab-article__close">
              <p>پایان این مقاله</p>
              <Link href="/journal" rel="index">
                بازگشت به مقالات
              </Link>
            </footer>
          </DisinabPlate>
        </div>

        <aside className="disinab-article__rail" aria-label="ادامه مطالعه">
          <DisinabPlate className="disinab-article__panel disinab-article__panel--suggest" aura={false}>
            <p className="disinab-article__panel-kicker">پیشنهاد بعدی</p>
            {others.length > 0 ? (
              <DisinabArticleCarousel
                articles={others}
                ariaLabel="اسلاید مقاله‌های پیشنهادی"
                compact
              />
            ) : (
              <Link className="disinab-article__next" href="/journal">
                <strong>همهٔ مقالات DXCode</strong>
                <span>بازگشت به فهرست</span>
              </Link>
            )}
          </DisinabPlate>
        </aside>
      </div>

      <meta itemProp="inLanguage" content="fa-IR" />
      <meta itemProp="isAccessibleForFree" content="true" />
      <link itemProp="mainEntityOfPage" href={pageUrl} />
      <meta itemProp="wordCount" content={String(wordCount)} />

      {others.length > 0 ? (
        <aside className="disinab-article__more" aria-labelledby="more-notes">
          <DisinabPlate className="disinab-article__more-plate" aura={false}>
            <div className="disinab-article__more-head">
              <h2 id="more-notes">ادامهٔ خواندن</h2>
              <p className="disinab__line">مقاله‌های مرتبط از ژورنال DXCode.</p>
            </div>
            <ul className="note-grid disinab-article__more-grid">
              {others.map((item, index) => (
                <li key={item.id}>
                  <ArticleCard article={item} index={index} />
                </li>
              ))}
            </ul>
          </DisinabPlate>
        </aside>
      ) : null}
    </article>
  );
}
