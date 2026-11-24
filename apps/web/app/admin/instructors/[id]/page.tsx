import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  INSTRUCTOR_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { InstructorWithdrawalActions } from "../../../../components/admin/instructor-withdrawal-actions";
import {
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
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
  await requireAdminPage("/admin/instructors/[id]");
  const { id } = await params;
  const profile = (await fetchAdminInstructor(id)) as {
    id: string;
    publicName: string;
    bio: string | null;
    status: string;
    commissionBps: number;
    publicProfileVisible: boolean;
    pendingReviewCount?: number;
    user?: {
      phone?: string | null;
      email?: string | null;
      username?: string;
      displayName?: string | null;
    };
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
      course: {
        id: string;
        slug: string;
        title: string;
        publicationStatus?: string;
      };
    }>;
    withdrawals?: Array<{
      id: string;
      amountToman: string | number;
      status: string;
      createdAt: string;
      transferReference: string | null;
      ownerNote?: string | null;
    }>;
    ledgerEntries?: Array<{
      id: string;
      entryType: string;
      amountToman: string | number;
      instructorCommissionBps: number | null;
      createdAt: string;
      note: string | null;
      orderId?: string | null;
    }>;
    submittedLessons?: Array<{
      id: string;
      title: string;
      reviewStatus: string;
      submittedAt: string | null;
      reviewedAt: string | null;
      course: { id: string; slug: string; title: string };
    }>;
  } | null;

  if (!profile) {
    return (
      <AdminPageContainer>
        <section className="admin-page">
        <Notice tone="warning" title="یافت نشد">
          پروفایل مدرس در دسترس نیست.{" "}
          <Link href="/admin/instructors">بازگشت</Link>
        </Notice>
      </section>
      </AdminPageContainer>
    );
  }

  const statusTone =
    profile.status === "ACTIVE"
      ? "ok"
      : profile.status === "SUSPENDED" || profile.status === "DEACTIVATED"
        ? "critical"
        : "attention";

  return (
    <AdminPageContainer>
      <section className="admin-page">
      <p className="dxc-eyebrow">
        <Link href="/admin/instructors">مدرسین</Link> · میزکار
      </p>
      <AdminPageHeader
        title={profile.publicName}
        description="کمیسیون فعلی فقط روی فروش‌های بعدی اثر دارد؛ هر فروش snapshot مستقل دارد. برداشت‌ها دستی (MANUAL) هستند."
        actions={
          <>
            <AdminStatusIndicator status={statusTone} label={profile.status} />
            <Link href="/admin/settlements" className="dxc-row-actions__btn">
              مرکز تسویه
            </Link>
            <Link
              href={`/admin/instructor-sessions?q=${encodeURIComponent(profile.publicName)}`}
              className="dxc-row-actions__btn"
            >
              صف بازبینی
              {(profile.pendingReviewCount ?? 0) > 0
                ? ` (${(profile.pendingReviewCount ?? 0).toLocaleString("fa-IR")})`
                : ""}
            </Link>
          </>
        }
      />

      <AdminWorkspaceTabs
        tabs={INSTRUCTOR_WORKSPACE_TABS}
        ariaLabel="بخش‌های میزکار مدرس"
        defaultTab="profile"
      >
        <article data-tab-panel="profile" role="tabpanel">
          <AdminSurface>
            <dl className="dxc-facts">
              <div>
                <dt>موبایل</dt>
                <dd dir="ltr">{profile.user?.phone ?? "—"}</dd>
              </div>
              <div>
                <dt>ایمیل</dt>
                <dd dir="ltr">{profile.user?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>نام کاربری</dt>
                <dd dir="ltr">{profile.user?.username ?? "—"}</dd>
              </div>
              <div>
                <dt>کمیسیون</dt>
                <dd dir="ltr">{profile.commissionBps == null ? "دسترسی محدود" : `${(profile.commissionBps / 100).toFixed(2)}%`}</dd>
              </div>
              <div>
                <dt>نمایش عمومی</dt>
                <dd>{profile.publicProfileVisible ? "فعال" : "غیرفعال"}</dd>
              </div>
              <div>
                <dt>بیو</dt>
                <dd>{profile.bio?.trim() || "—"}</dd>
              </div>
            </dl>
          </AdminSurface>
        </article>

        <article data-tab-panel="courses" role="tabpanel">
          <AdminSurface>
            {(profile.courses?.length ?? 0) === 0 ? (
              <Notice tone="information" title="بدون دوره">
                هنوز دوره‌ای اختصاص داده نشده. از ویرایشگر دوره مدرس را انتخاب
                کنید.
              </Notice>
            ) : (
              <div className="dxc-table-wrap">
                <table className="dxc-table">
                  <thead>
                    <tr>
                      <th>دوره</th>
                      <th>نقش</th>
                      <th>انتشار</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.courses!.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <Link
                            href={`/admin/courses/${row.course.id}`}
                            className="dxc-table__primary"
                          >
                            {row.course.title}
                          </Link>
                        </td>
                        <td>{row.isPrimary ? "اصلی" : "همکار"}</td>
                        <td>{row.course.publicationStatus ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminSurface>
        </article>

        <article data-tab-panel="reviews" role="tabpanel">
          <AdminSurface>
            {(profile.submittedLessons?.length ?? 0) === 0 ? (
              <Notice tone="information" title="بدون ارسال">
                جلسه‌ای از این مدرس ثبت نشده.
              </Notice>
            ) : (
              <div className="dxc-table-wrap">
                <table className="dxc-table">
                  <thead>
                    <tr>
                      <th>جلسه</th>
                      <th>دوره</th>
                      <th>وضعیت</th>
                      <th>ارسال</th>
                      <th>اقدام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.submittedLessons!.map((lesson) => (
                      <tr key={lesson.id}>
                        <td>{lesson.title}</td>
                        <td>
                          <Link href={`/admin/courses/${lesson.course.id}`}>
                            {lesson.course.title}
                          </Link>
                        </td>
                        <td>{lesson.reviewStatus}</td>
                        <td>
                          {lesson.submittedAt
                            ? formatDateFa(lesson.submittedAt)
                            : "—"}
                        </td>
                        <td>
                          <Link
                            href={`/admin/instructor-sessions/${lesson.id}`}
                            className="dxc-row-actions__btn"
                          >
                            استودیو بازبینی
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminSurface>
        </article>

        <article data-tab-panel="finance" role="tabpanel">
          <AdminSurface>
            {!profile.wallet ? (
              <Notice tone="information" title="بدون کیف‌پول">
                کیف‌پول برای این پروفایل ایجاد نشده.
              </Notice>
            ) : (
              <dl className="dxc-facts">
                <div>
                  <dt>موجودی قابل برداشت</dt>
                  <dd>
                    {formatTomanFa(Number(profile.wallet.availableToman))}
                  </dd>
                </div>
                <div>
                  <dt>در انتظار</dt>
                  <dd>
                    {formatTomanFa(Number(profile.wallet.pendingToman))}
                  </dd>
                </div>
                <div>
                  <dt>رزرو برداشت</dt>
                  <dd>
                    {formatTomanFa(Number(profile.wallet.reservedToman))}
                  </dd>
                </div>
                <div>
                  <dt>برداشت‌شده</dt>
                  <dd>
                    {formatTomanFa(Number(profile.wallet.withdrawnToman))}
                  </dd>
                </div>
                <div>
                  <dt>عمر کمیسیون (earned)</dt>
                  <dd>
                    {formatTomanFa(Number(profile.wallet.lifetimeEarnedToman))}
                  </dd>
                </div>
              </dl>
            )}
            <p className="dxc-table__muted" style={{ marginTop: 12 }}>
              lifetime earned مجموع کمیسیون‌های ثبت‌شده است و لزوماً برابر موجودی
              قابل برداشت نیست.
            </p>
          </AdminSurface>
        </article>

        <article data-tab-panel="withdrawals" role="tabpanel">
          <AdminSurface>
            {(profile.withdrawals?.length ?? 0) === 0 ? (
              <Notice tone="information" title="خالی">
                درخواستی ثبت نشده.
              </Notice>
            ) : (
              <div className="dxc-table-wrap">
                <table className="dxc-table">
                  <thead>
                    <tr>
                      <th>مبلغ</th>
                      <th>وضعیت</th>
                      <th>تاریخ</th>
                      <th>مرجع</th>
                      <th>اقدام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.withdrawals!.map((w) => (
                      <tr key={w.id}>
                        <td>{formatTomanFa(Number(w.amountToman))}</td>
                        <td>{w.status}</td>
                        <td>{formatDateFa(w.createdAt)}</td>
                        <td dir="ltr">{w.transferReference ?? "MANUAL"}</td>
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
            <p style={{ marginTop: 12 }}>
              <Link href="/admin/settlements" className="dxc-row-actions__btn">
                مشاهده همه در مرکز تسویه
              </Link>
            </p>
          </AdminSurface>
        </article>

        <article data-tab-panel="ledger" role="tabpanel">
          <AdminSurface>
            {(profile.ledgerEntries?.length ?? 0) === 0 ? (
              <Notice tone="information" title="خالی">
                هنوز ردیف دفترکل نیست.
              </Notice>
            ) : (
              <div className="dxc-table-wrap">
                <table className="dxc-table">
                  <thead>
                    <tr>
                      <th>نوع</th>
                      <th>مبلغ</th>
                      <th>bps</th>
                      <th>یادداشت</th>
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
                        <td>{e.note ?? "—"}</td>
                        <td>{formatDateFa(e.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminSurface>
        </article>
      </AdminWorkspaceTabs>
    </section>
    </AdminPageContainer>
  );
}
