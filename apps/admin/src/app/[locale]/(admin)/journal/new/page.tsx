import { ArticleEditorForm } from "@/components/dxc/article-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { loadTopicOptionsForEditors } from "@/lib/admin-topic-options";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewArticlePage() {
  await requireAdminPage("/journal/new");
  const topicOptions = await loadTopicOptionsForEditors();
  return (
    <div>
      <DxcPageHeader
        title="ساخت مقاله"
        description="محتوا، موضوعات و انتشار را ذخیره کنید."
        actions={
          <Link href="/journal">
            <Button variant="outline" size="sm" type="button">
              بازگشت
            </Button>
          </Link>
        }
      />
      <DxcPanel>
        <ArticleEditorForm topicOptions={topicOptions} />
      </DxcPanel>
    </div>
  );
}