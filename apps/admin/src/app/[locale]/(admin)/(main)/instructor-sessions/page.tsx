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
        eyebrow="آموزش"
        title="صف بازبینی جلسات"
        description="جلسات ارسالی مدرس برای QA و انتشار."
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="وضعیت بازبینی">
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="SUBMITTED">ارسال‌شده</option>
              <option value="UNDER_REVIEW">در بازبینی</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت صف ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="موردی در صف نیست" />
        ) : (
          <>
            <DxcDataTable
              headers={["جلسه", "دوره", "مدرس", "وضعیت", "ارسال", "عملیات"]}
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
                    row.submittedAt ? formatDateFa(row.submittedAt) : "—",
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