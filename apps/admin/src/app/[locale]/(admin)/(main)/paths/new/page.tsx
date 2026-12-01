import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { PathEditorForm } from "@/components/forms/path-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewPathPage() {
  const locale = await getLocale();

  await requireAdminPage("/paths/new");
  return (
    <>
      <DxcPageHeader eyebrow={copy(locale, "mbf83b3b19c56")} title={copy(locale, "m56a0afdd1df3")} />
      <DxcPanel>
        <PathEditorForm />
      </DxcPanel>
    </>
  );
}