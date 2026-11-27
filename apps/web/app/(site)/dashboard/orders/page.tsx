import { redirect } from "next/navigation";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import { DisinabPlate } from "../../../../components/disinab";
import { fetchMyOrders, orderStatusLabel, providerLabel } from "../../../../lib/commerce";
import { fetchCurrentUser } from "../../../../lib/session";

export default async function OrdersPage() {
  if (!(await fetchCurrentUser())) redirect("/login?next=%2Fdashboard%2Forders");
  const orders = await fetchMyOrders();
  return <section className="disinab-folio" aria-labelledby="orders-heading">
    <h1 id="orders-heading">سفارش‌های من</h1>
    {orders === null ? <Notice tone="error" title="سفارش‌ها بارگذاری نشدند">
      دریافت اطلاعات ممکن نشد. <Link href="/dashboard/orders">تلاش مجدد</Link>
    </Notice> : orders.length === 0 ? <Notice tone="information" title="هنوز سفارشی ثبت نشده است">
      <Link href="/courses">مشاهده دوره‌ها</Link>
    </Notice> : orders.map(order => {
      const pending = ["PENDING", "AWAITING_GATEWAY"].includes(order.status);
      const href = `/payments/${order.status === "PAID" ? "success" : pending ? "pending" : "failure"}?orderId=${encodeURIComponent(order.id)}`;
      return <DisinabPlate key={order.id} as="article">
        <h2><Link href={order.course.href}>{order.course.title}</Link></h2>
        <dl className="payment-result__meta">
          <div><dt>وضعیت</dt><dd>{orderStatusLabel(order.status)}</dd></div>
          <div><dt>مبلغ سفارش</dt><dd>{order.amountToman.toLocaleString("fa-IR")} تومان</dd></div>
          {order.discountToman > 0 ? <div><dt>تخفیف</dt><dd>{order.discountToman.toLocaleString("fa-IR")} تومان</dd></div> : null}
          <div><dt>تاریخ ثبت</dt><dd>{new Date(order.createdAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" })}</dd></div>
          <div><dt>درگاه</dt><dd>{providerLabel(order.paymentProvider)}</dd></div>
          <div><dt>شناسه سفارش</dt><dd><code dir="ltr" style={{overflowWrap:"anywhere"}}>{order.id}</code></dd></div>
          {order.latestTransaction?.gatewayRefId ? <div><dt>کد پیگیری پرداخت</dt><dd><code dir="ltr">{order.latestTransaction.gatewayRefId}</code></dd></div> : null}
        </dl>
        {pending ? <p>نتیجه پرداخت هنوز مشخص نیست. پیش از پرداخت دوباره، وضعیت این سفارش را بررسی کنید.</p> : null}
        {order.status === "PAID" ? <p>پرداخت ثبت شده است. وضعیت فعال‌سازی دسترسی را در جزئیات سفارش بررسی کنید.</p> : null}
        {order.status === "REFUNDED" ? <p>سفارش بازپرداخت شده است. این سفارش دسترسی فعال ایجاد نمی‌کند.</p> : null}
        <Link href={href}>جزئیات و وضعیت سفارش</Link>
      </DisinabPlate>;
    })}
    <p><Link href="/dashboard">بازگشت به حساب من</Link></p>
  </section>;
}
