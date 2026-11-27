import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@zharfa/ui";
import { PendingRedirect } from "../../../../components/pending-redirect";
import { PaymentRecheck } from "../../../../components/payment-recheck";
import { fetchMyOrder, orderStatusLabel } from "../../../../lib/commerce";
import { safeGatewayRedirectUrl } from "../../../../lib/safe-path";
import { fetchCurrentUser } from "../../../../lib/session";

type Search = Promise<{ orderId?: string; next?: string }>;

export default async function PaymentPendingPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  const { orderId, next: nextRaw } = await searchParams;
  const next = safeGatewayRedirectUrl(nextRaw);
  const user = await fetchCurrentUser();
  const order =
    user && orderId ? await fetchMyOrder(orderId) : null;
  if (order?.status === "PAID") redirect(`/payments/success?orderId=${encodeURIComponent(order.id)}`);

  return (
    <section className="payment-result" aria-labelledby="pending-heading">
      <h1 id="pending-heading" className="payment-result__title">
        در انتظار پرداخت
      </h1>
      <p className="payment-result__subtitle">
        نتیجه پرداخت هنوز تأیید نشده است. پیش از پرداخت دوباره، وضعیت سفارش را بررسی کنید.
      </p>

      {order ? (
        <dl className="payment-result__meta">
          <div>
            <dt>سفارش</dt>
            <dd>{order.id}</dd>
          </div>
          <div>
            <dt>وضعیت</dt>
            <dd>{orderStatusLabel(order.status)}</dd>
          </div>
          <div>
            <dt>مبلغ</dt>
            <dd>{order.amountLabel}</dd>
          </div>
        </dl>
      ) : null}

      <Notice tone="information" title="در انتظار تأیید">
        قطع ارتباط به‌معنای ناموفق بودن پرداخت نیست. نتیجه نهایی را در سفارش‌های حساب خود دنبال کنید.
      </Notice>

      {next && order?.status === "AWAITING_GATEWAY" ? <PendingRedirect nextUrl={next} /> : null}
      {order && !next && ["PENDING", "AWAITING_GATEWAY"].includes(order.status) ? <PaymentRecheck orderId={order.id} /> : null}

      <p className="payment-result__links">
        <Link href="/dashboard/orders">سفارش‌های من</Link>
      </p>
    </section>
  );
}
