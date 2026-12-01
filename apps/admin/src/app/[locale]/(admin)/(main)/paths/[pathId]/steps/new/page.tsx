import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { PathStepEditorForm } from "@/components/forms/path-step-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAdminPath } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ pathId: string }>;

export default async function NewPathStepPage({ params }: { params: Params }) {
  const locale = await getLocale();

  await requireAdminPage("/paths/[pathId]/steps/new");
  const { pathId } = await params;
  const path = await fetchAdminPath(pathId);
  if (!path) notFound();

  return (
    <>
      <DxcPageHeader title={copy(locale, "m88228f5a55a6", { v0: path.title })} />
      <DxcPanel>
        <PathStepEditorForm pathId={pathId} />
      </DxcPanel>
    </>
  );
}