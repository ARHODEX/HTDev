import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Notice } from "@zharfa/ui";
import { OrderActionsForm } from "../../../../components/admin/order-actions-form";
import { SpotPlayerReconcileForm } from "../../../../components/admin/spotplayer-reconcile-form";
import {
  AdminBreadcrumb,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import { fetchAdminOrder, formatDateFa } from "../../../../lib/admin";
import { orderStatusLabel, providerLabel } from "../../../../lib/commerce-shared";
import { licenseStatusLabel } from "../../../../lib/spotplayer-shared";

function orderBadgeTone(
  status: string,
): "success" | "pending" | "failure" | "information" {
  switch (status) {
    case "PAID":
      return "success";
    case "FAILED":
    case "CANCELED":
      return "failure";
    case "PENDING":
    case "AWAITING_GATEWAY":
    case "REFUNDED":
      return "pending";
    default:
      return "information";
  }
}

function licenseBadgeTone(
  status: string,
): "success" | "pending" | "failure" | "information" {
  switch (status) {
    case "SUCCEEDED":
      return "success";
    case "FAILED":
      return "failure";
    case "QUEUED":
    case "IN_PROGRESS":
    case "PENDING":
      return "pending";
    default:
      return "information";
  }
}

type Params = Promise<{ id: string }>;

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/admin/orders/[id]");
  const { id } = await params;
  const order = await fetchAdminOrder(id);
  if (!order) notFound();

  const primaryLicense = order.licenses[0] ?? null;
  const canRetryLicense =
    order.status === "PAID" &&
    (!primaryLicense ||
      primaryLicense.status === "FAILED" ||
      primaryLicense.status === "PENDING" ||
      primaryLicense.status === "QUEUED" ||
      primaryLicense.status === "IN_PROGRESS" ||
      (primaryLicense.status === "SUCCEEDED" && !primaryLicense.licenseKey));

  return (
    <AdminPageContainer>
      <section
        className="admin-page dxc-order-workspace"
        aria-labelledby="admin-order-heading"
      >
      <div className="dxc-workspace-hero">
      <AdminBreadcrumb
        items={[
          { label: "سفارش‌ها", href: "/admin/orders" },
          { label: "میزکار سفارش" },
        ]}
      />
      <AdminPageHeader
        eyebrow="بازرگانی · Workspace"
        title="میزکار سفارش"
        description="خلاصه مالی، دسترسی داخلی، لایسنس اسپات‌پلیر، و تاریخچهٔ ممیزی — بدون ادعای بازپرداخت درگاه مگر با شواهد."
      />
      </div>

      <div className="admin-split">
        <AdminSurface>
          <h2 id="admin-order-heading">خلاصه سفارش</h2>
          <dl className="admin-dl">
            <div>
              <dt>شناسه</dt>
              <dd>
                <code dir="ltr">{order.id}</code>
              </dd>
            </div>
            <div>
              <dt>۱) وضعیت سفارش</dt>
              <dd>
                <Badge status={orderBadgeTone(order.status)}>
                  {orderStatusLabel(order.status)}
                </Badge>
              </dd>
            </div>
            <div>
              <dt>۲) تصمیم اداری بازپرداخت</dt>
              <dd>
                {order.adminRefundDecidedAt
                  ? formatDateFa(order.adminRefundDecidedAt)
                  : order.status === "REFUNDED"
                    ? "علامت‌خورده (زمان ثبت نشده)"
                    : "—"}
              </dd>
            </div>
            <div>
              <dt>۳) تأیید مالی درگاه (پول برگشتی)</dt>
              <dd>
                <Badge
                  status={
                    order.financialRefundConfirmed ? "success" : "pending"
                  }
                >
                  {order.financialRefundConfirmed
                    ? "تأییدشده"
                    : "بدون اثبات درگاه"}
                </Badge>
                {order.financialRefundNote ? (
                  <p className="dxc-table__muted">{order.financialRefundNote}</p>
                ) : null}
              </dd>
            </div>
            <div>
              <dt>مبلغ قابل پرداخت</dt>
              <dd>{order.amountLabel}</dd>
            </div>
            <div>
              <dt>قیمت لیست / تخفیف</dt>
              <dd>
                {order.listPriceLabel ?? "—"}
                {order.discountLabel
                  ? ` · تخفیف ${order.discountLabel}`
                  : ""}
              </dd>
            </div>
            <div>
              <dt>درگاه</dt>
              <dd>{providerLabel(order.paymentProvider)}</dd>
            </div>
            <div>
              <dt>کد تخفیف</dt>
              <dd>{order.couponCode ?? "—"}</dd>
            </div>
            <div>
              <dt>زمان پرداخت</dt>
              <dd>
                {order.paidAt ? formatDateFa(order.paidAt) : "هنوز پرداخت نشده"}
              </dd>
            </div>
          </dl>
        </AdminSurface>

        <AdminSurface>
          <h2>خریدار و دوره</h2>
          <dl className="admin-dl">
            <div>
              <dt>نام</dt>
              <dd>{order.user.displayName}</dd>
            </div>
            <div>
              <dt>ایمیل</dt>
              <dd>{order.user.email}</dd>
            </div>
            <div>
              <dt>نام کاربری</dt>
              <dd>{order.user.username}</dd>
            </div>
            <div>
              <dt>تلفن</dt>
              <dd>{order.user.phone ?? "—"}</dd>
            </div>
            <div>
              <dt>دوره</dt>
              <dd>
                <Link href={`/admin/courses/${order.course.id}`}>
                  {order.course.title}
                </Link>
                <div className="dxc-table__muted">{order.course.offerKind}</div>
              </dd>
            </div>
          </dl>
        </AdminSurface>
      </div>

      {order.access ? (
        <div style={{ marginTop: "var(--zharfa-space-24)" }}>
        <AdminSurface>
          <h2>۴) دسترسی داخلی دوره</h2>
          <dl className="admin-dl">
            <div>
              <dt>وضعیت مؤثر</dt>
              <dd>
                <Badge status={order.access.entitled ? "success" : "failure"}>
                  {order.access.entitled ? "مجاز" : "مسدود"}
                </Badge>
                <span className="dxc-table__muted">
                  {" "}
                  · {order.access.reason}
                </span>
              </dd>
            </div>
            <div>
              <dt>سفارش‌های PAID باقی‌مانده</dt>
              <dd>
                {order.access.remainingPaidOrderIds.length
                  ? order.access.remainingPaidOrderIds.join(", ")
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>ثبت‌نام / Enrollment</dt>
              <dd>
                {order.access.enrollment
                  ? `${order.access.enrollment.accessSource} · gen ${order.access.enrollment.accessGeneration}${
                      order.access.enrollment.revokedAt
                        ? ` · لغو ${formatDateFa(order.access.enrollment.revokedAt)}`
                        : ""
                    }`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>۵) وضعیت محلی اسپات‌پلیر</dt>
              <dd>
                {order.access.spotPlayer
                  ? `${order.access.spotPlayer.status} · gen ${order.access.spotPlayer.accessGeneration} · ${order.access.spotPlayer.providerReconcileStatus}${
                      order.access.spotPlayer.localRevokedAt
                        ? ` · لغو محلی ${formatDateFa(order.access.spotPlayer.localRevokedAt)}`
                        : ""
                    }`
                  : "—"}
              </dd>
            </div>
          </dl>
          {(order.refundAccessEvents?.length ?? 0) > 0 ? (
            <>
              <h3 style={{ marginTop: 16 }}>رویدادهای لغو دسترسی</h3>
              <ul className="admin-list">
                {order.refundAccessEvents!.map((ev) => (
                  <li key={ev.id}>
                    <code>{ev.action}</code> · {ev.summary}
                    {" · "}
                    {formatDateFa(ev.createdAt)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </AdminSurface>
        </div>
      ) : null}

      <div style={{ marginTop: "var(--zharfa-space-24)" }}>
      <AdminSurface>
        <h2>اقدامات مجاز</h2>
        <OrderActionsForm
          orderId={order.id}
          status={order.status}
          allowedNextStatuses={order.allowedNextStatuses}
          canRetryLicense={canRetryLicense}
        />
      </AdminSurface>
      </div>

      <div style={{ marginTop: "var(--zharfa-space-24)" }}>
      <AdminSurface>
        <h2>صدور / تطبیق لایسنس اسپات‌پلیر</h2>
        {order.licenses.length === 0 ? (
          <Notice tone="information" title="بدون رکورد صدور">
            هنوز لایسنسی برای این سفارش ثبت نشده. اگر پرداخت تأیید شده، از دکمه
            «تأیید / صدور مجدد لایسنس» استفاده کنید.
          </Notice>
        ) : (
          <ul className="admin-list">
            {order.licenses.map((lic) => (
              <li key={lic.id}>
                <Badge status={licenseBadgeTone(lic.status)}>
                  {lic.status === "SUCCEEDED"
                    ? "تاییدشده"
                    : licenseStatusLabel(
                        lic.status as
                          | "PENDING"
                          | "QUEUED"
                          | "IN_PROGRESS"
                          | "SUCCEEDED"
                          | "FAILED",
                      )}
                </Badge>{" "}
                · تلاش {lic.attemptCount.toLocaleString("fa-IR")}
                {lic.providerReconcileStatus
                  ? ` · تطبیق ارائه‌دهنده: ${lic.providerReconcileStatus}`
                  : ""}
                {lic.localRevokedAt
                  ? ` · لغو محلی ${formatDateFa(lic.localRevokedAt)}`
                  : ""}
                {lic.lastError ? ` · ${lic.lastError}` : ""}
                {lic.licenseKey ? (
                  <>
                    {" "}
                    · کلید: <code>{lic.licenseKey}</code>
                  </>
                ) : null}
                {lic.provisionedAt
                  ? ` · صادرشده ${formatDateFa(lic.provisionedAt)}`
                  : ""}
                {lic.providerReconcileNote ? (
                  <p className="dxc-table__muted">{lic.providerReconcileNote}</p>
                ) : null}
                {lic.providerReconcileStatus === "PROVIDER_REVOKE_REQUIRED" ||
                lic.providerReconcileStatus === "PROVIDER_REVOKE_FAILED" ||
                lic.providerReconcileStatus === "PROVIDER_REVOKE_PENDING" ? (
                  <div style={{ marginTop: 12 }}>
                    <SpotPlayerReconcileForm licenseId={lic.id} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>
      </div>

      <div style={{ marginTop: "var(--zharfa-space-24)" }}>
      <AdminSurface>
        <h2>زمان‌بندی پرداخت / رویدادهای درگاه</h2>
        {order.payments.length === 0 ? (
          <Notice tone="information" title="بدون تراکنش">
            هنوز PaymentTransaction برای این سفارش ثبت نشده.
          </Notice>
        ) : (
          <ul className="admin-list">
            {order.payments.map((tx) => (
              <li key={tx.id}>
                <Link href={`/admin/transactions?q=${encodeURIComponent(tx.id)}`}>
                  {providerLabel(tx.provider)}
                </Link>{" "}
                · {tx.status} · {tx.amountLabel}
                {tx.gatewayAuthority ? ` · auth ${tx.gatewayAuthority}` : ""}
                {tx.gatewayRefId ? ` · ref ${tx.gatewayRefId}` : ""}
                {tx.failureReason ? ` · ${tx.failureReason}` : ""}
                {" · "}
                {formatDateFa(tx.verifiedAt ?? tx.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>
      </div>

      {(order.activity?.length ?? 0) > 0 ? (
        <div style={{ marginTop: "var(--zharfa-space-24)" }}>
        <AdminSurface>
          <h2>تاریخچهٔ ممیزی</h2>
          <ul className="admin-list">
            {order.activity!.map((row) => (
              <li key={row.id}>
                <code>{row.action}</code> · {row.summary}
                {row.actor ? ` · ${row.actor.displayName}` : ""}
                {" · "}
                {formatDateFa(row.createdAt)}
              </li>
            ))}
          </ul>
        </AdminSurface>
        </div>
      ) : null}
    </section>
    </AdminPageContainer>
  );
}
