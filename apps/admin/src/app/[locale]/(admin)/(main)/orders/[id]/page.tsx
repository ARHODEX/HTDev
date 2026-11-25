import { OrderInvoice } from "@/components/dxc/order-invoice";
import { fetchAdminOrder } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function OrderDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/orders/[id]");
  const { id } = await params;
  const order = await fetchAdminOrder(id);
  if (!order) notFound();

  return <OrderInvoice order={order} />;
}
