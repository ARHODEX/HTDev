import { PathStepEditorForm } from "@/components/forms/path-step-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAdminPath } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ pathId: string }>;

export default async function NewPathStepPage({ params }: { params: Params }) {
  await requireAdminPage("/paths/[pathId]/steps/new");
  const { pathId } = await params;
  const path = await fetchAdminPath(pathId);
  if (!path) notFound();

  return (
    <>
      <DxcPageHeader title={`گام جدید · ${path.title}`} />
      <DxcPanel>
        <PathStepEditorForm pathId={pathId} />
      </DxcPanel>
    </>
  );
}