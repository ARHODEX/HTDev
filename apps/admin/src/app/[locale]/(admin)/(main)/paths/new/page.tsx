import { PathEditorForm } from "@/components/forms/path-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewPathPage() {
  await requireAdminPage("/paths/new");
  return (
    <>
      <DxcPageHeader eyebrow="نقشهٔ راه" title="مسیر جدید" />
      <DxcPanel>
        <PathEditorForm />
      </DxcPanel>
    </>
  );
}