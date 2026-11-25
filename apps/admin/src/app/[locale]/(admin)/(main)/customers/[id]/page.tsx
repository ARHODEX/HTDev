import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import {
  fetchAdminCustomer,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function CustomerDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/customers/[id]");
  const { id } = await params;
  const customer = await fetchAdminCustomer(id);
  if (!customer) notFound();

  return (
    <>
      <DxcPageHeader
        title={customer.displayName}
        actions={
          <DxcLink href="/customers" className="text-sm text-brand-500">
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="پروفایل">
        <DxcFactGrid
          facts={[
            { label: "نام کاربری", value: <span dir="ltr">@{customer.username}</span> },
            { label: "ایمیل", value: customer.email || "—" },
            { label: "موبایل", value: customer.phone ?? "—" },
            { label: "نقش", value: customer.role },
            { label: "سفارش‌ها", value: customer.summary.orderCount.toLocaleString("fa-IR") },
            { label: "خرید موفق", value: customer.summary.paidOrderCount.toLocaleString("fa-IR") },
            { label: "مجموع خرید", value: formatTomanFa(customer.summary.totalSpendToman) },
            { label: "تیکت", value: customer.summary.ticketCount.toLocaleString("fa-IR") },
            { label: "عضویت", value: formatDateFa(customer.createdAt) },
          ]}
        />
      </DxcPanel>
    </>
  );
}