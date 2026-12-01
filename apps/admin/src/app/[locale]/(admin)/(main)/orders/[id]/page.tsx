import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { OrderInvoice } from "@/components/dxc/order-invoice";
import { fetchAdminOrder } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function OrderDetailPage({ params }: { params: Params }) {
  const locale = await getLocale();

  await requireAdminPage("/orders/[id]");
  const { id } = await params;
  const result = await fetchAdminOrder(id);
  if (["missing", "forbidden", "guest", "expired"].includes(result.kind)) notFound();
  if (result.kind !== "ready") return <section role="alert">
    <h1>{copy(locale, "m995086f7d4ad")}</h1>
    <a href={`/admin/orders/${encodeURIComponent(id)}`}>{copy(locale, "med6ee8fe9d99")}</a>
  </section>;
  const order = result.order;

  return <OrderInvoice order={order} />;
}
