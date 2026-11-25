import { CategoryEditorForm } from "@/components/forms/category-editor-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCategoryPage() {
  await requireAdminPage("/categories/new");
  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title="دسته جدید"
        actions={
          <DxcLink
            href="/categories"
            className="text-sm font-medium text-brand-500"
          >
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="مشخصات دسته">
        <CategoryEditorForm />
      </DxcPanel>
    </>
  );
}