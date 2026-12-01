import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { InstructorCreateForm } from "@/components/forms/instructor-create-form";
import { DxcLink, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewInstructorPage() {
  const locale = await getLocale();

  await requireAdminPage("/instructors/new");

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m71b466f1ab61")}
        title={copy(locale, "m4c897c36ac5f")}
        description={copy(locale, "m9e7519262d2b")}
        actions={
          <DxcLink
            href="/instructors"
            className="text-sm font-medium text-brand-500"
          >
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "mef12e68d9500")}>
        <InstructorCreateForm />
      </DxcPanel>
    </>
  );
}
