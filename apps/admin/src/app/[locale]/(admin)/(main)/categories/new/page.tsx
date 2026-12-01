import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { CategoryEditorForm } from "@/components/forms/category-editor-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCategoryPage() {
  const locale = await getLocale();

  await requireAdminPage("/categories/new");
  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={copy(locale, "m6ba132914e46")}
        actions={
          <DxcLink
            href="/categories"
            className="text-sm font-medium text-brand-500"
          >
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m3c13dbc81918")}>
        <CategoryEditorForm />
      </DxcPanel>
    </>
  );
}