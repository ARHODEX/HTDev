import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminSectionHeader,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../../components/admin/control/data-table";
import { ContentAutomationRunForm } from "../../../../components/admin/content-automation-run-form";
import {
  fetchContentAutomationKeywords,
  fetchContentAutomationStatus,
  formatDateFa,
} from "../../../../lib/admin";

type RunRow = {
  id: string;
  status: string;
  articleId?: string | null;
  articleSlug: string | null;
  published: boolean;
  model: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  keyword: { key: string; keyword: string; cluster: string };
};

type KeywordRow = {
  id: string;
  key: string;
  keyword: string;
  cluster: string;
  priority: number;
  suggestedSlug: string;
  status: string;
  lastUsedAt: string | null;
};

function runStatusTone(
  status: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  switch (status) {
    case "PUBLISHED":
      return "ok";
    case "FAILED":
      return "critical";
    case "RUNNING":
    case "PENDING":
      return "attention";
    case "SKIPPED":
      return "unavailable";
    default:
      return "unknown";
  }
}

const runColumns: DataTableColumn<RunRow>[] = [
  {
    id: "keyword",
    header: "کیورد",
    cell: (run) => (
      <div>
        <div>{run.keyword.keyword}</div>
        <div className="dxc-table__muted" dir="ltr">
          {run.keyword.cluster} · {run.keyword.key}
        </div>
      </div>
    ),
  },
  {
    id: "status",
    header: "وضعیت اجرا",
    cell: (run) => (
      <div>
        <AdminStatusIndicator
          status={runStatusTone(run.status)}
          label={run.status}
        />
        {run.error ? (
          <div className="dxc-table__muted">{run.error}</div>
        ) : null}
      </div>
    ),
  },
  {
    id: "article",
    header: "مقاله",
    cell: (run) =>
      run.articleSlug ? (
        <div className="dxc-row-actions">
          <Link
            href={`/journal/${run.articleSlug}`}
            className="dxc-row-actions__btn"
            target="_blank"
            rel="noreferrer"
          >
            /journal/{run.articleSlug}
          </Link>
          {run.articleId ? (
            <Link
              href={`/admin/journal/${run.articleId}`}
              className="dxc-row-actions__btn"
            >
              ویرایش
            </Link>
          ) : null}
        </div>
      ) : (
        "—"
      ),
  },
  {
    id: "published",
    header: "انتشار",
    cell: (run) => (run.published ? "منتشر شده" : "پیش‌نویس / منتشر نشده"),
  },
  {
    id: "time",
    header: "زمان",
    cell: (run) => formatDateFa(run.finishedAt ?? run.createdAt),
  },
];

const keywordColumns: DataTableColumn<KeywordRow>[] = [
  {
    id: "keyword",
    header: "کیورد",
    cell: (kw) => (
      <div>
        <div>{kw.keyword}</div>
        <div className="dxc-table__muted" dir="ltr">
          {kw.cluster} · {kw.suggestedSlug}
        </div>
      </div>
    ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (kw) => (
      <AdminStatusIndicator
        status={kw.status === "ACTIVE" ? "ok" : "unavailable"}
        label={kw.status}
      />
    ),
  },
  {
    id: "priority",
    header: "اولویت",
    cell: (kw) => kw.priority.toLocaleString("fa-IR"),
  },
  {
    id: "lastUsed",
    header: "آخرین استفاده",
    cell: (kw) => (kw.lastUsedAt ? formatDateFa(kw.lastUsedAt) : "هنوز نه"),
  },
];

export default async function AdminJournalAutomationPage() {
  await requireAdminPage("/admin/journal/automation");
  const [status, keywords] = await Promise.all([
    fetchContentAutomationStatus(),
    fetchContentAutomationKeywords(),
  ]);

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-content-auto-heading">
      <AdminPageHeader
        eyebrow="انتشار · اتوماسیون"
        title="مرکز کنترل اتوماسیون محتوا"
        description="وضعیت واقعی صف و اجراها از پایگاه داده. تولید انبوه بدون تأیید صریح انجام نمی‌شود."
        actions={
          <Link href="/admin/journal" className="dxc-row-actions__btn">
            بازگشت به مقالات
          </Link>
        }
      />

      {!status ? (
        <AdminErrorState
          title="خطا"
          description="دریافت وضعیت اتوماسیون ممکن نشد."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
            <AdminKpiStat
              label="گردش‌کار"
              value={status.enabled ? "فعال" : "خاموش"}
              tone={status.enabled ? "success" : "warning"}
            />
            <AdminKpiStat
              label="سقف هفتگی"
              value={status.weeklyLimit.toLocaleString("fa-IR")}
            />
            <AdminKpiStat
              label="OpenAI"
              value={status.aiConfigured ? "آماده" : "Fallback"}
              tone={status.aiConfigured ? "cobalt" : "warning"}
            />
            <AdminKpiStat label="Cron" value={status.cron} hint="نیاز به ری‌استارت برای تغییر زمان‌بندی" />
            <AdminKpiStat
              label="در صف / در حال اجرا"
              value={`${(status.runCounts?.pending ?? 0).toLocaleString("fa-IR")} / ${(status.runCounts?.running ?? 0).toLocaleString("fa-IR")}`}
              tone="cyan"
            />
            <AdminKpiStat
              label="موفق / ناموفق"
              value={`${(status.runCounts?.succeeded ?? 0).toLocaleString("fa-IR")} / ${(status.runCounts?.failed ?? 0).toLocaleString("fa-IR")}`}
            />
          </div>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader
              title="پیکربندی عملیاتی"
              description={`انتشار خودکار: ${status.autoPublish ? "روشن" : "خاموش"} · کیورد فعال: ${status.activeKeywords.toLocaleString("fa-IR")} · منبع: ${status.enabledSources.toLocaleString("fa-IR")}`}
            />
            <p className="dxc-page-desc">
              {status.aiConfigured
                ? "مقالات با مدل پیکربندی‌شده نوشته می‌شوند."
                : "تا وقتی OPENAI_API_KEY یا کلید ادمین تنظیم نشود، نسخهٔ editorial fallback استفاده می‌شود."}{" "}
              آخرین اجرا:{" "}
              {status.lastExecutionAt
                ? `${formatDateFa(status.lastExecutionAt)} (${status.lastExecutionStatus ?? "UNKNOWN"})`
                : "هنوز ثبت نشده"}
              .
            </p>
            <ContentAutomationRunForm />
          </AdminSurface>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader title="اجراهای اخیر" />
            <AdminDataTable
              columns={runColumns}
              rows={status.recentRuns}
              caption="اجراهای اتوماسیون"
              empty={
                <AdminEmptyState
                  title="اجرایی ثبت نشده"
                  description="از دکمهٔ «اجرای الآن» با تأیید صریح استفاده کنید. تست‌ها نباید درخواست پولی واقعی بزنند."
                />
              }
            />
          </AdminSurface>
        </>
      )}

      <AdminSurface>
        <AdminSectionHeader title="بانک کیورد" />
        {!keywords ? (
          <AdminErrorState
            title="خطا"
            description="دریافت کیوردها ممکن نشد."
          />
        ) : (
          <AdminDataTable
            columns={keywordColumns}
            rows={keywords as KeywordRow[]}
            caption="کیوردهای اتوماسیون"
            empty={
              <AdminEmptyState
                title="کیوردی نیست"
                description="بانک کیورد خالی است."
              />
            }
          />
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
