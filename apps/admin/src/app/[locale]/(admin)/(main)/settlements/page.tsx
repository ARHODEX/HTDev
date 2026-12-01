import { getLocale } from "next-intl/server";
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
import { fetchAdminWithdrawals, formatDateFa, formatTomanFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SettlementsPage({
  searchParams,
}: { searchParams: Promise<{ status?: string; page?: string; pageSize?: string }> }) {
  const locale = await getLocale();

  await requireAdminPage("/settlements");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const data = await fetchAdminWithdrawals({ status: sp.status, page, pageSize });
  const filterParams = { status: sp.status, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m54da8570ab67")}
        title={copy(locale, "m7f914f482944")}
        description={copy(locale, "mb2c1c0717a40")}
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={copy(locale, "m55518965c603")}>
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="PENDING">{copy(locale, "mc6fa28c368a0")}</option>
              <option value="APPROVED">{copy(locale, "m2838d25139d1")}</option>
              <option value="PAID">{copy(locale, "m8a4c21182f0f")}</option>
              <option value="REJECTED">{copy(locale, "m8be271e089eb")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "m89f460135612")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m3ef1d6c53f78")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "mbbf6cc38d37a"), copy(locale, "mf5668e5b2c4a"), copy(locale, "m55518965c603"), copy(locale, "m8f47967f4c0c"), copy(locale, "ma3f295c948a9"), copy(locale, "m8d1cc546f412")]}
            >
              {data.items.map((w) => (
                <DxcRow
                  key={w.id}
                  href={`/instructors/${w.instructor.id}`}
                  cells={[
                    <div key="n">
                      <p>{w.instructor.publicName}</p>
                      <p className="text-xs text-gray-500">{w.instructor.user.email}</p>
                    </div>,
                    formatTomanFa(locale, w.amountToman),
                    <DxcStatusBadge key="s" status={w.status} label={w.status} />,
                    formatDateFa(locale, w.createdAt),
                    w.settledAt ? formatDateFa(locale, w.settledAt) : "—",
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/instructors/${w.instructor.id}`}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/settlements", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}