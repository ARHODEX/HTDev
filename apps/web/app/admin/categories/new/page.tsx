import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { CategoryEditorForm } from "../../../../components/admin/category-editor-form";
import { AdminPageHeader } from "../../../../components/admin/control/primitives";

export default async function NewCategoryPage() {
  await requireAdminPage("/admin/categories/new");
  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 10"
        title="دسته جدید"
        description="ساخت دستهٔ دوره. فیلدها و قرارداد API بدون تغییر حفظ شده‌اند."
        actions={
          <Link href="/admin/categories" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <CategoryEditorForm />
    </section>
  );
}
