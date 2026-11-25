import type { ReactNode } from "react";
import Link from "next/link";
import type { AdminOrderDetail } from "@/lib/admin";
import { formatDateFa, formatTomanFa } from "@/lib/admin";
import { orderStatusLabel, providerLabel } from "@/lib/commerce-shared";
import { DxCodeWordmark } from "@/components/dxc/dxcode-brand";
import { DxcLink, DxcStatusBadge } from "@/components/dxc/page-kit";
import { OrderActionsForm } from "@/components/dxc/order-actions-form";
import { cn } from "@/utils";

function InvoiceMetaItem({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-theme-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-gray-800 dark:text-white/90">
        {children}
      </dd>
    </div>
  );
}

function licenseLine(license: AdminOrderDetail["licenses"][number] | undefined) {
  if (!license) return null;
  const parts = [license.status];
  if (license.licenseKey) parts.push("کلید دارد");
  if (license.provisionedAt) {
    parts.push(`صادر ${formatDateFa(license.provisionedAt)}`);
  }
  return parts.join(" · ");
}

export function OrderInvoice({ order }: { order: AdminOrderDetail }) {
  const license = order.licenses[0];
  const canRetryLicense =
    order.status === "PAID" &&
    (order.licenses.length === 0 ||
      order.licenses.some((l) =>
        ["FAILED", "PENDING", "QUEUED", "IN_PROGRESS"].includes(l.status),
      ) ||
      order.licenses.some(
        (l) => l.status === "SUCCEEDED" && !l.licenseKey,
      ));

  const listPrice = order.listPriceToman ?? order.amountToman;
  const discount = order.discountToman ?? 0;
  const hasDiscount = discount > 0;

  return (
    <div className="dxc-order-invoice space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-theme-xs font-medium tracking-wide text-brand-500 uppercase">
            فاکتور سفارش
          </p>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
            {order.course.title}
          </h1>
          <p className="max-w-2xl text-sm text-gray-500 dark:text-gray-400">
            سند مالی سفارش با وضعیت زنده، جزئیات مشتری، ردیف دوره و اقدامات مجاز
            اداری.
          </p>
        </div>
        <DxcLink
          href="/orders"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
        >
          <span aria-hidden>→</span>
          بازگشت
        </DxcLink>
      </div>

      <article
        className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-sm dark:border-gray-800 dark:bg-white/[0.02]"
        aria-labelledby="order-invoice-heading"
      >
        <header className="relative border-b border-gray-100 bg-gradient-to-l from-brand-50/80 via-white to-white px-5 py-5 sm:px-7 dark:border-gray-800 dark:from-brand-500/10 dark:via-transparent dark:to-transparent">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand-400/60 to-transparent"
            aria-hidden
          />
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <DxCodeWordmark />
              <div>
                <p
                  id="order-invoice-heading"
                  className="text-lg font-semibold text-gray-800 dark:text-white/90"
                >
                  فاکتور سفارش
                </p>
                <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                  DXCode Commerce · سند داخلی ادمین
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 lg:items-end">
              <DxcStatusBadge
                status={order.status}
                label={orderStatusLabel(order.status)}
              />
              <dl className="grid gap-3 text-start sm:grid-cols-3 lg:text-end">
                <InvoiceMetaItem label="شناسه فاکتور">
                  <code dir="ltr" className="text-xs font-semibold tracking-tight">
                    {order.id}
                  </code>
                </InvoiceMetaItem>
                <InvoiceMetaItem label="تاریخ ایجاد">
                  {formatDateFa(order.createdAt)}
                </InvoiceMetaItem>
                <InvoiceMetaItem label="تاریخ پرداخت">
                  {order.paidAt ? formatDateFa(order.paidAt) : "—"}
                </InvoiceMetaItem>
              </dl>
            </div>
          </div>
        </header>

        <div className="grid gap-6 border-b border-gray-100 px-5 py-5 sm:px-7 lg:grid-cols-2 dark:border-gray-800">
          <section aria-labelledby="invoice-customer-heading">
            <h2
              id="invoice-customer-heading"
              className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              صورتحساب به
            </h2>
            <div className="mt-3 space-y-1.5">
              <p className="text-base font-semibold text-gray-800 dark:text-white/90">
                {order.user.displayName}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300" dir="ltr">
                {order.user.email}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                @{order.user.username}
                {order.user.phone ? ` · ${order.user.phone}` : ""}
              </p>
            </div>
          </section>

          <section aria-labelledby="invoice-payment-heading">
            <h2
              id="invoice-payment-heading"
              className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              پرداخت و درگاه
            </h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <InvoiceMetaItem label="درگاه">
                {providerLabel(order.paymentProvider)}
              </InvoiceMetaItem>
              <InvoiceMetaItem label="وضعیت سفارش">
                {orderStatusLabel(order.status)}
              </InvoiceMetaItem>
              <InvoiceMetaItem label="کد تخفیف">
                {order.couponCode ?? "—"}
              </InvoiceMetaItem>
              <InvoiceMetaItem label="لایسنس">
                {license ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <DxcStatusBadge status={license.status} label={license.status} />
                    <span className="text-xs font-normal text-gray-500 dark:text-gray-400">
                      {license.licenseKey ? "کلید صادر شده" : "بدون کلید"}
                    </span>
                  </span>
                ) : (
                  "—"
                )}
              </InvoiceMetaItem>
            </dl>
          </section>
        </div>

        <section
          className="border-b border-gray-100 px-5 py-5 sm:px-7 dark:border-gray-800"
          aria-labelledby="invoice-lines-heading"
        >
          <h2
            id="invoice-lines-heading"
            className="mb-4 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
          >
            اقلام فاکتور
          </h2>
          <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800">
            <table className="w-full min-w-[32rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80 text-theme-xs text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
                  <th className="px-4 py-3 text-start font-medium">شرح</th>
                  <th className="px-4 py-3 text-start font-medium">نوع</th>
                  <th className="px-4 py-3 text-end font-medium">مبلغ</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-gray-100 last:border-b-0 dark:border-gray-800">
                  <td className="px-4 py-4 align-top">
                    <Link
                      href={`/courses/${order.course.id}`}
                      className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                    >
                      {order.course.title}
                    </Link>
                    <p className="mt-1 text-theme-xs text-gray-400 dark:text-gray-500">
                      دوره آموزشی · {order.course.slug}
                    </p>
                  </td>
                  <td className="px-4 py-4 align-top text-gray-600 dark:text-gray-300">
                    {order.course.offerKind}
                  </td>
                  <td className="px-4 py-4 align-top text-end font-semibold text-gray-800 dark:text-white/90">
                    {formatTomanFa(listPrice)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex justify-end">
            <dl className="w-full max-w-xs space-y-2.5">
              <div className="flex items-center justify-between gap-6 text-sm">
                <dt className="text-gray-500 dark:text-gray-400">قیمت لیست</dt>
                <dd className="font-medium text-gray-800 dark:text-white/90">
                  {order.listPriceLabel ?? formatTomanFa(listPrice)}
                </dd>
              </div>
              {hasDiscount ? (
                <div className="flex items-center justify-between gap-6 text-sm">
                  <dt className="text-gray-500 dark:text-gray-400">تخفیف</dt>
                  <dd className="font-medium text-green-600 dark:text-green-500">
                    −{order.discountLabel ?? formatTomanFa(discount)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-6 border-t border-dashed border-gray-200 pt-3 dark:border-gray-700">
                <dt className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  مبلغ قابل پرداخت
                </dt>
                <dd className="text-lg font-bold text-gray-900 dark:text-white">
                  {order.amountLabel ?? formatTomanFa(order.amountToman)}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {license ? (
          <section
            className="border-b border-gray-100 px-5 py-5 sm:px-7 dark:border-gray-800"
            aria-labelledby="invoice-license-heading"
          >
            <h2
              id="invoice-license-heading"
              className="mb-3 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              لایسنس اسپات‌پلیر
            </h2>
            <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3 text-sm dark:border-gray-800 dark:bg-white/[0.03]">
              <p className="font-medium text-gray-800 dark:text-white/90">
                {licenseLine(license)}
              </p>
              {license.licenseKey ? (
                <p className="mt-2 font-mono text-xs text-gray-600 dark:text-gray-300" dir="ltr">
                  {license.licenseKey}
                </p>
              ) : (
                <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                  هنوز کلید لایسنس ثبت نشده است.
                </p>
              )}
              {license.lastError ? (
                <p className="mt-2 text-theme-xs text-error-600 dark:text-error-400">
                  {license.lastError}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {order.payments.length > 0 ? (
          <section
            className="border-b border-gray-100 px-5 py-5 sm:px-7 dark:border-gray-800"
            aria-labelledby="invoice-tx-heading"
          >
            <h2
              id="invoice-tx-heading"
              className="mb-3 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              تراکنش‌های درگاه
            </h2>
            <ul className="space-y-2">
              {order.payments.map((tx) => (
                <li
                  key={tx.id}
                  className="rounded-xl border border-gray-100 px-4 py-3 text-sm dark:border-gray-800"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-gray-800 dark:text-white/90">
                      {providerLabel(tx.provider)}
                    </span>
                    <DxcStatusBadge status={tx.status} label={tx.status} />
                    <span className="text-gray-600 dark:text-gray-300">
                      {tx.amountLabel}
                    </span>
                  </div>
                  <p
                    className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400"
                    dir="ltr"
                  >
                    {tx.id}
                    {tx.gatewayRefId ? ` · ref ${tx.gatewayRefId}` : ""}
                    {tx.gatewayAuthority ? ` · auth ${tx.gatewayAuthority}` : ""}
                  </p>
                  {tx.failureReason ? (
                    <p className="mt-1 text-theme-xs text-error-600 dark:text-error-400">
                      {tx.failureReason}
                    </p>
                  ) : null}
                  <p className="mt-1 text-theme-xs text-gray-400 dark:text-gray-500">
                    {formatDateFa(tx.verifiedAt ?? tx.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section
          className="px-5 py-5 sm:px-7"
          aria-labelledby="invoice-actions-heading"
        >
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="invoice-actions-heading"
                className="text-base font-semibold text-gray-800 dark:text-white/90"
              >
                اقدامات مجاز
              </h2>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                تغییر وضعیت فقط برای انتقال‌های مجاز RBAC؛ تأیید حساس با دیالوگ.
              </p>
            </div>
            <DxcStatusBadge
              status={order.status}
              label={`فعلی: ${orderStatusLabel(order.status)}`}
            />
          </div>
          <OrderActionsForm
            orderId={order.id}
            status={order.status}
            allowedNextStatuses={order.allowedNextStatuses}
            canRetryLicense={canRetryLicense}
          />
        </section>
      </article>
    </div>
  );
}
