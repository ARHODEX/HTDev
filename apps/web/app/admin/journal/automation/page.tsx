import Link from "next/link";
import { Badge, Button, Notice } from "@zharfa/ui";
import {
  fetchContentAutomationKeywords,
  fetchContentAutomationStatus,
  formatDateFa,
} from "../../../../lib/admin";
import { ContentAutomationRunForm } from "../../../../components/admin/content-automation-run-form";

export default async function AdminJournalAutomationPage() {
  const [status, keywords] = await Promise.all([
    fetchContentAutomationStatus(),
    fetchContentAutomationKeywords(),
  ]);

  return (
    <section className="admin-page" aria-labelledby="admin-content-auto-heading">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">انتشار</p>
          <h1 id="admin-content-auto-heading" className="admin-page__title">
            اتوماسیون هفتگی مقالات
          </h1>
          <p className="admin-page__subtitle">
            تا ۳ مقاله در هفته از بانک کیورد پایتون / فلاتر / امنیت؛ با QA و
            انتشار خودکار.
          </p>
        </div>
        <Button href="/admin/journal" variant="secondary">
          بازگشت به مقالات
        </Button>
      </header>

      {!status ? (
        <Notice tone="error" title="خطا">
          دریافت وضعیت اتوماسیون ممکن نشد.
        </Notice>
      ) : (
        <>
          <div className="admin-kpis__grid" style={{ marginBottom: "1.5rem" }}>
            <div className="admin-kpi">
              <p className="admin-kpi__label">وضعیت</p>
              <p className="admin-kpi__value">
                {status.enabled ? "فعال" : "خاموش"}
              </p>
            </div>
            <div className="admin-kpi">
              <p className="admin-kpi__label">سقف هفتگی</p>
              <p className="admin-kpi__value">{status.weeklyLimit}</p>
            </div>
            <div className="admin-kpi">
              <p className="admin-kpi__label">OpenAI</p>
              <p className="admin-kpi__value">
                {status.aiConfigured ? "آماده" : "Fallback"}
              </p>
            </div>
            <div className="admin-kpi">
              <p className="admin-kpi__label">Cron</p>
              <p className="admin-kpi__value" dir="ltr" style={{ fontSize: "0.95rem" }}>
                {status.cron}
              </p>
            </div>
          </div>

          <Notice
            tone={status.aiConfigured ? "success" : "information"}
            title={status.aiConfigured ? "مدل آماده است" : "بدون کلید OpenAI"}
          >
            {status.aiConfigured
              ? "مقالات با مدل پیکربندی‌شده نوشته می‌شوند."
              : "تا وقتی OPENAI_API_KEY یا کلید ادمین تنظیم نشود، نسخهٔ editorial fallback منتشر می‌شود."}{" "}
            انتشار خودکار: {status.autoPublish ? "روشن" : "خاموش"}. کیورد فعال:{" "}
            {status.activeKeywords} — منبع: {status.enabledSources}.
          </Notice>

          <ContentAutomationRunForm />

          <h2 className="admin-page__title" style={{ fontSize: "1.15rem", marginTop: "1.5rem" }}>
            اجراهای اخیر
          </h2>
          {status.recentRuns.length === 0 ? (
            <Notice tone="information" title="خالی">
              هنوز اجرایی ثبت نشده. از دکمهٔ «اجرای الآن» استفاده کنید.
            </Notice>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>کیورد</th>
                    <th>وضعیت</th>
                    <th>مقاله</th>
                    <th>زمان</th>
                  </tr>
                </thead>
                <tbody>
                  {status.recentRuns.map((run) => (
                    <tr key={run.id}>
                      <td>
                        <div>{run.keyword.keyword}</div>
                        <div className="admin-table__muted" dir="ltr">
                          {run.keyword.cluster} · {run.keyword.key}
                        </div>
                      </td>
                      <td>
                        <Badge
                          status={
                            run.status === "PUBLISHED"
                              ? "success"
                              : run.status === "FAILED"
                                ? "failure"
                                : "information"
                          }
                        >
                          {run.status}
                        </Badge>
                        {run.error ? (
                          <div className="admin-table__muted">{run.error}</div>
                        ) : null}
                      </td>
                      <td>
                        {run.articleSlug ? (
                          <Link
                            href={`/journal/${run.articleSlug}`}
                            className="admin-table__primary"
                          >
                            /journal/{run.articleSlug}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>{formatDateFa(run.finishedAt ?? run.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h2 className="admin-page__title" style={{ fontSize: "1.15rem", marginTop: "1.5rem" }}>
        بانک کیورد
      </h2>
      {!keywords ? (
        <Notice tone="error" title="خطا">
          دریافت کیوردها ممکن نشد.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>کیورد</th>
                <th>اولویت</th>
                <th>آخرین استفاده</th>
              </tr>
            </thead>
            <tbody>
              {keywords.map((kw) => (
                <tr key={kw.id}>
                  <td>
                    <div>{kw.keyword}</div>
                    <div className="admin-table__muted" dir="ltr">
                      {kw.cluster} · {kw.suggestedSlug}
                    </div>
                  </td>
                  <td>{kw.priority}</td>
                  <td>
                    {kw.lastUsedAt ? formatDateFa(kw.lastUsedAt) : "هنوز نه"}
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
