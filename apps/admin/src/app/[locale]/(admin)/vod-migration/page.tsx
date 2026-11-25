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
        eyebrow="مهاجرت VOD"
        title="کنترل مهاجرت Progressive → DX VOD"
        description="inventory واقعی از API — بدون حذف خودکار رسانه."
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              عملیات VOD
            </DxcButton>
          </DxcLink>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت inventory ناموفق بود." />
      ) : (
        <>
          <DxcMetricGrid>
            {Object.entries(data.counts)
              .slice(0, 8)
              .map(([k, v]) => (
                <DxcMetricCard
                  key={k}
                  label={k}
                  value={v.toLocaleString("fa-IR")}
                />
              ))}
          </DxcMetricGrid>

          <DxcPanel title="موجودی درس‌ها">
            <DxcFilterBar>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">اسلاگ دوره</span>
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
                  <option value="">همه</option>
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
              <DxcEmptyState title="ردیفی نیست" />
            ) : (
              <DxcDataTable
                headers={["درس", "دوره", "Provider", "Bucket", "قابل Cutover"]}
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
                      r.cutoverEligible ? "بله" : "خیر",
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
            <p className="mt-4 text-xs text-gray-500">
              دکمه‌های cutover/rollback در موج بعدی (نیاز BFF mutation).
            </p>
          </DxcPanel>
        </>
      )}
    </div>
  );
}