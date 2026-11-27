import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { fetchInstructorCourses } from "../../../lib/instructor";

import { publicationStatusLabel } from "../../../lib/status-labels";

export default async function InstructorCoursesPage() {
  const data = await fetchInstructorCourses();

  return (
    <section className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">استودیو · دوره‌ها</p>
          <h1 className="admin-page__title">دوره‌های اختصاص‌یافته</h1>
          <p className="admin-page__subtitle">
            ایجاد دوره و قیمت‌گذاری فقط توسط مالک انجام می‌شود.
          </p>
        </div>
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت دوره‌ها ممکن نشد. <Link href="/instructor/courses">تلاش دوباره</Link>
        </Notice>
      ) : data.items.length === 0 ? (
        <Notice tone="information" title="فهرست دوره‌ها خالی است">
          هنوز دوره‌ای به شما اختصاص داده نشده است.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>دوره</th>
                <th>وضعیت</th>
                <th>ثبت‌نام</th>
                <th>سفارش</th>
                <th>تیکت</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div>
                      <div className="admin-table__primary">
                        {row.course.publicationStatus === "PUBLISHED" ? <Link href={`/courses/${row.course.slug}`}>{row.course.title}</Link> : row.course.title}
                      </div>
                      <div className="admin-table__muted">
                        {row.isPrimary ? "مدرس اصلی" : "همکار"} · <Link href={`/instructor/courses/${row.course.id}`}>جلسه‌های دوره</Link>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge status="information">
                      {publicationStatusLabel(row.course.publicationStatus)}
                    </Badge>
                  </td>
                  <td>{row.course._count.enrollments.toLocaleString("fa-IR")}</td>
                  <td>{row.course._count.orders.toLocaleString("fa-IR")}</td>
                  <td>{row.course._count.tickets.toLocaleString("fa-IR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
