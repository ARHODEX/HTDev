import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/paths/[pathId]");
  const { pathId } = await params;
  const path = await fetchAdminPath(pathId);

  if (!path) {
    return <DxcErrorState title={copy(locale, "m907e9cebdbb0")} />;
  }

  return (
    <>
      <DxcPageHeader
        title={path.title}
        description={copy(locale, "m0a4deda04a15", { v0: path.steps.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })}
        actions={
          <DxcActionLink
            href={`/paths/${pathId}/steps/new`}
            size="sm"
            variant="outline"
          >
            {copy(locale, "m18909c6f6afe")}</DxcActionLink>
        }
      />
      <DxcPanel title={copy(locale, "m83b0a03ee070")} className="mb-6">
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
      <DxcPanel title={copy(locale, "m212532697ae5")}>
        <DxcDataTable headers={[copy(locale, "m1a9bdb20dee4"), copy(locale, "m1444ee0065a6"), copy(locale, "m8d1cc546f412")]}>
          {path.steps.map((s) => (
            <DxcRow
              key={s.id}
              href={`/paths/${pathId}/steps/${s.id}`}
              cells={[s.title, s.sortOrder.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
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