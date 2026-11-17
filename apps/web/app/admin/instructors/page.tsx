import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { InstructorCreateForm } from "../../../components/admin/instructor-create-form";
import {
  fetchAdminInstructors,
  formatDateFa,
  formatTomanFa,
} from "../../../lib/admin";

export default async function AdminInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const data = await fetchAdminInstructors(sp.q);

  return (
    <section className="admin-page" aria-labelledby="admin-instructors-heading">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">فروش · مدرسین</p>
          <h1 id="admin-instructors-heading" className="admin-page__title">
            مدرسین
          </h1>
          <p className="admin-page__subtitle">
            ایجاد یا اتصال حساب با شماره موبایل؛ ورود فقط OTP و session فعلی.
          </p>
        </div>
        <form className="admin-search" method="get">
          <input
            type="search"
            name="q"
            placeholder="نام، موبایل…"
            defaultValue={sp.q ?? ""}
          />
          <button type="submit">جستجو</button>
        </form>
      </header>

      <div className="admin-course-workspace__plate" style={{ marginBottom: 24 }}>
        <h2 className="admin-page__title" style={{ fontSize: "1.1rem" }}>
          مدرس جدید
        </h2>
        <InstructorCreateForm />
      </div>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت فهرست مدرسین ممکن نشد.
        </Notice>
      ) : data.items.length === 0 ? (
        <Notice tone="information" title="خالی">
          هنوز مدرسی ثبت نشده است.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>مدرس</th>
                <th>وضعیت</th>
                <th>کمیسیون</th>
                <th>دوره</th>
                <th>موجودی</th>
                <th>ایجاد</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link href={`/admin/instructors/${row.id}`}>
                      <div className="admin-table__primary">{row.publicName}</div>
                      <div className="admin-table__muted" dir="ltr">
                        {row.user.phone ?? row.user.email}
                      </div>
                    </Link>
                  </td>
                  <td>
                    <Badge
                      status={
                        row.status === "ACTIVE" ? "success" : "information"
                      }
                    >
                      {row.status}
                    </Badge>
                  </td>
                  <td dir="ltr">{(row.commissionBps / 100).toFixed(2)}%</td>
                  <td>{row._count.courses}</td>
                  <td>
                    {row.wallet
                      ? formatTomanFa(Number(row.wallet.availableToman))
                      : "—"}
                  </td>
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
