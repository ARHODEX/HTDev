import { TopicEditorForm } from "@/components/forms/topic-editor-form";
import { DxcEditorPlate, DxcPageHeader } from "@/components/dxc/page-kit";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewTopicPage() {
  await requireAdminPage("/topics/new");
  const parents = await loadTopicOptionsForEditors();
  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title="تاپیک جدید"
        description="ایجاد تاپیک تازه در کاتالوگ."
      />
      <DxcEditorPlate title="مشخصات">
        <TopicEditorForm parentOptions={parents} />
      </DxcEditorPlate>
    </>
  );
}
