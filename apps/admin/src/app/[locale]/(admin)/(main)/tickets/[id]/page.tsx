import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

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
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m133bc3507ca3")}>
        <DxcFactGrid
          facts={[
            {
              label: copy(locale, "m55518965c603"),
              value: (
                <DxcStatusBadge
                  status={ticket.status}
                  label={ticketStatusLabel(locale, ticket.status)}
                />
              ),
            },
            {
              label: copy(locale, "m01266d478225"),
              value: ticket.user ? (
                <DxcLink href={`/customers/${ticket.user.id}`}>
                  {ticket.user.displayName}
                </DxcLink>
              ) : (
                "—"
              ),
            },
            {
              label: copy(locale, "m053abf8d2b90"),
              value: ticket.course?.title ?? "—",
            },
            { label: copy(locale, "m15802062d864"), value: formatDateFa(locale, ticket.createdAt) },
            { label: copy(locale, "m915a6b85fe4e"), value: formatDateFa(locale, ticket.updatedAt) },
          ]}
        />
      </DxcPanel>
      {ticket.messages?.length ? (
        <DxcPanel title={copy(locale, "maaf449dbfc67")} className="mt-6">
          <ul className="space-y-3">
            {ticket.messages.map((m) => (
              <li key={m.id} className="rounded-xl border px-4 py-3 text-sm">
                <p className="mb-1 text-theme-xs text-gray-500">
                  {m.authorRole} · {formatDateFa(locale, m.createdAt)}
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