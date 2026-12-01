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
  const locale = await getLocale();

  await requireAdminPage("/tickets");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const status = (sp.status as TicketStatus | undefined) || undefined;
  const data = await fetchAdminTickets({ status, q: sp.q, page, pageSize });
  const filterParams = { q: sp.q, status: sp.status, pageSize: String(pageSize) };

  const tabs = [
    { href: "/tickets", label: copy(locale, "mbf742c5a3d64"), active: !status },
    {
      href: "/tickets?status=OPEN",
      label: copy(locale, "mfc30c6605bfd"),
      active: status === "OPEN",
      count: data?.counts.open,
    },
    {
      href: "/tickets?status=IN_PROGRESS",
      label: copy(locale, "ma0fc5d1e6ddf"),
      active: status === "IN_PROGRESS",
      count: data?.counts.inProgress,
    },
    {
      href: "/tickets?status=WAITING_FOR_USER",
      label: copy(locale, "m7ed80da46b0f"),
      active: status === "WAITING_FOR_USER",
      count: data?.counts.waitingForUser,
    },
  ];

  return (
    <>
      <DxcPageHeader eyebrow={copy(locale, "mfbacb02bf844")} title={copy(locale, "m6a9b440cd781")} />
      <DxcStatusTabs items={tabs} />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={copy(locale, "m1fc039e00500")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "me967f69df502")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m2d44499692db")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "m3931f20711c0"),
                copy(locale, "m01266d478225"),
                copy(locale, "m55518965c603"),
                copy(locale, "m053abf8d2b90"),
                copy(locale, "m8cd47c674c43"),
                copy(locale, "me659c15702a9"),
                copy(locale, "m8d1cc546f412"),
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
                    <DxcStatusBadge key="s" status={t.status} label={ticketStatusLabel(locale, t.status)} />,
                    t.course ? (
                      <DxcLink key="c" href={`/courses/${t.course.id}`}>
                        {t.course.title}
                      </DxcLink>
                    ) : (
                      "—"
                    ),
                    (t.messageCount ?? 0).toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    formatDateFa(locale, t.updatedAt),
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