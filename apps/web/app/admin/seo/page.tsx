import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../lib/auth-constants";

async function adminGet<T>(path: string): Promise<T | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type AuditRow = {
  id: string;
  title: string;
  slug: string;
  href: string;
  score: number;
  critical: number;
  kind: "course" | "article";
};

export default async function SeoCenterPage() {
  await requireAdminPage("/admin/seo");
  const [overview, audit, ai, security, google] = await Promise.all([
    adminGet<{
      courses: number;
      articles: number;
      coursesMissingMeta: number;
      articlesMissingMeta: number;
      publishedNoIndex: number;
      sitemapPath: string;
      robotsPath: string;
    }>("/admin/seo/overview"),
    adminGet<{
      courses: Array<{
        id: string;
        title: string;
        slug: string;
        href: string;
        score: number;
        critical: number;
      }>;
      articles: Array<{
        id: string;
        title: string;
        slug: string;
        href: string;
        score: number;
        critical: number;
      }>;
    }>("/admin/seo/content-audit"),
    adminGet<{ configured: boolean; provider: string }>("/admin/seo/ai-status"),
    adminGet<{ days: number; counts: Record<string, number> }>(
      "/admin/security/summary",
    ),
    adminGet<{
      code: string;
      message: string;
      credentialsPresent: boolean;
      connected: boolean;
    }>("/admin/seo/google/status"),
  ]);

  const rows: AuditRow[] = [
    ...(audit?.courses ?? []).map((r) => ({ ...r, kind: "course" as const })),
    ...(audit?.articles ?? []).map((r) => ({ ...r, kind: "article" as const })),
  ].sort((a, b) => a.score - b.score);

  const columns: DataTableColumn<AuditRow>[] = [
    {
      id: "title",
      header: "محتوا",
      cell: (row) => (
        <div>
          <Link href={row.href} className="dxc-table__primary">
            {row.title}
          </Link>
          <div className="dxc-table__muted">
            {row.kind === "course" ? "دوره" : "مقاله"} · {row.slug}
          </div>
        </div>
      ),
    },
    {
      id: "score",
      header: "امتیاز بررسی",
      cell: (row) => (
        <AdminStatusIndicator
          status={
            row.critical > 0
              ? "critical"
              : row.score < 70
                ? "attention"
                : "ok"
          }
          label={row.score.toLocaleString("fa-IR")}
        />
      ),
    },
    {
      id: "critical",
      header: "بحرانی",
      cell: (row) => row.critical.toLocaleString("fa-IR"),
    },
  ];

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-seo-heading">
      <AdminPageHeader
        eyebrow="سئو · Wave 6"
        title="مرکز عملیات سئو"
        description="بررسی‌های قابل توضیح روی متای دوره و مقاله. امتیاز رتبه‌بندی گوگل تضمین نمی‌شود و دادهٔ Analytics فقط پس از اتصال واقعی نمایش داده می‌شود."
        actions={
          <>
            <Link href="/admin/seo/google" className="dxc-row-actions__btn">
              Google
            </Link>
            <Link href="/admin/journal" className="dxc-row-actions__btn">
              مقالات
            </Link>
          </>
        }
      />

      {!overview ? (
        <AdminErrorState
          title="خطا"
          description="دریافت نمای کلی سئو ممکن نشد."
        />
      ) : (
        <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
          <AdminKpiStat
            label="دوره بدون متای کامل"
            value={overview.coursesMissingMeta.toLocaleString("fa-IR")}
            tone="warning"
          />
          <AdminKpiStat
            label="مقاله بدون متای کامل"
            value={overview.articlesMissingMeta.toLocaleString("fa-IR")}
            tone="warning"
          />
          <AdminKpiStat
            label="منتشر + noIndex"
            value={overview.publishedNoIndex.toLocaleString("fa-IR")}
            tone="danger"
          />
          <AdminKpiStat
            label="دستیار AI"
            value={ai?.configured ? "فعال" : "بدون کلید"}
            tone={ai?.configured ? "success" : "warning"}
          />
        </div>
      )}

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader title="فنی و ایندکس" />
        <ul className="dxc-page-desc">
          <li>
            Sitemap:{" "}
            <Link href={overview?.sitemapPath ?? "/sitemap.xml"}>
              {overview?.sitemapPath ?? "/sitemap.xml"}
            </Link>
          </li>
          <li>
            Robots:{" "}
            <Link href={overview?.robotsPath ?? "/robots.txt"}>
              {overview?.robotsPath ?? "/robots.txt"}
            </Link>
          </li>
          <li>
            Google:{" "}
            <AdminStatusIndicator
              status={
                google?.connected
                  ? "ok"
                  : google?.credentialsPresent
                    ? "attention"
                    : "unavailable"
              }
              label={google?.code ?? "UNKNOWN"}
            />{" "}
            — {google?.message ?? "وضعیت نامشخص"} —{" "}
            <Link href="/admin/seo/google">صفحه اتصال</Link>
          </li>
          <li>
            یکپارچه‌سازی‌ها: <Link href="/admin/integrations">تنظیم کلیدها</Link>
          </li>
        </ul>
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader
          title="محتوای نیازمند توجه"
          description="امتیاز از بررسی‌های داخلی (متا، توضیح، noIndex و …) محاسبه می‌شود — نه رتبهٔ واقعی SERP."
        />
        <AdminDataTable
          columns={columns}
          rows={rows.slice(0, 25)}
          caption="ممیزی محتوا"
          empty={
            <AdminEmptyState
              title="موردی نیست"
              description="ممیزی محتوا خالی است یا API در دسترس نبود."
            />
          }
        />
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader title="امنیت (۷ روز)" />
        {Object.entries(security?.counts ?? {}).length === 0 ? (
          <AdminEmptyState
            title="رویداد مشکوکی ثبت نشده"
            description="خلاصهٔ امنیتی ۷ روز اخیر خالی است."
          />
        ) : (
          <ul className="dxc-page-desc">
            {Object.entries(security?.counts ?? {}).map(([type, count]) => (
              <li key={type}>
                {type}: {count.toLocaleString("fa-IR")}
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
