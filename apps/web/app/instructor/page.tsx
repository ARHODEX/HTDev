import Link from "next/link";
import { Notice } from "@zharfa/ui";
import {
  DisinabBadge,
  DisinabFacts,
  DisinabMark,
  DisinabPlate,
} from "../../components/disinab";
import { formatDateFa, formatTomanFa } from "../../lib/admin";
import { fetchInstructorOverview } from "../../lib/instructor";

export default async function InstructorOverviewPage() {
  const data = await fetchInstructorOverview();

  if (!data) {
    return (
      <Notice tone="error" title="خطا">
        دریافت نمای کلی ممکن نشد.
      </Notice>
    );
  }

  return (
    <section className="admin-page disinab-folio" aria-labelledby="studio-heading">
      <DisinabPlate className="disinab-folio__hero">
        <DisinabMark>DX</DisinabMark>
        <DisinabBadge>استودیو مدرس</DisinabBadge>
        <p className="disinab__kicker">{data.profile.publicName}</p>
        <h1 id="studio-heading" className="disinab__title">
          میز کار محتوا و درآمد
        </h1>
        <p className="disinab__line">
          کمیسیون فعلی {(data.profile.commissionBps / 100).toFixed(0)}٪ — فقط روی
          فروش‌های جدید اعمال می‌شود.
        </p>
        <DisinabFacts
          items={[
            {
              label: "موجودی قابل برداشت",
              value: formatTomanFa(Number(data.wallet.availableToman)),
            },
            {
              label: "در انتظار تسویه",
              value: formatTomanFa(Number(data.wallet.pendingToman)),
            },
            {
              label: "رزرو برداشت",
              value: formatTomanFa(Number(data.wallet.reservedToman)),
            },
            {
              label: "دوره‌ها",
              value: String(data.courseCount),
            },
            {
              label: "جلسات در صف",
              value: String(data.pendingLessons),
            },
            {
              label: "تیکت باز",
              value: String(data.openTickets),
            },
          ]}
        />
        <div className="admin-page__header-actions" style={{ marginTop: 16 }}>
          <Link href="/instructor/courses" className="admin-range__submit">
            دوره‌های من
          </Link>
          <Link href="/instructor/wallet" className="admin-course-workspace__ghost">
            کیف پول
          </Link>
        </div>
      </DisinabPlate>

      <h2 className="admin-page__title" style={{ fontSize: "1.1rem", marginTop: 28 }}>
        رویدادهای مالی اخیر
      </h2>
      {data.recentLedger.length === 0 ? (
        <Notice tone="information" title="خالی">
          هنوز درآمدی ثبت نشده است.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>نوع</th>
                <th>مبلغ</th>
                <th>تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {data.recentLedger.map((row) => (
                <tr key={row.id}>
                  <td>{row.entryType}</td>
                  <td>{formatTomanFa(Number(row.amountToman))}</td>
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
