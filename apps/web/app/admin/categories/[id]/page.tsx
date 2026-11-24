import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryEditorForm } from "../../../../components/admin/category-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { fetchAdminCategory } from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

export default async function EditCategoryPage({ params }: { params: Params }) {
  await requireAdminPage("/admin/categories/[id]");
  const { id } = await params;
  const category = await fetchAdminCategory(id);
  if (!category) notFound();

  return (
    <AdminPageContainer>
      <section className="admin-page">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 10"
        title={category.title}
        description="ویرایش دسته از GET /admin/categories/:id — بدون وابستگی به فهرست محدود."
        actions={
          <Link href="/admin/categories" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <CategoryEditorForm
        categoryId={category.id}
        initial={{
          slug: category.slug,
          title: category.title,
          summary: category.summary ?? "",
          sortOrder: String(category.sortOrder),
        }}
      />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
