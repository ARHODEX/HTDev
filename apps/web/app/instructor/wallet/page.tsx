import { Notice } from "@zharfa/ui";
import { DisinabFacts, DisinabPlate } from "../../../components/disinab";
import { formatDateFa, formatTomanFa } from "../../../lib/admin";
import { fetchInstructorWallet } from "../../../lib/instructor";

export default async function InstructorWalletPage() {
  const data = await fetchInstructorWallet();

  if (!data) {
    return (
      <Notice tone="error" title="خطا">
        دریافت کیف پول ممکن نشد.
      </Notice>
    );
  }

  return (
    <section className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">استودیو · مالی</p>
          <h1 className="admin-page__title">کیف پول</h1>
          <p className="admin-page__subtitle">
            اعداد از دفترکل واقعی است؛ حداقل برداشت{" "}
            {formatTomanFa(Number(data.settings.minWithdrawalToman))}.
          </p>
        </div>
      </header>

      <DisinabPlate>
        <DisinabFacts
          items={[
            {
              label: "قابل برداشت",
              value: formatTomanFa(Number(data.wallet.availableToman)),
            },
            {
              label: "در انتظار",
              value: formatTomanFa(Number(data.wallet.pendingToman)),
            },
            {
              label: "رزرو شده",
              value: formatTomanFa(Number(data.wallet.reservedToman)),
            },
            {
              label: "برداشت‌شده",
              value: formatTomanFa(Number(data.wallet.withdrawnToman)),
            },
            {
              label: "درآمد عمر",
              value: formatTomanFa(Number(data.wallet.lifetimeEarnedToman)),
            },
          ]}
        />
      </DisinabPlate>

      <h2
        className="admin-page__title"
        style={{ fontSize: "1.1rem", marginTop: 28 }}
      >
        دفترکل
      </h2>
      {data.ledger.length === 0 ? (
        <Notice tone="information" title="خالی">
          ردیفی ثبت نشده.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>نوع</th>
                <th>مبلغ</th>
                <th>bps</th>
                <th>سفارش</th>
                <th>تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {data.ledger.map((row) => (
                <tr key={row.id}>
                  <td>{row.entryType}</td>
                  <td>{formatTomanFa(Number(row.amountToman))}</td>
                  <td dir="ltr">
                    {row.instructorCommissionBps != null
                      ? row.instructorCommissionBps
                      : "—"}
                  </td>
                  <td dir="ltr">{row.orderId ?? "—"}</td>
                  <td>{formatDateFa(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
