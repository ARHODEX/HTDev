import { CategoryEditorForm } from "@/components/forms/category-editor-form";
import {
  DxcErrorState,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { fetchAdminCategory } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ id: string }>;

export default async function EditCategoryPage({ params }: { params: Params }) {
  await requireAdminPage("/categories/[id]");
  const { id } = await params;
  const category = await fetchAdminCategory(id);

  if (!category) {
    return (
      <DxcErrorState title="دسته یافت نشد" description="به فهرست دسته‌ها بازگردید." />
    );
  }

  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title={category.title}
        actions={
          <DxcLink
            href="/categories"
            className="text-sm font-medium text-brand-500"
          >
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="ویرایش دسته">
        <CategoryEditorForm
          categoryId={id}
          initial={{
            slug: category.slug,
            title: category.title,
            summary: category.summary ?? "",
            sortOrder: String(category.sortOrder),
          }}
        />
      </DxcPanel>
    </>
  );
}