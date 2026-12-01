import { copy } from "@/i18n/copy";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcLink,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminOrders, formatDateFa, formatTomanFa } from "@/lib/admin";
import {
  licenseStatusLabel,
  orderStatusLabel,
  providerLabel,
} from "@/lib/commerce-shared";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const locale = await getLocale();

  await requireAdminPage("/orders");
  const t = await getTranslations("ops");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";
  const sortBy = sp.sortBy ?? "createdAt";
  const filterParams = { ...sp, pageSize: String(pageSize), sortBy, sortDir };

  const data = await fetchAdminOrders({
    q: sp.q,
    page,
    pageSize,
    status: sp.status,
    licenseStatus: sp.licenseStatus,
    paymentProvider: sp.paymentProvider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
  });

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m2d4aba452b6e")}
        title={t("ordersTitle")}
        description={t("ordersDescription")}
        actions={
          <DxcLink href="/transactions" className="text-sm font-medium text-brand-500">
            {t("transactions")}
          </DxcLink>
        }
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={t("search")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label={t("status")}>
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{t("all")}</option>
              <option value="PAID">{t("paid")}</option>
              <option value="PENDING">{t("pending")}</option>
              <option value="AWAITING_GATEWAY">{t("awaitingGateway")}</option>
              <option value="FAILED">{t("failed")}</option>
              <option value="REFUNDED">{t("refunded")}</option>
              <option value="CANCELED">{t("canceled")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={t("license")}>
            <select name="licenseStatus" defaultValue={sp.licenseStatus ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{t("all")}</option>
              <option value="SUCCEEDED">{t("succeeded")}</option>
              <option value="FAILED">{t("failed")}</option>
              <option value="QUEUED">{t("queued")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={t("gateway")}>
            <select name="paymentProvider" defaultValue={sp.paymentProvider ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="ZARINPAL">{copy(locale, "ma1710a293078")}</option>
              <option value="AQAYE_PARDAKHT">{copy(locale, "mbe536e807b0b")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "mfddd6b02256b")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m8cab20fc0f0d")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "m01266d478225"),
                copy(locale, "m053abf8d2b90"),
                copy(locale, "mf5668e5b2c4a"),
                copy(locale, "m55518965c603"),
                copy(locale, "m78f3e98a902c"),
                copy(locale, "md15becdd50ce"),
                copy(locale, "m217c84913e05"),
                copy(locale, "m8d1cc546f412"),
              ]}
            >
              {data.items.map((o) => (
                <DxcRow
                  key={o.id}
                  href={`/orders/${o.id}`}
                  cells={[
                    o.user.displayName,
                    o.course.title,
                    formatTomanFa(locale, o.amountToman),
                    <DxcStatusBadge key="s" status={o.status} label={orderStatusLabel(locale, o.status)} />,
                    o.license ? (
                      <DxcStatusBadge
                        key="l"
                        status={o.license.status}
                        label={licenseStatusLabel(locale, o.license.status)}
                      />
                    ) : (
                      "—"
                    ),
                    providerLabel(locale, o.paymentProvider),
                    formatDateFa(locale, o.createdAt),
                  ]}
                  actions={<DxcRowActions editHref={`/orders/${o.id}`} />}
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/orders", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}