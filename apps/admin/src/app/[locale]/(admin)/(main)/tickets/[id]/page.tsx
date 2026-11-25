import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { fetchAdminTicket, ticketStatusLabel } from "@/lib/tickets";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function TicketDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/tickets/[id]");
  const { id } = await params;
  const ticket = await fetchAdminTicket(id);
  if (!ticket) notFound();

  return (
    <>
      <DxcPageHeader
        title={ticket.subject}
        actions={
          <DxcLink href="/tickets" className="text-sm text-brand-500">
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="خلاصه">
        <DxcFactGrid
          facts={[
            {
              label: "وضعیت",
              value: (
                <DxcStatusBadge
                  status={ticket.status}
                  label={ticketStatusLabel(ticket.status)}
                />
              ),
            },
            {
              label: "مشتری",
              value: ticket.user ? (
                <DxcLink href={`/customers/${ticket.user.id}`}>
                  {ticket.user.displayName}
                </DxcLink>
              ) : (
                "—"
              ),
            },
            {
              label: "دوره",
              value: ticket.course?.title ?? "—",
            },
            { label: "ایجاد", value: formatDateFa(ticket.createdAt) },
            { label: "به‌روزرسانی", value: formatDateFa(ticket.updatedAt) },
          ]}
        />
      </DxcPanel>
      {ticket.messages?.length ? (
        <DxcPanel title="پیام‌ها" className="mt-6">
          <ul className="space-y-3">
            {ticket.messages.map((m) => (
              <li key={m.id} className="rounded-xl border px-4 py-3 text-sm">
                <p className="mb-1 text-theme-xs text-gray-500">
                  {m.authorRole} · {formatDateFa(m.createdAt)}
                </p>
                <p className="whitespace-pre-wrap">{m.body}</p>
              </li>
            ))}
          </ul>
        </DxcPanel>
      ) : null}
    </>
  );
}