import { OrderActionsForm } from "@/components/dxc/order-actions-form";
import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminOrder, formatDateFa, formatTomanFa } from "@/lib/admin";
import { orderStatusLabel, providerLabel } from "@/lib/commerce-shared";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function OrderDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/orders/[id]");
  const { id } = await params;
  const order = await fetchAdminOrder(id);
  if (!order) notFound();

  const license = order.licenses[0];

  return (
    <>
      <DxcPageHeader
        eyebrow="میزکار سفارش"
        title={order.course.title}
        actions={
          <DxcLink href="/orders" className="text-sm text-brand-500">
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="خلاصه">
        <DxcFactGrid
          facts={[
            { label: "شناسه", value: <span dir="ltr">{order.id}</span> },
            {
              label: "وضعیت",
              value: (
                <DxcStatusBadge status={order.status} label={orderStatusLabel(order.status)} />
              ),
            },
            { label: "مبلغ", value: formatTomanFa(order.amountToman) },
            { label: "درگاه", value: providerLabel(order.paymentProvider) },
            { label: "ایجاد", value: formatDateFa(order.createdAt) },
            {
              label: "پرداخت",
              value: order.paidAt ? formatDateFa(order.paidAt) : "—",
            },
            { label: "مشتری", value: order.user.displayName },
            {
              label: "دوره",
              value: (
                <DxcLink href={`/courses/${order.course.id}`}>{order.course.title}</DxcLink>
              ),
            },
            {
              label: "لایسنس",
              value: license
                ? `${license.status}${license.licenseKey ? " · کلید دارد" : ""}`
                : "—",
            },
          ]}
        />
      </DxcPanel>
      {order.payments.length > 0 ? (
        <DxcPanel title="تراکنش‌ها" className="mt-6">
          <ul className="space-y-2 text-sm">
            {order.payments.map((tx) => (
              <li key={tx.id} className="rounded-lg border px-3 py-2" dir="ltr">
                {tx.id} · {tx.status} · {tx.gatewayRefId ?? "—"}
              </li>
            ))}
          </ul>
        </DxcPanel>
      ) : null}

      <DxcPanel title="اقدامات مجاز" className="mt-6">
        <OrderActionsForm
          orderId={order.id}
          status={order.status}
          allowedNextStatuses={order.allowedNextStatuses}
          canRetryLicense={
            order.status === "PAID" &&
            (order.licenses.length === 0 ||
              order.licenses.some((l) =>
                ["FAILED", "PENDING", "QUEUED"].includes(l.status),
              ))
          }
        />
      </DxcPanel>
    </>
  );
}