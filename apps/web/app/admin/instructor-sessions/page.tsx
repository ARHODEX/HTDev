import { Badge, Notice } from "@zharfa/ui";
import { InstructorSessionReviewActions } from "../../../components/admin/instructor-session-review-actions";
import {
  fetchInstructorSessionQueue,
  formatDateFa,
} from "../../../lib/admin";

export default async function AdminInstructorSessionsPage() {
  const data = await fetchInstructorSessionQueue();

  return (
    <section className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">پشتیبانی · بازبینی</p>
          <h1 className="admin-page__title">بازبینی جلسات مدرس</h1>
          <p className="admin-page__subtitle">
            انتشار فقط پس از تأیید مالک؛ مسیر پولی همچنان SpotPlayer است.
          </p>
        </div>
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت صف بازبینی ممکن نشد.
        </Notice>
      ) : data.items.length === 0 ? (
        <Notice tone="information" title="صف خالی">
          جلسه‌ای در انتظار بازبینی نیست.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>جلسه</th>
                <th>دوره</th>
                <th>مدرس</th>
                <th>وضعیت</th>
                <th>ارسال</th>
                <th>اقدام</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>{row.title}</td>
                  <td>{row.course.title}</td>
                  <td>{row.submittedByProfile?.publicName ?? "—"}</td>
                  <td>
                    <Badge status="pending">{row.reviewStatus}</Badge>
                  </td>
                  <td>
                    {row.submittedAt ? formatDateFa(row.submittedAt) : "—"}
                  </td>
                  <td>
                    <InstructorSessionReviewActions lessonId={row.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
