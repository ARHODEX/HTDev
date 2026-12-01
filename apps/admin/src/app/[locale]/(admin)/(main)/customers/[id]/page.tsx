import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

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
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m88cb25e727fd")}>
        <DxcFactGrid
          facts={[
            { label: copy(locale, "m99c2f82e0cd9"), value: <span dir="ltr">@{customer.username}</span> },
            { label: copy(locale, "mf1ad423d68cf"), value: customer.email || "—" },
            { label: copy(locale, "mf41bba2f7759"), value: customer.phone ?? "—" },
            { label: copy(locale, "m9129ed2aed60"), value: customer.role },
            { label: copy(locale, "mec7180fc0e84"), value: customer.summary.orderCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR") },
            { label: copy(locale, "m12349d90cb11"), value: customer.summary.paidOrderCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR") },
            { label: copy(locale, "m8d700d945e54"), value: formatTomanFa(locale, customer.summary.totalSpendToman) },
            { label: copy(locale, "mf3da67ebf0ef"), value: customer.summary.ticketCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR") },
            { label: copy(locale, "mdd82969f5c95"), value: formatDateFa(locale, customer.createdAt) },
          ]}
        />
      </DxcPanel>
    </>
  );
}