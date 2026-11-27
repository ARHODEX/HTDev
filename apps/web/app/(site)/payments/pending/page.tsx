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

  const reallyPaid = order?.status === "PAID";

  const awaitingConfirmation =
    !next && !reallyPaid;

  const canRedirectToGateway =
    Boolean(
      next &&
      user &&
      order?.status === "AWAITING_GATEWAY"
    );


  return (
    <section className="payment-result" aria-labelledby="pending-heading">
      <h1 id="pending-heading" className="payment-result__title">
        {reallyPaid
          ? "پرداخت تأیید شد"
          : awaitingConfirmation
            ? "در انتظار تأیید نهایی پرداخت"
            : "در انتظار پرداخت"}
      </h1>
      <p className="payment-result__subtitle">
        {reallyPaid
          ? "پرداخت شما تأیید شده است."
          : awaitingConfirmation
            ? "نتیجه نهایی تراکنش هنوز مشخص نیست. اگر وجه از حساب شما کسر شده است، دوباره پرداخت نکنید."
            : "تا تأیید نهایی درگاه، دسترسی دوره فعال نمی‌شود."}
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

      {reallyPaid ? (
        <p className="payment-result__links">
          <Link href={`/payments/success?orderId=${encodeURIComponent(order.id)}`}>
            مشاهده نتیجه پرداخت
          </Link>
        </p>
      ) : (
        <Notice
          tone="information"
          title={awaitingConfirmation
            ? "پرداخت نیازمند بررسی است"
            : "در انتظار درگاه پرداخت"}
        >
          {awaitingConfirmation
            ? "وضعیت سفارش را در حساب کاربری بررسی کنید. در صورت مشخص نشدن نتیجه، با پشتیبانی تماس بگیرید."
            : "این صفحه به معنای تأیید موفقیت پرداخت نیست."}
        </Notice>
      )}

      {canRedirectToGateway && next
        ? <PendingRedirect nextUrl={next} />
        : null}

      {order && !next && ["PENDING", "AWAITING_GATEWAY"].includes(order.status)
        ? <PaymentRecheck orderId={order.id} />
        : null}

      <p className="payment-result__links">
        <Link href="/dashboard/orders">مشاهده وضعیت سفارش در حساب من</Link>
      </p>
    </section>
  );
}
