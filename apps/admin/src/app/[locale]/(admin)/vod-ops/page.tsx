import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  DxcDataTable,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcButton,
  DxcLink,
} from "@/components/dxc/page-kit";
import {
  fetchAdminVodOpsEvents,
  fetchAdminVodOpsOverview,
  formatDateFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

const STATUS_LABEL: Record<string, string> = {
  healthy: "سالم",
  degraded: "کاهش‌یافته",
  unavailable: "در دسترس نیست",
  unknown: "نامشخص",
};

const STATUS_COLOR: Record<string, "success" | "warning" | "error" | "info"> = {
  healthy: "success",
  degraded: "warning",
  unavailable: "error",
  unknown: "info",
};

type VodOpsSearch = {
  course?: string;
  category?: string;
  outcome?: string;
  limit?: string;
  cursor?: string;
};

function buildEventsQuery(sp: VodOpsSearch): string {
  const qs = new URLSearchParams();
  const limit = Math.min(Math.max(Number(sp.limit ?? 40) || 40, 1), 100);
  qs.set("limit", String(limit));
  if (sp.category) qs.set("category", sp.category);
  if (sp.outcome) qs.set("outcome", sp.outcome);
  if (sp.cursor) qs.set("cursor", sp.cursor);
  return `?${qs.toString()}`;
}

export default async function VodOpsPage({
  searchParams,
}: {
  searchParams?: Promise<VodOpsSearch>;
}) {
  await requireAdminPage("/vod-ops");
  const sp = (await searchParams) ?? {};
  const [overview, events] = await Promise.all([
    fetchAdminVodOpsOverview(),
    fetchAdminVodOpsEvents(buildEventsQuery(sp)),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="ویدیو · DX VOD"
        title="مرکز عملیات ویدیو"
        description="داده از DB، BullMQ و تله‌متری واقعی."
        actions={
          <>
            <DxcLink href="/vod-ops/assets">
              <DxcButton size="sm" variant="outline">
                دارایی‌ها
              </DxcButton>
            </DxcLink>
            <DxcLink href="/vod-ops/jobs">
              <DxcButton size="sm" variant="outline">
                جاب‌ها
              </DxcButton>
            </DxcLink>
            <DxcLink href="/vod-migration">
              <DxcButton size="sm" variant="outline">
                مهاجرت
              </DxcButton>
            </DxcLink>
            <DxcLink href="/spotplayer">
              <DxcButton size="sm" variant="outline">
                SpotPlayer
              </DxcButton>
            </DxcLink>
          </>
        }
      />

      {!overview ? (
        <DxcErrorState title="خطا" description="دریافت نمای VOD ممکن نشد." />
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-500">
            به‌روز: {formatDateFa(overview.generatedAt)} · نشست فعال:{" "}
            {overview.playback.activeSessions.toLocaleString("fa-IR")}
          </p>

          <DxcMetricGrid>
            {overview.components.map((c) => (
              <DxcMetricCard
                key={c.id}
                label={c.label}
                value={
                  <Badge
                    color={STATUS_COLOR[c.status] ?? "info"}
                    variant="light"
                  >
                    {STATUS_LABEL[c.status] ?? c.status}
                  </Badge>
                }
                hint={c.detail}
              />
            ))}
          </DxcMetricGrid>

          <DxcMetricGrid>
            <DxcMetricCard
              label="پخش موفق (۱س)"
              value={overview.playback.success1h.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="رد/خطا (۱س)"
              value={(
                overview.playback.denied1h + overview.playback.fail1h
              ).toLocaleString("fa-IR")}
              hint={`نرخ خطا: ${(overview.playback.failureRate1h * 100).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪`}
            />
            <DxcMetricCard
              label="پیشرفت"
              value={`${overview.progress.completed.toLocaleString("fa-IR")} / ${overview.progress.rows.toLocaleString("fa-IR")}`}
            />
            <DxcMetricCard
              label="READY_FOR_REVIEW"
              value={overview.pipeline.readyForReview.toLocaleString("fa-IR")}
            />
          </DxcMetricGrid>

          <DxcPanel title="صف ترنسکود" className="mb-6">
            {overview.queue.available ? (
              <DxcMetricGrid>
                {(
                  [
                    ["waiting", overview.queue.waiting],
                    ["active", overview.queue.active],
                    ["failed", overview.queue.failed],
                    ["completed", overview.queue.completed],
                  ] as const
                ).map(([k, v]) => (
                  <DxcMetricCard
                    key={k}
                    label={k}
                    value={v.toLocaleString("fa-IR")}
                  />
                ))}
              </DxcMetricGrid>
            ) : (
              <p className="text-sm text-gray-500">صف BullMQ در دسترس نیست.</p>
            )}
          </DxcPanel>

          <DxcPanel title="رویدادهای عملیاتی" className="mb-6">
            <DxcFilterBar>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">دسته</span>
                <select
                  name="category"
                  defaultValue={sp.category ?? ""}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="">همه</option>
                  {[
                    "playback",
                    "progress",
                    "session",
                    "worker",
                    "storage",
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">نتیجه</span>
                <select
                  name="outcome"
                  defaultValue={sp.outcome ?? ""}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="">همه</option>
                  {["SUCCESS", "FAILURE", "DENIED", "ERROR"].map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
            </DxcFilterBar>
            {!events?.items?.length ? (
              <p className="text-sm text-gray-500">رویدادی ثبت نشده است.</p>
            ) : (
              <DxcDataTable
                headers={["زمان", "دسته", "رویداد", "نتیجه", "پیام"]}
              >
                {events.items.map((row) => (
                  <DxcRow
                    key={String(row.id)}
                    cells={[
                      formatDateFa(String(row.createdAt)),
                      String(row.category),
                      String(row.eventName),
                      String(row.outcome),
                      String(row.message ?? "—").slice(0, 60),
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          {sp.course ? (
            <CourseDiag slug={sp.course} />
          ) : (
            <p className="text-sm text-gray-500">
              تشخیص دوره:{" "}
              <Link href="/vod-ops?course=git-daily" className="text-brand-500">
                git-daily
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}

async function CourseDiag({ slug }: { slug: string }) {
  const { fetchAdminVodOpsCourse } = await import("@/lib/admin");
  const data = await fetchAdminVodOpsCourse(slug);
  if (!data) {
    return <DxcErrorState title="خطا" description={`دوره ${slug} یافت نشد.`} />;
  }
  const course = data.course as { title?: string };
  const lessons = (data.lessons as Array<Record<string, unknown>>) ?? [];
  return (
    <DxcPanel title={`تشخیص: ${course.title ?? slug}`}>
      <DxcDataTable
        headers={["درس", "Provider", "دارایی", "پخش"]}
      >
        {lessons.map((l) => (
          <DxcRow
            key={String(l.id)}
            cells={[
              String(l.title),
              <code key="p" dir="ltr">
                {String(l.playbackProvider)}
              </code>,
              String(l.assetStatus ?? "—"),
              String(l.playbackAvailability),
            ]}
          />
        ))}
      </DxcDataTable>
    </DxcPanel>
  );
}