import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@zharfa/ui";
import {
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import { TicketThread } from "../../../../components/ticket-thread";
import { formatDateFa } from "../../../../lib/admin";
import {
  fetchAdminTicket,
  ticketStatusLabel,
} from "../../../../lib/tickets";

type Params = Promise<{ id: string }>;

function statusTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "RESOLVED" || status === "CLOSED") return "ok";
  if (status === "OPEN" || status === "IN_PROGRESS") return "attention";
  return "unknown";
}

export default async function AdminTicketWorkspacePage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/admin/tickets/[id]");
  const { id } = await params;
  const ticket = await fetchAdminTicket(id);
  if (!ticket) notFound();

  return (
    <AdminPageContainer>
      <section className="admin-page dxc-ticket-studio">
      <p className="dxc-eyebrow">
        <Link href="/admin/tickets">صندوق تیکت</Link> · گفتگو
      </p>
      <AdminPageHeader
        title={ticket.subject}
        description="پاسخ و تغییر وضعیت از طریق API مالک؛ اعلان‌ها در صورت پیکربندی ارسال می‌شوند و در تست‌ها mock می‌مانند."
        actions={
          <AdminStatusIndicator
            status={statusTone(ticket.status)}
            label={ticketStatusLabel(ticket.status)}
          />
        }
      />

      <div className="dxc-review-studio__grid">
        <AdminSurface>
          <TicketThread ticket={ticket} isAdmin />
        </AdminSurface>

        <div className="dxc-review-studio__side">
          <AdminSurface>
            <h2 className="admin-page__title" style={{ fontSize: "1rem" }}>
              زمینه مشتری
            </h2>
            <dl className="dxc-facts">
              <div>
                <dt>مشتری</dt>
                <dd>
                  {ticket.user ? (
                    <Link href={`/admin/customers/${ticket.user.id}`}>
                      {ticket.user.displayName}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>نام کاربری</dt>
                <dd dir="ltr">
                  {ticket.user ? `@${ticket.user.username}` : "—"}
                </dd>
              </div>
              <div>
                <dt>ایمیل</dt>
                <dd>{ticket.user?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>دوره مرتبط</dt>
                <dd>
                  {ticket.course ? (
                    <Link href={`/admin/courses/${ticket.course.id}`}>
                      {ticket.course.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>ایجاد</dt>
                <dd>{formatDateFa(ticket.createdAt)}</dd>
              </div>
              <div>
                <dt>آخرین فعالیت</dt>
                <dd>{formatDateFa(ticket.updatedAt)}</dd>
              </div>
            </dl>
            {ticket.user ? (
              <p style={{ marginTop: 12 }}>
                <Link
                  href={`/admin/customers/${ticket.user.id}`}
                  className="dxc-row-actions__btn"
                >
                  Customer 360
                </Link>
                <Link
                  href={`/admin/orders?q=${encodeURIComponent(ticket.user.username)}`}
                  className="dxc-row-actions__btn"
                >
                  سفارش‌ها
                </Link>
              </p>
            ) : null}
          </AdminSurface>

          <AdminSurface>
            <Notice tone="information" title="اعلان‌ها">
              پاسخ و تغییر وضعیت از مسیر Notification موجود emit می‌شود. در محیط
              تست ارسال واقعی SMS/ایمیل انجام نمی‌شود مگر transport واقعی پیکربندی
              شده باشد.
            </Notice>
          </AdminSurface>
        </div>
      </div>
    </section>
    </AdminPageContainer>
  );
}
