import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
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
  fetchAdminTopicOptions,
} from "../../../../lib/admin";

export default async function AdminNewTopicPage() {
  await requireAdminPage("/admin/topics/new");
  const [topics, courses, articles] = await Promise.all([
    fetchAdminTopicOptions(),
    fetchAdminCourseOptions(),
    fetchAdminArticles({ page: 1, pageSize: 100 }),
  ]);

  if (!topics || !courses || !articles) {
    const missing = [
      !topics
        ? "موضوعات (احتمالاً migration جدول Topic روی سرور اجرا نشده)"
        : null,
      !courses ? "دوره‌ها" : null,
      !articles ? "مقالات" : null,
    ].filter(Boolean);
    return (
      <Notice tone="error" title="خطا">
        بارگذاری فرم موضوع ممکن نشد: {missing.join("، ")}. اگر فقط
        موضوعات مشکل دارد، روی سرور{" "}
        <code dir="ltr">pnpm prod:migrate</code> بزنید (بدون seed).
      </Notice>
    );
  }

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-topic-new-heading">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 10"
        title="موضوع جدید"
        description="گزینه‌های والد/دوره از تمام صفحات فهرست بارگذاری می‌شوند (نه فقط ۳۰ ردیف اول)."
        actions={
          <Link href="/admin/topics" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <TopicEditorForm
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
      />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
