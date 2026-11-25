import { TopicEditorForm } from "@/components/forms/topic-editor-form";
import {
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { fetchAdminTopic } from "@/lib/admin";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ id: string }>;

export default async function EditTopicPage({ params }: { params: Params }) {
  await requireAdminPage("/topics/[id]");
  const { id } = await params;
  const [topic, parents] = await Promise.all([
    fetchAdminTopic(id),
    loadTopicOptionsForEditors(),
  ]);

  if (!topic) {
    return (
      <DxcErrorState title="تاپیک یافت نشد" description="شناسه نامعتبر یا دسترسی ندارید." />
    );
  }

  return (
    <>
      <DxcPageHeader eyebrow="کاتالوگ" title={topic.name} />
      <DxcPanel title="ویرایش تاپیک">
        <TopicEditorForm
          topicId={id}
          parentOptions={parents}
          initial={{
            name: topic.name,
            slug: topic.slug,
            description: topic.description ?? "",
            status: topic.status,
            sortOrder: String(topic.sortOrder),
            parentTopicId: topic.parent?.id ?? "",
            indexable: topic.indexable,
          }}
        />
      </DxcPanel>
    </>
  );
}