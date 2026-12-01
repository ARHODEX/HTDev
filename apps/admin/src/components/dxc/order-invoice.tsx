import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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

function licenseLine(locale: string, license: AdminOrderDetail["licenses"][number] | undefined) {
  if (!license) return null;
  const parts = [license.status];
  if (license.licenseKey) parts.push(copy(locale, "mc2c895906cab"));
  if (license.provisionedAt) {
    parts.push(copy(locale, "m2c9ace1f23e4", { v0: formatDateFa(locale, license.provisionedAt) }));
  }
  return parts.join(" · ");
}

export async function OrderInvoice({ order }: { order: AdminOrderDetail }) {
  const locale = await getLocale();

  const license = order.licenses[0];
  const canRetryLicense = order.canRetryLicense;
  const listPrice = order.listPriceToman ?? order.amountToman;
  const discount = order.discountToman ?? 0;
  const hasDiscount = discount > 0;

  return (
    <div className="dxc-order-invoice space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-theme-xs font-medium tracking-wide text-brand-500 uppercase">
            {copy(locale, "ma0d6e1ca1919")}</p>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
            {order.course.title}
          </h1>
          <p className="max-w-2xl text-sm text-gray-500 dark:text-gray-400">
            {copy(locale, "m50ebae40f164")}</p>
        </div>
        <DxcLink
          href="/orders"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
        >
          <span aria-hidden>→</span>
          {copy(locale, "m972515c439c7")}</DxcLink>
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
                  {copy(locale, "ma0d6e1ca1919")}</p>
                <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                  {copy(locale, "m87413456af4f")}</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 lg:items-end">
              <DxcStatusBadge
                status={order.status}
                label={orderStatusLabel(locale, order.status)}
              />
              <dl className="grid gap-3 text-start sm:grid-cols-3 lg:text-end">
                <InvoiceMetaItem label={copy(locale, "m242f2f1a7ac6")}>
                  <code dir="ltr" className="text-xs font-semibold tracking-tight">
                    {order.id}
                  </code>
                </InvoiceMetaItem>
                <InvoiceMetaItem label={copy(locale, "m4b90b68836df")}>
                  {formatDateFa(locale, order.createdAt)}
                </InvoiceMetaItem>
                <InvoiceMetaItem label={copy(locale, "ma8b128af1edf")}>
                  {order.paidAt ? formatDateFa(locale, order.paidAt) : "—"}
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
              {copy(locale, "mc9b6549dac73")}</h2>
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
              {copy(locale, "m187e38e980aa")}</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <InvoiceMetaItem label={copy(locale, "md15becdd50ce")}>
                {providerLabel(locale, order.paymentProvider)}
              </InvoiceMetaItem>
              <InvoiceMetaItem label={copy(locale, "m8c18d795dec4")}>
                {orderStatusLabel(locale, order.status)}
              </InvoiceMetaItem>
              <InvoiceMetaItem label={copy(locale, "m7106df07edb4")}>
                {order.couponCode ?? "—"}
              </InvoiceMetaItem>
              <InvoiceMetaItem label={copy(locale, "m78f3e98a902c")}>
                {license ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <DxcStatusBadge status={license.status} label={license.status} />
                    <span className="text-xs font-normal text-gray-500 dark:text-gray-400">
                      {license.licenseKey ? copy(locale, "mcd0ea452a85a") : copy(locale, "md6bbf395b290")}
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
            {copy(locale, "m325f37bcaf25")}</h2>
          <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800">
            <table className="w-full min-w-[32rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80 text-theme-xs text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
                  <th className="px-4 py-3 text-start font-medium">{copy(locale, "mb11813aceceb")}</th>
                  <th className="px-4 py-3 text-start font-medium">{copy(locale, "md2e35a1f2c99")}</th>
                  <th className="px-4 py-3 text-end font-medium">{copy(locale, "mf5668e5b2c4a")}</th>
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
                      {copy(locale, "m30f916c93001")}{order.course.slug}
                    </p>
                  </td>
                  <td className="px-4 py-4 align-top text-gray-600 dark:text-gray-300">
                    {order.course.offerKind}
                  </td>
                  <td className="px-4 py-4 align-top text-end font-semibold text-gray-800 dark:text-white/90">
                    {formatTomanFa(locale, listPrice)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex justify-end">
            <dl className="w-full max-w-xs space-y-2.5">
              <div className="flex items-center justify-between gap-6 text-sm">
                <dt className="text-gray-500 dark:text-gray-400">{copy(locale, "m6f440b6f6ffb")}</dt>
                <dd className="font-medium text-gray-800 dark:text-white/90">
                  {order.listPriceLabel ?? formatTomanFa(locale, listPrice)}
                </dd>
              </div>
              {hasDiscount ? (
                <div className="flex items-center justify-between gap-6 text-sm">
                  <dt className="text-gray-500 dark:text-gray-400">{copy(locale, "m27a37044dcd7")}</dt>
                  <dd className="font-medium text-green-600 dark:text-green-500">
                    −{order.discountLabel ?? formatTomanFa(locale, discount)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-6 border-t border-dashed border-gray-200 pt-3 dark:border-gray-700">
                <dt className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {copy(locale, "md5c05e29fd6b")}</dt>
                <dd className="text-lg font-bold text-gray-900 dark:text-white">
                  {order.amountLabel ?? formatTomanFa(locale, order.amountToman)}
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
              {copy(locale, "mdb612ac55021")}</h2>
            <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3 text-sm dark:border-gray-800 dark:bg-white/[0.03]">
              <p className="font-medium text-gray-800 dark:text-white/90">
                {licenseLine(locale, license)}
              </p>
              {license.licenseKey ? (
                <p className="mt-2 font-mono text-xs text-gray-600 dark:text-gray-300" dir="ltr">
                  {license.licenseKey}
                </p>
              ) : (
                <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                  {copy(locale, "m409a66bd4707")}</p>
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
              {copy(locale, "mdc83e72d8c64")}</h2>
            <ul className="space-y-2">
              {order.payments.map((tx) => (
                <li
                  key={tx.id}
                  className="rounded-xl border border-gray-100 px-4 py-3 text-sm dark:border-gray-800"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-gray-800 dark:text-white/90">
                      {providerLabel(locale, tx.provider)}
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
                    {formatDateFa(locale, tx.verifiedAt ?? tx.createdAt)}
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
                {copy(locale, "m4331c2ab25a5")}</h2>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                {copy(locale, "mc68e7259ed8e")}</p>
            </div>
            <DxcStatusBadge
              status={order.status}
              label={copy(locale, "me640a403efef", { v0: orderStatusLabel(locale, order.status) })}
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
