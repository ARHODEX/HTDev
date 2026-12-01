import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcLink,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import {
  fetchInstructorSessionQueue,
  formatDateFa,
} from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function InstructorSessionsPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const locale = await getLocale();

  await requireAdminPage("/instructor-sessions");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const data = await fetchInstructorSessionQueue({
    q: sp.q,
    status: sp.status,
    page,
    pageSize,
  });
  const filterParams = { ...sp, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m71b466f1ab61")}
        title={copy(locale, "mc61cc232f06e")}
        description={copy(locale, "mc36a1b9e66d8")}
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={copy(locale, "m1fc039e00500")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m262456327153")}>
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="SUBMITTED">{copy(locale, "mb2f68e472c16")}</option>
              <option value="UNDER_REVIEW">{copy(locale, "m9df08d087f60")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "m1a6d461462ea")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m6ca3ae6b6786")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "mc7a5581bde23"), copy(locale, "m053abf8d2b90"), copy(locale, "mbbf6cc38d37a"), copy(locale, "m55518965c603"), copy(locale, "mf26c55d9f885"), copy(locale, "m8d1cc546f412")]}
            >
              {data.items.map((row) => (
                <DxcRow
                  key={row.id}
                  href={`/instructor-sessions/${row.id}`}
                  cells={[
                    row.title,
                    <DxcLink key="c" href={`/courses/${row.course.id}`}>
                      {row.course.title}
                    </DxcLink>,
                    row.submittedByProfile ? (
                      <DxcLink
                        key="i"
                        href={`/instructors/${row.submittedByProfile.id}`}
                      >
                        {row.submittedByProfile.publicName}
                      </DxcLink>
                    ) : (
                      "—"
                    ),
                    <DxcStatusBadge
                      key="s"
                      status={row.reviewStatus}
                      label={row.reviewStatus}
                    />,
                    row.submittedAt ? formatDateFa(locale, row.submittedAt) : "—",
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/instructor-sessions/${row.id}`}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) =>
                buildListHref("/instructor-sessions", filterParams, p)
              }
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}