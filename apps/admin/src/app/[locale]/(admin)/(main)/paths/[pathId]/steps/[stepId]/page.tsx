import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { PathStepEditorForm } from "@/components/forms/path-step-editor-form";
import { DxcErrorState, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAdminPathStep } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ pathId: string; stepId: string }>;

export default async function EditPathStepPage({ params }: { params: Params }) {
  const locale = await getLocale();

  await requireAdminPage("/paths/[pathId]/steps/[stepId]");
  const { pathId, stepId } = await params;
  const step = await fetchAdminPathStep(pathId, stepId);
  if (!step) return <DxcErrorState title={copy(locale, "m132bed122d38")} />;

  return (
    <>
      <DxcPageHeader title={step.title} />
      <DxcPanel>
        <PathStepEditorForm
          pathId={pathId}
          stepId={stepId}
          initial={{
            title: step.title,
            summary: step.summary ?? "",
            sortOrder: String(step.sortOrder),
          }}
        />
      </DxcPanel>
    </>
  );
}