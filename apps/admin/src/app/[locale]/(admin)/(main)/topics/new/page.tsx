import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { TopicEditorForm } from "@/components/forms/topic-editor-form";
import { DxcEditorPlate, DxcPageHeader } from "@/components/dxc/page-kit";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewTopicPage() {
  const locale = await getLocale();

  await requireAdminPage("/topics/new");
  const parents = await loadTopicOptionsForEditors();
  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={copy(locale, "mcfca337e5d93")}
        description={copy(locale, "m98e308053dff")}
      />
      <DxcEditorPlate title={copy(locale, "m7baf717d7093")}>
        <TopicEditorForm parentOptions={parents} />
      </DxcEditorPlate>
    </>
  );
}
