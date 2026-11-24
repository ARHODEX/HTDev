import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import { InstructorSessionReviewStudio } from "../../../../components/admin/instructor-session-review-studio";
import {
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  fetchInstructorSessionReviewItem,
  formatDateFa,
} from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

function reviewTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "PUBLISHED" || status === "APPROVED") return "ok";
  if (status === "REJECTED") return "critical";
  if (status === "UNDER_REVIEW" || status === "SUBMITTED") return "attention";
  return "unknown";
}

export default async function AdminInstructorSessionStudioPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/admin/instructor-sessions/[id]");
  const { id } = await params;
  const item = await fetchInstructorSessionReviewItem(id);

  if (!item) {
    return (
      <AdminPageContainer>
        <section className="admin-page">
        <Notice tone="warning" title="یافت نشد">
          جلسه بازبینی در دسترس نیست.{" "}
          <Link href="/admin/instructor-sessions">بازگشت به صف</Link>
        </Notice>
      </section>
      </AdminPageContainer>
    );
  }

  return (
    <AdminPageContainer>
      <section className="admin-page dxc-review-studio">
      <p className="dxc-eyebrow">
        <Link href="/admin/instructor-sessions">صف بازبینی</Link> · استودیو
      </p>
      <AdminPageHeader
        title={item.title}
        description="تصمیم‌های تأیید/رد روی سرور اعتبارسنجی می‌شوند؛ رسانه خصوصی در این صفحه افشا نمی‌شود."
        actions={
          <AdminStatusIndicator
            status={reviewTone(item.reviewStatus)}
            label={item.reviewStatus}
          />
        }
      />

      <div className="dxc-review-studio__grid">
        <AdminSurface>
          <h2 className="admin-page__title" style={{ fontSize: "1rem" }}>
            اطلاعات جلسه
          </h2>
          <dl className="dxc-facts">
            <div>
              <dt>دوره</dt>
              <dd>
                <Link href={`/admin/courses/${item.course.id}`}>
                  {item.course.title}
                </Link>
              </dd>
            </div>
            <div>
              <dt>وضعیت انتشار دوره</dt>
              <dd>{item.course.publicationStatus}</dd>
            </div>
            <div>
              <dt>نوع پیشنهاد</dt>
              <dd>{item.course.offerKind}</dd>
            </div>
            <div>
              <dt>مدرس</dt>
              <dd>
                {item.submittedByProfile ? (
                  <Link
                    href={`/admin/instructors/${item.submittedByProfile.id}`}
                  >
                    {item.submittedByProfile.publicName}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>تماس مدرس</dt>
              <dd dir="ltr">
                {item.submittedByProfile?.user.phone ??
                  item.submittedByProfile?.user.email ??
                  "—"}
              </dd>
            </div>
            <div>
              <dt>ارسال</dt>
              <dd>
                {item.submittedAt ? formatDateFa(item.submittedAt) : "—"}
              </dd>
            </div>
            <div>
              <dt>بازبینی</dt>
              <dd>
                {item.reviewedAt ? formatDateFa(item.reviewedAt) : "—"}
              </dd>
            </div>
            <div>
              <dt>بازبین</dt>
              <dd>
                {item.reviewedBy?.displayName ??
                  item.reviewedBy?.username ??
                  "—"}
              </dd>
            </div>
            <div>
              <dt>مدت</dt>
              <dd>
                {item.durationMinutes != null
                  ? `${item.durationMinutes.toLocaleString("fa-IR")} دقیقه`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>پیش‌نمایش رایگان</dt>
              <dd>{item.isPreview ? "بله" : "خیر"}</dd>
            </div>
            <div>
              <dt>پخش</dt>
              <dd>{item.playbackProvider}</dd>
            </div>
          </dl>

          {item.summary ? (
            <div style={{ marginTop: 16 }}>
              <h3 className="admin-page__title" style={{ fontSize: "0.95rem" }}>
                خلاصه ارسالی
              </h3>
              <p>{item.summary}</p>
            </div>
          ) : null}

          {item.reviewNote ? (
            <div style={{ marginTop: 16 }}>
              <h3 className="admin-page__title" style={{ fontSize: "0.95rem" }}>
                یادداشت بازبین قبلی
              </h3>
              <p>{item.reviewNote}</p>
            </div>
          ) : null}
        </AdminSurface>

        <div className="dxc-review-studio__side">
          <AdminSurface>
            <h2 className="admin-page__title" style={{ fontSize: "1rem" }}>
              پیش‌نمایش رسانه
            </h2>
            <Notice
              tone={item.hasMediaReference ? "information" : "warning"}
              title={
                item.hasMediaReference
                  ? "رسانه پیوست شده"
                  : "رسانه در دسترس نیست"
              }
            >
              {item.previewNote}
            </Notice>
            {item.activeVideoAsset ? (
              <dl className="dxc-facts" style={{ marginTop: 12 }}>
                <div>
                  <dt>وضعیت دارایی</dt>
                  <dd>{item.activeVideoAsset.status}</dd>
                </div>
                <div>
                  <dt>مدت دارایی</dt>
                  <dd>
                    {item.activeVideoAsset.durationSeconds != null
                      ? `${item.activeVideoAsset.durationSeconds.toLocaleString("fa-IR")} ثانیه`
                      : "—"}
                  </dd>
                </div>
              </dl>
            ) : null}
          </AdminSurface>

          <AdminSurface>
            <h2 className="admin-page__title" style={{ fontSize: "1rem" }}>
              تصمیم بازبینی
            </h2>
            <InstructorSessionReviewStudio
              lessonId={item.id}
              reviewStatus={item.reviewStatus}
            />
          </AdminSurface>
        </div>
      </div>
    </section>
    </AdminPageContainer>
  );
}
