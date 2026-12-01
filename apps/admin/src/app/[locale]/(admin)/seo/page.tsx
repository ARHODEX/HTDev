import { copy } from "@/i18n/copy";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  fetchAdminSecuritySummary,
  fetchAdminSeoAiStatus,
  fetchAdminSeoContentAudit,
  fetchAdminSeoGoogleStatus,
  fetchAdminSeoOverview,
} from "@/lib/admin";
import { publicWebUrl } from "@/lib/site-url";
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SeoCenterPage() {
  const locale = await getLocale();

  await requireAdminPage("/seo");
  const t = await getTranslations("ops");
  const [overview, audit, ai, security, google] = await Promise.all([
    fetchAdminSeoOverview(),
    fetchAdminSeoContentAudit(),
    fetchAdminSeoAiStatus(),
    fetchAdminSecuritySummary(),
    fetchAdminSeoGoogleStatus(),
  ]);

  const web = publicWebUrl();
  const rows = [
    ...(audit?.courses ?? []).map((r) => ({ ...r, kind: copy(locale, "m053abf8d2b90") })),
    ...(audit?.articles ?? []).map((r) => ({ ...r, kind: copy(locale, "m00dd211644fd") })),
  ].sort((a, b) => a.score - b.score);

  return (
    <div>
      <DxcPageHeader
        eyebrow="SEO"
        title={t("seoTitle")}
        description={t("seoDescription")}
        actions={
          <div className="flex gap-2">
            <Link href="/seo/google">
              <Button size="sm" variant="outline" type="button">
                Google
              </Button>
            </Link>
            <Link href="/journal">
              <Button size="sm" variant="outline" type="button">
                {copy(locale, "md41e0bc0a701")}</Button>
            </Link>
          </div>
        }
      />

      {!overview ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m45e187616f39")} />
      ) : (
        <DxcMetricGrid>
          <DxcMetricCard
            label={copy(locale, "m8ef1b60cca3a")}
            value={overview.coursesMissingMeta.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
          />
          <DxcMetricCard
            label={copy(locale, "m16c9c01f09e5")}
            value={overview.articlesMissingMeta.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
          />
          <DxcMetricCard
            label={copy(locale, "mbff1748dba41")}
            value={overview.publishedNoIndex.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
          />
          <DxcMetricCard
            label={copy(locale, "m87a4f7634805")}
            value={ai?.configured ? copy(locale, "m6f637966671d") : copy(locale, "md6bbf395b290")}
          />
        </DxcMetricGrid>
      )}

      <DxcPanel title={copy(locale, "mec3d6a9dd62f")} className="mb-6">
        <ul className="space-y-2 text-sm text-ink">
          <li>
            Sitemap:{" "}
            <a
              href={`${web}${overview?.sitemapPath ?? "/sitemap.xml"}`}
              className="text-brand-500"
            >
              {overview?.sitemapPath ?? "/sitemap.xml"}
            </a>
          </li>
          <li>
            Robots:{" "}
            <a
              href={`${web}${overview?.robotsPath ?? "/robots.txt"}`}
              className="text-brand-500"
            >
              {overview?.robotsPath ?? "/robots.txt"}
            </a>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            Google:{" "}
            <DxcStatusChip
              status={
                google?.connected
                  ? "ok"
                  : google?.credentialsPresent
                    ? "attention"
                    : "unavailable"
              }
              label={google?.code ?? "UNKNOWN"}
            />
            {google?.message ?? "—"}
          </li>
        </ul>
      </DxcPanel>

      <DxcPanel title={copy(locale, "m202396c03392")} className="mb-6">
        {rows.length === 0 ? (
          <DxcEmptyState title={copy(locale, "ma79de9938fea")} />
        ) : (
          <DxcDataTable headers={[copy(locale, "m1a9bdb20dee4"), copy(locale, "md2e35a1f2c99"), copy(locale, "m96cd574175c6"), copy(locale, "m1ffaead6fd91")]}>
            {rows.slice(0, 25).map((row) => (
              <DxcRow
                key={`${row.kind}-${row.id}`}
                cells={[
                  row.title,
                  row.kind,
                  row.score.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                  row.critical.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>

      <DxcPanel title={copy(locale, "md3a12c182e00")}>
        {!security || Object.keys(security.counts).length === 0 ? (
          <DxcEmptyState title={copy(locale, "m9ea37c987393")} />
        ) : (
          <ul className="space-y-1 text-sm text-ink">
            {Object.entries(security.counts).map(([type, count]) => (
              <li key={type}>
                {type}: {count.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
              </li>
            ))}
          </ul>
        )}
      </DxcPanel>
    </div>
  );
}