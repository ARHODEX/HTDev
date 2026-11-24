import { requireAdminPage } from "../../../components/admin/require-owner";
import { Notice } from "@zharfa/ui";
import { PaymentGatewayAdminForm } from "../../../components/admin/payment-gateway-form";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { providerLabel } from "../../../lib/commerce-shared";
import { fetchAdminGateways } from "../../../lib/admin";
import { integrationStatusLabel } from "../../../lib/status-labels";

type GatewayRow = {
  id: string;
  provider: string;
  technicalEnabled: boolean;
  checkoutVisible: boolean;
  isDefault: boolean;
  sandboxMode: boolean;
  credentialsStatus: string;
  usableAtCheckout?: boolean;
  integrationStatus?: string;
};

const columns: DataTableColumn<GatewayRow>[] = [
  {
    id: "provider",
    header: "درگاه",
    cell: (g) => (
      <span className="dxc-table__primary">{providerLabel(g.provider)}</span>
    ),
  },
  {
    id: "tech",
    header: "فنی",
    cell: (g) => (g.technicalEnabled ? "روشن" : "خاموش"),
  },
  {
    id: "checkout",
    header: "چک‌اوت",
    cell: (g) => (g.checkoutVisible ? "نمایش" : "مخفی"),
  },
  {
    id: "default",
    header: "پیش‌فرض",
    cell: (g) => (g.isDefault ? "بله" : "—"),
  },
  {
    id: "sandbox",
    header: "سندباکس",
    cell: (g) => (g.sandboxMode ? "بله" : "خیر"),
  },
  {
    id: "creds",
    header: "اعتبارنامه (env)",
    cell: (g) => (
      <span className="dxc-inline-status">
        <AdminStatusIndicator
          status={g.credentialsStatus === "PRESENT" ? "ok" : "attention"}
        />
        {g.credentialsStatus === "PRESENT" ? "حاضر" : "غایب"}
      </span>
    ),
  },
  {
    id: "health",
    header: "قابلیت خرید",
    cell: (g) =>
      g.usableAtCheckout
        ? "قابل خرید"
        : g.integrationStatus
          ? integrationStatusLabel(g.integrationStatus)
          : "غیرقابل استفاده",
  },
];

export default async function AdminPaymentsPage() {
  await requireAdminPage("/admin/payments");
  const data = await fetchAdminGateways();

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-pay-heading">
      <AdminPageHeader
        eyebrow="فروش و امور مالی"
        title="درگاه‌های پرداخت"
        description="وضعیت عملیاتی واقعی از تنظیمات + env. سکرت‌ها هرگز در پاسخ API برنمی‌گردند. تراکنش واقعی برای تست UI انجام نمی‌شود."
      />

      {!data ? (
        <AdminErrorState
          title="دریافت تنظیمات درگاه ممکن نشد"
          description="API gateways پاسخ نداد."
        />
      ) : (
        <>
          <Notice tone="information" title="سلامت درگاه">
            «قابل خرید» فقط وقتی نشان داده می‌شود که فنی روشن، چک‌اوت فعال، و
            اعتبارنامهٔ env حاضر باشد — نه صرفاً به‌خاطر ذخیرهٔ فرم.
          </Notice>
          <AdminSurface>
            <AdminDataTable
              columns={columns}
              rows={data.map((g) => ({ ...g, id: g.provider }))}
            />
          </AdminSurface>
          <div style={{ marginTop: "var(--zharfa-space-24)" }}>
            <AdminSurface>
              <h2>ویرایش امن تنظیمات</h2>
              <PaymentGatewayAdminForm gateways={data} />
            </AdminSurface>
          </div>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
