import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { formatDateFa } from "../../../lib/admin";
import {
  fetchAdminTickets,
  ticketStatusLabel,
  type AdminTicketListItem,
  type TicketStatus,
} from "../../../lib/tickets";

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/tickets?${suffix}` : "/admin/tickets";
}

function statusTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "RESOLVED" || status === "CLOSED") return "ok";
  if (status === "OPEN" || status === "IN_PROGRESS") return "attention";
  if (status === "WAITING_FOR_USER") return "unknown";
  return "unknown";
}

const columns: DataTableColumn<AdminTicketListItem>[] = [
  {
    id: "subject",
    header: "موضوع",
    cell: (t) => (
      <Link
        href={`/admin/tickets/${t.id}`}
        className="dxc-table__primary"
      >
        {t.subject}
      </Link>
    ),
  },
  {
    id: "customer",
    header: "مشتری",
    cell: (t) =>
      t.user ? (
        <Link href={`/admin/customers/${t.user.id}`}>
          {t.user.displayName}
        </Link>
      ) : (
        "—"
      ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (t) => (
      <AdminStatusIndicator
        status={statusTone(t.status)}
        label={ticketStatusLabel(t.status)}
      />
    ),
  },
  {
    id: "course",
    header: "دوره",
    cell: (t) =>
      t.course ? (
        <Link href={`/admin/courses/${t.course.id}`}>{t.course.title}</Link>
      ) : (
        "—"
      ),
  },
  {
    id: "messages",
    header: "پیام",
    cell: (t) => (t.messageCount ?? 0).toLocaleString("fa-IR"),
  },
  {
    id: "updated",
    header: "آخرین فعالیت",
    cell: (t) => formatDateFa(t.updatedAt),
  },
  {
    id: "actions",
    header: "اقدام",
    cell: (t) => (
      <Link href={`/admin/tickets/${t.id}`} className="dxc-row-actions__btn">
        گفتگو
      </Link>
    ),
  },
];

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    page?: string;
    pageSize?: string;
  }>;
}) {
  await requireAdminPage("/admin/tickets");
  const sp = await searchParams;
  const status =
    sp.status &&
    [
      "OPEN",
      "IN_PROGRESS",
      "WAITING_FOR_USER",
      "RESOLVED",
      "CLOSED",
    ].includes(sp.status)
      ? (sp.status as TicketStatus)
      : undefined;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const filterParams = {
    status,
    q: sp.q,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminTickets({
    status,
    q: sp.q,
    page,
    pageSize,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-tickets-heading">
      <AdminPageHeader
        eyebrow="پشتیبانی · عملیات"
        title="صندوق تیکت‌ها"
        description="صف واقعی تیکت‌ها با صفحه‌بندی سمت سرور. اولویت یا SLA ساختگی نمایش داده نمی‌شود."
        actions={
          <Link href="/admin/customers" className="dxc-row-actions__btn">
            مشتریان
          </Link>
        }
      />

      {data ? (
        <div className="admin-kpis" style={{ marginBottom: 16 }}>
          <div className="admin-kpis__grid">
            <article className="admin-kpi" data-tone="sale">
              <p className="admin-kpi__label">صندوق فعال</p>
              <p className="admin-kpi__value">
                {data.counts.inbox.toLocaleString("fa-IR")}
              </p>
            </article>
            <article className="admin-kpi">
              <p className="admin-kpi__label">باز</p>
              <p className="admin-kpi__value">
                {data.counts.open.toLocaleString("fa-IR")}
              </p>
            </article>
            <article className="admin-kpi">
              <p className="admin-kpi__label">در حال رسیدگی</p>
              <p className="admin-kpi__value">
                {data.counts.inProgress.toLocaleString("fa-IR")}
              </p>
            </article>
            <article className="admin-kpi">
              <p className="admin-kpi__label">منتظر کاربر</p>
              <p className="admin-kpi__value">
                {data.counts.waitingForUser.toLocaleString("fa-IR")}
              </p>
            </article>
          </div>
        </div>
      ) : null}

      <AdminSurface className="dxc-orders-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="موضوع یا کاربر…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>وضعیت</span>
            <select name="status" defaultValue={status ?? ""}>
              <option value="">همه</option>
              <option value="OPEN">باز</option>
              <option value="IN_PROGRESS">در حال رسیدگی</option>
              <option value="WAITING_FOR_USER">منتظر کاربر</option>
              <option value="RESOLVED">حل‌شده</option>
              <option value="CLOSED">بسته</option>
            </select>
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <button type="submit">اعمال</button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="خطا در دریافت"
            description="صندوق تیکت از API قابل دریافت نبود."
          />
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={data.items}
              caption="صندوق تیکت‌های پشتیبانی"
              empty={
                <AdminEmptyState
                  title="صندوق خالی"
                  description="تیکتی با این فیلتر نیست."
                />
              }
            />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
