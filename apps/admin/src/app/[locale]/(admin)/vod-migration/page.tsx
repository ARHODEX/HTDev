import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  DxcDataTable,
  DxcErrorState,
  DxcEmptyState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcButton,
  DxcLink,
} from "@/components/dxc/page-kit";
import { fetchAdminVodMigrationInventory } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{ courseSlug?: string; bucket?: string }>;

function bucketColor(bucket: string): "success" | "warning" | "error" | "info" {
  if (bucket === "dx_vod_live") return "success";
  if (bucket === "blocked_missing_source" || bucket === "blocked_seed_stub") {
    return "error";
  }
  if (bucket.includes("eligible") || bucket.includes("pending")) return "warning";
  return "info";
}

export default async function VodMigrationPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/vod-migration");
  const sp = await searchParams;
  const courseSlug = sp.courseSlug?.trim() || undefined;
  const bucketFilter = sp.bucket?.trim() || undefined;
  const data = await fetchAdminVodMigrationInventory({ courseSlug });
  const rows = (data?.lessons ?? []).filter((r) =>
    bucketFilter ? r.bucket === bucketFilter : true,
  );

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "m342dc26e4960")}
        title={copy(locale, "m103acac579ba")}
        description={copy(locale, "m82d1e0f11ad2")}
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              {copy(locale, "mda785ec2fd88")}</DxcButton>
          </DxcLink>
        }
      />

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "mbcd1a11b72d8")} />
      ) : (
        <>
          <DxcMetricGrid>
            {Object.entries(data.counts)
              .slice(0, 8)
              .map(([k, v]) => (
                <DxcMetricCard
                  key={k}
                  label={k}
                  value={v.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                />
              ))}
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "m198a6222507f")}>
            <DxcFilterBar>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">{copy(locale, "m8e71182c17cc")}</span>
                <input
                  name="courseSlug"
                  defaultValue={courseSlug ?? ""}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">Bucket</span>
                <select
                  name="bucket"
                  defaultValue={bucketFilter ?? ""}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="">{copy(locale, "mbf742c5a3d64")}</option>
                  <option value="eligible_progressive">eligible_progressive</option>
                  <option value="dx_vod_live">dx_vod_live</option>
                  <option value="spotplayer">spotplayer</option>
                  <option value="blocked_missing_source">
                    blocked_missing_source
                  </option>
                </select>
              </label>
            </DxcFilterBar>

            {rows.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m1cf58c4c417f")} />
            ) : (
              <DxcDataTable
                headers={[copy(locale, "medc05b12eab0"), copy(locale, "m053abf8d2b90"), "Provider", "Bucket", copy(locale, "m59bf2af1802a")]}
              >
                {rows.map((r) => (
                  <DxcRow
                    key={r.lessonId}
                    cells={[
                      r.title,
                      <div key="c">
                        <Link href={`/courses/${r.courseId}`}>
                          {r.courseTitle}
                        </Link>
                        <div className="text-xs text-gray-500">
                          {r.courseSlug}
                        </div>
                      </div>,
                      <code key="p" dir="ltr">
                        {r.playbackProvider}
                      </code>,
                      <Badge
                        key="b"
                        variant="light"
                        color={bucketColor(r.bucket)}
                      >
                        {r.bucket}
                      </Badge>,
                      r.cutoverEligible ? copy(locale, "mafcb410b5cc2") : copy(locale, "ma7b8355e452b"),
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
            <p className="mt-4 text-xs text-gray-500">
              {copy(locale, "mc89145714959")}</p>
          </DxcPanel>
        </>
      )}
    </div>
  );
}