import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcActionLink,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminCoupons, formatDateFa, formatTomanFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function CouponsPage({
  searchParams,
}: { searchParams: Promise<{ page?: string; pageSize?: string }> }) {
  const locale = await getLocale();

  await requireAdminPage("/coupons");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminCoupons({ page, pageSize });

  return (
    <>
      <DxcPageHeader
        title={copy(locale, "mca96dd011799")}
        actions={
          <DxcActionLink href="/coupons/new">{copy(locale, "m26d90579cc22")}</DxcActionLink>
        }
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title={copy(locale, "m3eb21fbb1b1a")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "mf4724b97539d")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "m022863c2faf2"), copy(locale, "md2e35a1f2c99"), copy(locale, "m65a8a8b7ac68"), copy(locale, "m934750dca7e4"), copy(locale, "mbda3b2efef5d"), copy(locale, "m55518965c603"), copy(locale, "m8d1cc546f412")]}
            >
              {data.items.map((c) => (
                <DxcRow
                  key={c.id}
                  href={`/coupons/${c.id}`}
                  cells={[
                    c.code,
                    c.discountType === "PERCENT" ? copy(locale, "me0845cf9bf08") : copy(locale, "mf5668e5b2c4a"),
                    c.discountType === "PERCENT"
                      ? copy(locale, "m834f2c877b0c", { v0: (c.percentOff ?? 0).toLocaleString(locale === "en" ? "en-US" : "fa-IR") })
                      : formatTomanFa(locale, c.amountOffToman ?? 0),
                    `${c.redemptionCount}/${c.maxRedemptions ?? "∞"}`,
                    `${c.startsAt ? formatDateFa(locale, c.startsAt) : "—"} → ${c.endsAt ? formatDateFa(locale, c.endsAt) : "—"}`,
                    <DxcStatusBadge key="a" status={c.active ? "PUBLISHED" : "DRAFT"} label={c.active ? copy(locale, "m6f637966671d") : copy(locale, "md9ba41681180")} />,
                  ]}
                  actions={<DxcRowActions editHref={`/coupons/${c.id}`} />}
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/coupons", { pageSize: String(pageSize) }, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}