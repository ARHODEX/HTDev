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
  DxcStatusTabs,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { formatDateFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import {
  fetchAdminTickets,
  ticketStatusLabel,
  type TicketStatus,
} from "@/lib/tickets";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; pageSize?: string }>;
}) {
  await requireAdminPage("/tickets");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const status = (sp.status as TicketStatus | undefined) || undefined;
  const data = await fetchAdminTickets({ status, q: sp.q, page, pageSize });
  const filterParams = { q: sp.q, status: sp.status, pageSize: String(pageSize) };

  const tabs = [
    { href: "/tickets", label: "همه", active: !status },
    {
      href: "/tickets?status=OPEN",
      label: "باز",
      active: status === "OPEN",
      count: data?.counts.open,
    },
    {
      href: "/tickets?status=IN_PROGRESS",
      label: "در جریان",
      active: status === "IN_PROGRESS",
      count: data?.counts.inProgress,
    },
    {
      href: "/tickets?status=WAITING_FOR_USER",
      label: "منتظر کاربر",
      active: status === "WAITING_FOR_USER",
      count: data?.counts.waitingForUser,
    },
  ];

  return (
    <>
      <DxcPageHeader eyebrow="پشتیبانی" title="تیکت‌ها" />
      <DxcStatusTabs items={tabs} />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت تیکت‌ها ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="تیکتی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "موضوع",
                "مشتری",
                "وضعیت",
                "دوره",
                "پیام",
                "آخرین فعالیت",
                "عملیات",
              ]}
            >
              {data.items.map((t) => (
                <DxcRow
                  key={t.id}
                  href={`/tickets/${t.id}`}
                  cells={[
                    t.subject,
                    t.user ? (
                      <DxcLink key="u" href={`/customers/${t.user.id}`}>
                        {t.user.displayName}
                      </DxcLink>
                    ) : (
                      "—"
                    ),
                    <DxcStatusBadge key="s" status={t.status} label={ticketStatusLabel(t.status)} />,
                    t.course ? (
                      <DxcLink key="c" href={`/courses/${t.course.id}`}>
                        {t.course.title}
                      </DxcLink>
                    ) : (
                      "—"
                    ),
                    (t.messageCount ?? 0).toLocaleString("fa-IR"),
                    formatDateFa(t.updatedAt),
                  ]}
                  actions={<DxcRowActions editHref={`/tickets/${t.id}`} />}
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/tickets", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}