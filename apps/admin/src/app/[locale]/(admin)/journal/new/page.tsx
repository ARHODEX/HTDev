import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { ArticleEditorForm } from "@/components/dxc/article-editor-form";
import { DxcPageHeader } from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewArticlePage() {
  const locale = await getLocale();

  await requireAdminPage("/journal/new");
  const topicOptions = await loadTopicOptionsForEditors();
  return (
    <div>
      <DxcPageHeader
        title={copy(locale, "maf47ae047aa4")}
        description={copy(locale, "m07a82fe14a36")}
        actions={
          <Link href="/journal">
            <Button variant="outline" size="sm" type="button">
              {copy(locale, "m972515c439c7")}</Button>
          </Link>
        }
      />
      <ArticleEditorForm topicOptions={topicOptions} />
    </div>
  );
}