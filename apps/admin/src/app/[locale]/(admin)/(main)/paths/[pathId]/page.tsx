import { PathEditorForm } from "@/components/forms/path-editor-form";
import {
  DxcActionLink,
  DxcDataTable,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcRowActions,
} from "@/components/dxc/page-kit";
import { fetchAdminPath } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";

type Params = Promise<{ pathId: string }>;

export default async function PathDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/paths/[pathId]");
  const { pathId } = await params;
  const path = await fetchAdminPath(pathId);

  if (!path) {
    return <DxcErrorState title="مسیر یافت نشد" />;
  }

  return (
    <>
      <DxcPageHeader
        title={path.title}
        description={`${path.steps.length.toLocaleString("fa-IR")} گام`}
        actions={
          <DxcActionLink
            href={`/paths/${pathId}/steps/new`}
            size="sm"
            variant="outline"
          >
            گام جدید
          </DxcActionLink>
        }
      />
      <DxcPanel title="مشخصات مسیر" className="mb-6">
        <PathEditorForm
          pathId={pathId}
          initial={{
            slug: path.slug,
            title: path.title,
            summary: path.summary ?? "",
            published: path.published,
            sortOrder: String(path.sortOrder),
          }}
        />
      </DxcPanel>
      <DxcPanel title="گام‌ها">
        <DxcDataTable headers={["عنوان", "ترتیب", "عملیات"]}>
          {path.steps.map((s) => (
            <DxcRow
              key={s.id}
              href={`/paths/${pathId}/steps/${s.id}`}
              cells={[s.title, s.sortOrder.toLocaleString("fa-IR")]}
              actions={
                <DxcRowActions
                  editHref={`/paths/${pathId}/steps/${s.id}`}
                  previewHref={publicWebHref(
                    `/paths/${path.slug}/${s.slug}`,
                  )}
                />
              }
            />
          ))}
        </DxcDataTable>
      </DxcPanel>
    </>
  );
}