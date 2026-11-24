import { InstructorWithdrawalActions } from "../../../components/admin/instructor-withdrawal-actions";
import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminWithdrawals,
  formatDateFa,
  formatTomanFa,
} from "../../../lib/admin";
import { Notice } from "@zharfa/ui";

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/settlements?${suffix}` : "/admin/settlements";
}

function wTone(status: string): "ok" | "attention" | "unknown" | "critical" {
  if (status === "PAID") return "ok";
  if (status === "REJECTED" || status === "FAILED" || status === "CANCELED")
    return "critical";
  if (status === "PENDING" || status === "APPROVED" || status === "PROCESSING")
    return "attention";
  return "unknown";
}

type WithdrawalRow = {
  id: string;
  status: string;
  amountToman: number;
  createdAt: string;
  reviewedAt: string | null;
  settledAt: string | null;
  ownerNote: string | null;
  transferReference: string | null;
  instructor: {
    id: string;
    publicName: string;
    user: {
      id: string;
      displayName: string;
      email: string;
      phone: string | null;
    };
  };
};

const columns: DataTableColumn<WithdrawalRow>[] = [
  {
    id: "instructor",
    header: "مدرس",
    cell: (w) => (
      <div>
        <Link
          href={`/admin/instructors/${w.instructor.id}`}
          className="dxc-table__primary"
        >
          {w.instructor.publicName}
        </Link>
        <div className="dxc-table__muted">{w.instructor.user.email}</div>
      </div>
    ),
  },
  {
    id: "amount",
    header: "مبلغ",
    cell: (w) => formatTomanFa(w.amountToman),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (w) => (
      <span className="dxc-inline-status">
        <AdminStatusIndicator status={wTone(w.status)} />
        {w.status}
      </span>
    ),
  },
  {
    id: "created",
    header: "درخواست",
    cell: (w) => formatDateFa(w.createdAt),
  },
  {
    id: "settled",
    header: "تسویه دستی",
    cell: (w) =>
      w.settledAt ? (
        <div>
          <div>{formatDateFa(w.settledAt)}</div>
          <div className="dxc-table__muted">
            {w.transferReference ?? "بدون شماره پیگیری بانکی"}
          </div>
        </div>
      ) : (
        <span className="dxc-table__muted">در انتظار اقدام OWNER</span>
      ),
  },
  {
    id: "actions",
    header: "عملیات",
    cell: (w) => (
<InstructorWithdrawalActions withdrawalId={w.id} status={w.status} />
    ),
  },
];

export default async function AdminSettlementsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; pageSize?: string }>;
}) {
  await requireAdminPage("/admin/settlements");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const data = await fetchAdminWithdrawals({
    status: sp.status,
    page,
    pageSize,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-settlements-heading">
      <AdminPageHeader
        eyebrow="فروش و امور مالی"
        title="تسویه مدرسین"
        description="صف درخواست‌های برداشت از دفترکل موجود. انتقال بانکی خودکار وجود ندارد — تأیید/پرداخت دستی است."
        actions={
          <Link href="/admin/instructors" className="dxc-row-actions__btn">
            فهرست مدرسین
          </Link>
        }
      />

      <Notice tone="information" title="تسویه دستی">
        {data?.settlementNote ??
          "DXCode فقط وضعیت برداشت و دفترکل را نگه می‌دارد؛ واریز بانکی خارج از سیستم انجام می‌شود."}
      </Notice>

      <AdminSurface className="dxc-settlements-panel">
        <AdminFilterBar>
          <label>
            <span>وضعیت</span>
            <select name="status" defaultValue={sp.status ?? ""}>
              <option value="">همه</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="PAID">PAID</option>
              <option value="REJECTED">REJECTED</option>
              <option value="FAILED">FAILED</option>
              <option value="CANCELED">CANCELED</option>
            </select>
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
          <button type="submit" className="admin-range__submit">
            اعمال
          </button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="دریافت برداشت‌ها ممکن نشد"
            description="API `/admin/instructors/withdrawals` پاسخ نداد."
          />
        ) : data.items.length === 0 ? (
          <AdminEmptyState
            title="برداشتی در صف نیست"
            description="درخواست‌های جدید از پروفایل مدرس ثبت می‌شوند."
          />
        ) : (
          <>
            <AdminDataTable columns={columns} rows={data.items} />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) =>
                buildHref({ status: sp.status, pageSize: String(pageSize) }, p)
              }
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
