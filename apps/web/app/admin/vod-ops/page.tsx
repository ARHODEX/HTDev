import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { RealtimeRefresh } from "../../../components/admin/realtime-refresh";
import {
  AdminPageHeader,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  fetchAdminVodOpsEvents,
  fetchAdminVodOpsOverview,
  formatDateFa,
} from "../../../lib/admin";

const STATUS_LABEL: Record<string, string> = {
  healthy: "سالم",
  degraded: "کاهش‌یافته",
  unavailable: "در دسترس نیست",
  unknown: "نامشخص",
};

const STATUS_TONE: Record<string, "success" | "failure" | "information"> = {
  healthy: "success",
  degraded: "information",
  unavailable: "failure",
  unknown: "information",
};

const EVENT_CATEGORIES = [
  "playback",
  "progress",
  "session",
  "delivery",
  "worker",
  "storage",
  "infra",
  "authz",
] as const;

const EVENT_OUTCOMES = ["SUCCESS", "FAILURE", "DENIED", "ERROR"] as const;

type VodOpsSearch = {
  course?: string;
  category?: string;
  outcome?: string;
  severity?: string;
  cursor?: string;
  limit?: string;
};

function vodOpsEventsHref(parts: VodOpsSearch) {
  const qs = new URLSearchParams();
  if (parts.course) qs.set("course", parts.course);
  if (parts.category) qs.set("category", parts.category);
  if (parts.outcome) qs.set("outcome", parts.outcome);
  if (parts.severity) qs.set("severity", parts.severity);
  if (parts.cursor) qs.set("cursor", parts.cursor);
  if (parts.limit) qs.set("limit", parts.limit);
  const suffix = qs.toString();
  return suffix ? `/admin/vod-ops?${suffix}` : "/admin/vod-ops";
}

function buildEventsQuery(sp: VodOpsSearch): string {
  const qs = new URLSearchParams();
  const limit = Math.min(Math.max(Number(sp.limit ?? 40) || 40, 1), 100);
  qs.set("limit", String(limit));
  if (sp.category) qs.set("category", sp.category);
  if (sp.outcome) qs.set("outcome", sp.outcome);
  if (sp.severity) qs.set("severity", sp.severity);
  if (sp.cursor) qs.set("cursor", sp.cursor);
  return `?${qs.toString()}`;
}

export default async function AdminVodOpsPage({
  searchParams,
}: {
  searchParams?: Promise<VodOpsSearch>;
}) {
  await requireAdminPage("/admin/vod-ops");
  const sp = (await searchParams) ?? {};
  const [overview, events] = await Promise.all([
    fetchAdminVodOpsOverview(),
    fetchAdminVodOpsEvents(buildEventsQuery(sp)),
  ]);

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="vod-ops-heading">
      <AdminPageHeader
        eyebrow="ویدیو · DX VOD · Wave 7"
        title="مرکز فرماندهی عملیات ویدیو"
        description="داده از DB، BullMQ و تله‌متری واقعی. بدون ساخت CDN/uptime جعلی. مسیر شیء و کلید محتوا افشا نمی‌شود."
        actions={
          <>
            <RealtimeRefresh />
            <Link href="/admin/vod-ops/assets" className="dxc-row-actions__btn">
              دارایی‌ها
            </Link>
            <Link href="/admin/vod-ops/jobs" className="dxc-row-actions__btn">
              جاب‌ها
            </Link>
            <Link href="/admin/vod-migration" className="dxc-row-actions__btn">
              مهاجرت
            </Link>
            <Link href="/admin/spotplayer" className="dxc-row-actions__btn">
              SpotPlayer
            </Link>
          </>
        }
      />

      {!overview ? (
        <Notice tone="error" title="خطا">
          دریافت نمای عملیات VOD ممکن نشد.
        </Notice>
      ) : (
        <>
          <p className="admin-page__meta">
            به‌روزرسانی: {formatDateFa(overview.generatedAt)} · نشست فعال:{" "}
            {overview.playback.activeSessions.toLocaleString("fa-IR")}
          </p>

          {overview.alerts.length > 0 ? (
            <Notice tone="warning" title="هشدارهای باز">
              <ul>
                {overview.alerts.map((a) => (
                  <li key={a.id}>
                    <strong>{a.title}</strong> — {a.explanation}{" "}
                    <em>({a.recommendedAction})</em>
                  </li>
                ))}
              </ul>
            </Notice>
          ) : (
            <Notice tone="information" title="هشدار باز نیست">
              هیچ هشدار عملیاتی بازی بر اساس قوانین فعلی ثبت نشده است.
            </Notice>
          )}

          <section className="admin-kpis" aria-label="سلامت اجزا">
            <div className="admin-kpis__grid">
              {overview.components.map((c) => (
                <article
                  key={c.id}
                  className="admin-kpi"
                  data-tone={
                    c.status === "healthy"
                      ? "success"
                      : c.status === "degraded"
                        ? "warning"
                        : "danger"
                  }
                >
                  <p className="admin-kpi__label">{c.label}</p>
                  <p className="admin-kpi__value">
                    <Badge status={STATUS_TONE[c.status] ?? "information"}>
                      {STATUS_LABEL[c.status] ?? c.status}
                    </Badge>
                  </p>
                  <p className="admin-kpi__hint">{c.detail}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="admin-kpis" aria-label="پخش و پیشرفت">
            <div className="admin-kpis__grid">
              <article className="admin-kpi">
                <p className="admin-kpi__label">موفقیت پخش (۱س)</p>
                <p className="admin-kpi__value">
                  {overview.playback.success1h.toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi" data-tone="warning">
                <p className="admin-kpi__label">رد / خطا (۱س)</p>
                <p className="admin-kpi__value">
                  {(
                    overview.playback.denied1h + overview.playback.fail1h
                  ).toLocaleString("fa-IR")}
                </p>
                <p className="admin-kpi__hint">
                  نرخ خطا:{" "}
                  {(overview.playback.failureRate1h * 100).toLocaleString(
                    "fa-IR",
                    { maximumFractionDigits: 1 },
                  )}
                  ٪
                </p>
              </article>
              <article className="admin-kpi">
                <p className="admin-kpi__label">پیشرفت ذخیره‌شده</p>
                <p className="admin-kpi__value">
                  {overview.progress.completed.toLocaleString("fa-IR")} /{" "}
                  {overview.progress.rows.toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi">
                <p className="admin-kpi__label">بازبینی رسانه</p>
                <p className="admin-kpi__value">
                  {overview.pipeline.readyForReview.toLocaleString("fa-IR")}
                </p>
                <p className="admin-kpi__hint">READY_FOR_REVIEW</p>
              </article>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="vod-queue">
            <h2 id="vod-queue">صف ترنسکود (BullMQ)</h2>
            {!overview.queue.available ? (
              <Notice tone="warning" title="صف در دسترس نیست">
                Redis/BullMQ introspection ناموفق بود — وضعیت از DB جاب‌ها را هم
                ببینید.
              </Notice>
            ) : (
              <div className="admin-kpis__grid">
                {(
                  [
                    ["waiting", overview.queue.waiting],
                    ["active", overview.queue.active],
                    ["delayed", overview.queue.delayed],
                    ["failed", overview.queue.failed],
                    ["completed", overview.queue.completed],
                  ] as const
                ).map(([k, v]) => (
                  <article key={k} className="admin-kpi">
                    <p className="admin-kpi__label">{k}</p>
                    <p className="admin-kpi__value">
                      {v.toLocaleString("fa-IR")}
                    </p>
                  </article>
                ))}
              </div>
            )}
            {overview.pipeline.stuckRunning.length > 0 ? (
              <Notice tone="warning" title="جاب‌های RUNNING طولانی">
                {overview.pipeline.stuckRunning.length.toLocaleString("fa-IR")}{" "}
                جاب بیش از ۴۵ دقیقه RUNNING است.
              </Notice>
            ) : null}
          </section>

          <section className="admin-panel" aria-labelledby="vod-providers">
            <h2 id="vod-providers">ارائه‌دهنده پخش درس‌ها</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>تعداد</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.lessonsByProvider.map((row) => (
                    <tr key={row.provider}>
                      <td>
                        <code>{row.provider}</code>
                      </td>
                      <td>{row.count.toLocaleString("fa-IR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="vod-jobs">
            <h2 id="vod-jobs">جاب‌های اخیر / ناموفق</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>وضعیت</th>
                    <th>Asset</th>
                    <th>تلاش</th>
                    <th>خطا</th>
                    <th>به‌روز</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview.pipeline.failedJobs.length
                    ? overview.pipeline.failedJobs
                    : overview.pipeline.recentJobs
                  ).map((job) => (
                    <tr key={String(job.id)}>
                      <td>
                        <Badge
                          status={
                            job.status === "FAILED" ? "failure" : "information"
                          }
                        >
                          {String(job.status)}
                        </Badge>
                      </td>
                      <td>
                        <code>{String(job.videoAssetId).slice(0, 12)}…</code>
                      </td>
                      <td>{Number(job.attempts ?? 0).toLocaleString("fa-IR")}</td>
                      <td className="admin-table__muted">
                        {String(job.lastError ?? "—").slice(0, 80)}
                      </td>
                      <td>
                        {job.updatedAt
                          ? formatDateFa(String(job.updatedAt))
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="vod-events">
            <h2 id="vod-events">کاوشگر رویدادهای عملیاتی</h2>
            <Notice tone="information" title="حریم خصوصی">
              توکن نشست، کلید AES، مسیر master و IP خام در این جدول نیست. شناسه‌ها
              مات هستند.
            </Notice>
            <form className="admin-filters" method="get" action="/admin/vod-ops">
              {sp.course ? (
                <input type="hidden" name="course" value={sp.course} />
              ) : null}
              <label className="admin-filters__field">
                <span>دسته</span>
                <select name="category" defaultValue={sp.category ?? ""}>
                  <option value="">همه</option>
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-filters__field">
                <span>نتیجه</span>
                <select name="outcome" defaultValue={sp.outcome ?? ""}>
                  <option value="">همه</option>
                  {EVENT_OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-filters__field">
                <span>حد</span>
                <select name="limit" defaultValue={sp.limit ?? "40"}>
                  <option value="20">۲۰</option>
                  <option value="40">۴۰</option>
                  <option value="100">۱۰۰</option>
                </select>
              </label>
              <button type="submit" className="admin-range__submit">
                اعمال فیلتر
              </button>
              {(sp.category || sp.outcome || sp.cursor) && (
                <Link
                  href={vodOpsEventsHref({ course: sp.course })}
                  className="admin-range__submit"
                >
                  پاک‌سازی فیلتر
                </Link>
              )}
            </form>
            {!events || events.items.length === 0 ? (
              <Notice tone="information" title="خالی">
                هنوز رویداد عملیاتی نمونه‌برداری‌شده‌ای ثبت نشده. پس از ترافیک پخش
                ظاهر می‌شود.
              </Notice>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>زمان</th>
                        <th>دسته</th>
                        <th>رویداد</th>
                        <th>نتیجه</th>
                        <th>HTTP</th>
                        <th>پیام</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.items.map((row) => (
                        <tr key={String(row.id)}>
                          <td>{formatDateFa(String(row.createdAt))}</td>
                          <td>
                            <code>{String(row.category)}</code>
                          </td>
                          <td>
                            <code>{String(row.eventName)}</code>
                          </td>
                          <td>
                            <Badge
                              status={
                                row.outcome === "SUCCESS"
                                  ? "success"
                                  : row.outcome === "DENIED"
                                    ? "information"
                                    : "failure"
                              }
                            >
                              {String(row.outcome)}
                            </Badge>
                          </td>
                          <td>
                            {row.httpStatus != null
                              ? String(row.httpStatus)
                              : "—"}
                          </td>
                          <td className="admin-table__muted">
                            {String(row.message ?? "—").slice(0, 80)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {events.nextCursor ? (
                  <p className="admin-page__meta">
                    <Link
                      href={vodOpsEventsHref({
                        course: sp.course,
                        category: sp.category,
                        outcome: sp.outcome,
                        severity: sp.severity,
                        limit: sp.limit ?? "40",
                        cursor: String(events.nextCursor),
                      })}
                      className="admin-range__submit"
                    >
                      صفحه بعد
                    </Link>
                  </p>
                ) : null}
              </>
            )}
          </section>

          <section className="admin-panel" aria-labelledby="vod-course-diag">
            <h2 id="vod-course-diag">تشخیص دوره</h2>
            <p className="admin-page__subtitle">
              برای جزئیات درس‌ها:{" "}
              <code>/admin/vod-ops?course=slug</code> یا API{" "}
              <code>/admin/vod-ops/courses/:slug</code>
            </p>
            {sp.course ? (
              <CourseDiagLink slug={sp.course} />
            ) : (
              <Notice tone="information" title="راهنما">
                اسلاگ دوره رایگان نمونه:{" "}
                <Link href="/admin/vod-ops?course=git-daily">git-daily</Link>
              </Notice>
            )}
          </section>

          <Notice tone="information" title="محدودیت‌های Development">
            MinIO فعال نیست. سگمنت‌های HLS موفق فقط شمارنده Redis می‌گیرند (بدون
            ردیف DB). تله‌متری هرگز مسیر پخش را مسدود نمی‌کند. Production / Nginx /
            DNS در این فاز لمس نشده‌اند.
          </Notice>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}

async function CourseDiagLink({ slug }: { slug: string }) {
  const { fetchAdminVodOpsCourse } = await import("../../../lib/admin");
  const data = await fetchAdminVodOpsCourse(slug);
  if (!data) {
    return (
      <Notice tone="error" title="خطا">
        تشخیص دوره «{slug}» دریافت نشد.
      </Notice>
    );
  }
  const course = data.course as {
    title?: string;
    offerKind?: string;
    publicationStatus?: string;
    enrollments?: number;
    paidOrders?: number;
  };
  const lessons = (data.lessons as Array<Record<string, unknown>>) ?? [];
  return (
    <div className="admin-table-wrap">
      <p>
        <strong>{course.title}</strong> · {course.offerKind} ·{" "}
        {course.publicationStatus} · ثبت‌نام{" "}
        {Number(course.enrollments ?? 0).toLocaleString("fa-IR")} · سفارش PAID{" "}
        {Number(course.paidOrders ?? 0).toLocaleString("fa-IR")}
      </p>
      <table className="admin-table">
        <thead>
          <tr>
            <th>درس</th>
            <th>Provider</th>
            <th>وضعیت انتشار</th>
            <th>دارایی</th>
            <th>قابلیت پخش</th>
          </tr>
        </thead>
        <tbody>
          {lessons.map((l) => (
            <tr key={String(l.id)}>
              <td>{String(l.title)}</td>
              <td>
                <code>{String(l.playbackProvider)}</code>
              </td>
              <td>{String(l.reviewStatus)}</td>
              <td>{String(l.assetStatus ?? "—")}</td>
              <td>
                <code>{String(l.playbackAvailability)}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
