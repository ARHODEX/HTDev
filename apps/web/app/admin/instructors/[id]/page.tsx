import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { InstructorWithdrawalActions } from "../../../../components/admin/instructor-withdrawal-actions";
import {
  fetchAdminInstructor,
  formatDateFa,
  formatTomanFa,
} from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

export default async function AdminInstructorDetailPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;
  const profile = (await fetchAdminInstructor(id)) as {
    id: string;
    publicName: string;
    bio: string | null;
    status: string;
    commissionBps: number;
    user?: { phone?: string | null; email?: string | null; username?: string };
    wallet?: {
      availableToman: string | number;
      pendingToman: string | number;
      reservedToman: string | number;
      withdrawnToman: string | number;
      lifetimeEarnedToman: string | number;
    } | null;
    courses?: Array<{
      id: string;
      isPrimary: boolean;
      course: { id: string; slug: string; title: string };
    }>;
    withdrawals?: Array<{
      id: string;
      amountToman: string | number;
      status: string;
      createdAt: string;
      transferReference: string | null;
    }>;
    ledgerEntries?: Array<{
      id: string;
      entryType: string;
      amountToman: string | number;
      instructorCommissionBps: number | null;
      createdAt: string;
      note: string | null;
    }>;
  } | null;

  if (!profile) {
    return (
      <section className="admin-page">
        <Notice tone="warning" title="یافت نشد">
          پروفایل مدرس در دسترس نیست.{" "}
          <Link href="/admin/instructors">بازگشت</Link>
        </Notice>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">
            <Link href="/admin/instructors">مدرسین</Link> · جزئیات
          </p>
          <h1 className="admin-page__title">{profile.publicName}</h1>
          <p className="admin-page__subtitle">
            کمیسیون فعلی فقط روی فروش‌های بعدی اثر دارد؛ هر فروش snapshot مستقل
            دارد.
          </p>
        </div>
        <Badge status={profile.status === "ACTIVE" ? "success" : "information"}>
          {profile.status}
        </Badge>
      </header>

      <div className="admin-table-wrap" style={{ marginBottom: 24 }}>
        <table className="admin-table">
          <tbody>
            <tr>
              <th>موبایل</th>
              <td dir="ltr">{profile.user?.phone ?? "—"}</td>
            </tr>
            <tr>
              <th>کمیسیون</th>
              <td dir="ltr">{(profile.commissionBps / 100).toFixed(2)}%</td>
            </tr>
            <tr>
              <th>موجودی قابل برداشت</th>
              <td>
                {profile.wallet
                  ? formatTomanFa(Number(profile.wallet.availableToman))
                  : "—"}
              </td>
            </tr>
            <tr>
              <th>رزرو برداشت</th>
              <td>
                {profile.wallet
                  ? formatTomanFa(Number(profile.wallet.reservedToman))
                  : "—"}
              </td>
            </tr>
            <tr>
              <th>برداشت‌شده</th>
              <td>
                {profile.wallet
                  ? formatTomanFa(Number(profile.wallet.withdrawnToman))
                  : "—"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 className="admin-page__title" style={{ fontSize: "1.1rem" }}>
        دوره‌های اختصاص‌یافته
      </h2>
      {(profile.courses?.length ?? 0) === 0 ? (
        <Notice tone="information" title="بدون دوره">
          هنوز دوره‌ای اختصاص داده نشده. از ویرایشگر دوره مدرس را انتخاب کنید.
        </Notice>
      ) : (
        <ul>
          {profile.courses!.map((row) => (
            <li key={row.id}>
              <Link href={`/admin/courses/${row.course.id}`}>
                {row.course.title}
              </Link>
              {row.isPrimary ? " · اصلی" : ""}
            </li>
          ))}
        </ul>
      )}

      <h2
        className="admin-page__title"
        style={{ fontSize: "1.1rem", marginTop: 28 }}
      >
        برداشت‌ها
      </h2>
      {(profile.withdrawals?.length ?? 0) === 0 ? (
        <Notice tone="information" title="خالی">
          درخواستی ثبت نشده.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>مبلغ</th>
                <th>وضعیت</th>
                <th>تاریخ</th>
                <th>اقدام</th>
              </tr>
            </thead>
            <tbody>
              {profile.withdrawals!.map((w) => (
                <tr key={w.id}>
                  <td>{formatTomanFa(Number(w.amountToman))}</td>
                  <td>{w.status}</td>
                  <td>{formatDateFa(w.createdAt)}</td>
                  <td>
                    <InstructorWithdrawalActions
                      withdrawalId={w.id}
                      status={w.status}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2
        className="admin-page__title"
        style={{ fontSize: "1.1rem", marginTop: 28 }}
      >
        دفترکل اخیر
      </h2>
      {(profile.ledgerEntries?.length ?? 0) === 0 ? (
        <Notice tone="information" title="خالی">
          هنوز ردیف دفترکل نیست.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>نوع</th>
                <th>مبلغ</th>
                <th>bps</th>
                <th>تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {profile.ledgerEntries!.map((e) => (
                <tr key={e.id}>
                  <td>{e.entryType}</td>
                  <td>{formatTomanFa(Number(e.amountToman))}</td>
                  <td dir="ltr">
                    {e.instructorCommissionBps != null
                      ? e.instructorCommissionBps
                      : "—"}
                  </td>
                  <td>{formatDateFa(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
