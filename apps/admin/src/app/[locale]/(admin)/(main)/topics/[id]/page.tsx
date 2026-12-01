import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { TopicEditorForm } from "@/components/forms/topic-editor-form";
import {
  DxcEditorPlate,
  DxcErrorState,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { fetchAdminTopic } from "@/lib/admin";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ id: string }>;

export default async function EditTopicPage({ params }: { params: Params }) {
  const locale = await getLocale();

  await requireAdminPage("/topics/[id]");
  const { id } = await params;
  const [topic, parents] = await Promise.all([
    fetchAdminTopic(id),
    loadTopicOptionsForEditors(),
  ]);

  if (!topic) {
    return (
      <DxcErrorState title={copy(locale, "m052334fda058")} description={copy(locale, "m55f490de6d96")} />
    );
  }

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={topic.name}
        description={copy(locale, "mbdcbf04ea199")}
      />
      <DxcEditorPlate title={copy(locale, "mc89361e1d38b")}>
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
      </DxcEditorPlate>
    </>
  );
}
