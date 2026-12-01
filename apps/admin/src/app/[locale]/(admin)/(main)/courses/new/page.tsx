import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { CourseEditorForm } from "@/components/forms/course-editor-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAllAdminCategories } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCoursePage() {
  const locale = await getLocale();

  await requireAdminPage("/courses/new");
  const categories = (await fetchAllAdminCategories()) ?? [];

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={copy(locale, "m5d242ae6a130")}
        description={copy(locale, "m39c48b30f7e8")}
        actions={
          <DxcLink href="/courses" className="text-sm text-brand-500">
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "mba2ff2fad29e")}>
        <CourseEditorForm
          categories={categories.map((c) => ({ id: c.id, title: c.title }))}
        />
      </DxcPanel>
    </>
  );
}