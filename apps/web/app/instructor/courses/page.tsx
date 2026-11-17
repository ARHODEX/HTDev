import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { fetchInstructorCourses } from "../../../lib/instructor";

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
          دریافت دوره‌ها ممکن نشد.
        </Notice>
      ) : data.items.length === 0 ? (
        <Notice tone="information" title="خالی">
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
                    <Link href={`/courses/${row.course.slug}`}>
                      <div className="admin-table__primary">
                        {row.course.title}
                      </div>
                      <div className="admin-table__muted">
                        {row.isPrimary ? "مدرس اصلی" : "همکار"}
                      </div>
                    </Link>
                  </td>
                  <td>
                    <Badge status="information">
                      {row.course.publicationStatus}
                    </Badge>
                  </td>
                  <td>{row.course._count.enrollments}</td>
                  <td>{row.course._count.orders}</td>
                  <td>{row.course._count.tickets}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
