import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/categories/[id]");
  const { id } = await params;
  const category = await fetchAdminCategory(id);

  if (!category) {
    return (
      <DxcErrorState title={copy(locale, "mbd9f850c650a")} description={copy(locale, "m49ee9beb5817")} />
    );
  }

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={category.title}
        actions={
          <DxcLink
            href="/categories"
            className="text-sm font-medium text-brand-500"
          >
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m90a2865ec2f3")}>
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