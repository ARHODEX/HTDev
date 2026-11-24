import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@zharfa/ui";
import { TopicEditorForm } from "../../../../components/admin/topic-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import {
  fetchAdminArticles,
  fetchAdminCourseOptions,
  fetchAdminTopic,
  fetchAdminTopicOptions,
} from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

export default async function AdminTopicEditPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/admin/topics/[id]");
  const { id } = await params;
  const [topic, topics, courses, articles] = await Promise.all([
    fetchAdminTopic(id),
    fetchAdminTopicOptions(),
    fetchAdminCourseOptions(),
    fetchAdminArticles({ page: 1, pageSize: 100 }),
  ]);

  if (!topic) notFound();
  if (!topics || !courses || !articles) {
    const missing = [
      !topics ? "فهرست موضوعات (migration؟)" : null,
      !courses ? "دوره‌ها" : null,
      !articles ? "مقالات" : null,
    ].filter(Boolean);
    return (
      <Notice tone="error" title="خطا">
        بارگذاری فرم موضوع ممکن نشد: {missing.join("، ")}.
      </Notice>
    );
  }

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-topic-edit-heading">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 10"
        title="ویرایش موضوع"
        description={
          <span dir="ltr">{topic.href}</span>
        }
        actions={
          <Link href="/admin/topics" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <TopicEditorForm
        topicId={topic.id}
        initial={{
          name: topic.name,
          slug: topic.slug,
          description: topic.description ?? "",
          introContent: topic.introContent ?? "",
          seoTitle: topic.seoTitle ?? "",
          seoDescription: topic.seoDescription ?? "",
          h1: topic.h1 ?? "",
          parentTopicId: topic.parentTopicId ?? "",
          canonicalUrl: topic.canonicalUrl ?? "",
          indexable: topic.indexable,
          status: topic.status,
          sortOrder: String(topic.sortOrder),
          courseIds: topic.courseIds,
          articleIds: topic.articleIds,
        }}
        parentOptions={topics.map((t) => ({
          id: t.id,
          label: t.name,
          slug: t.slug,
        }))}
        courseOptions={courses.map((c) => ({
          id: c.id,
          label: c.title,
          slug: c.slug,
        }))}
        articleOptions={articles.items.map((a) => ({
          id: a.id,
          label: a.title,
          slug: a.slug,
        }))}
        relationOptions={topics.map((t) => ({
          id: t.id,
          label: t.name,
          slug: t.slug,
        }))}
        existingRelations={topic.relations}
      />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
