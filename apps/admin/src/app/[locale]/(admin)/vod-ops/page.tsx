import { copy } from "@/i18n/copy";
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
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

function STATUS_LABEL(locale: string): Record<string, string> {
  return {
  healthy: copy(locale, "mf4428304d8f2"),
  degraded: copy(locale, "m9b6bec2a10ce"),
  unavailable: copy(locale, "mf9bd89fdbbae"),
  unknown: copy(locale, "me97fd251c8fe"),
};
}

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
  const locale = await getLocale();

  await requireAdminPage("/vod-ops");
  const t = await getTranslations("ops");
  const sp = (await searchParams) ?? {};
  const [overview, events] = await Promise.all([
    fetchAdminVodOpsOverview(),
    fetchAdminVodOpsEvents(buildEventsQuery(sp)),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "ma0575c11f3a7")}
        title={t("vodTitle")}
        description={t("vodDescription")}
        actions={
          <>
            <DxcLink href="/vod-ops/assets">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "m0d3b2f94b459")}</DxcButton>
            </DxcLink>
            <DxcLink href="/vod-ops/jobs">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "mc26eb3d71b3c")}</DxcButton>
            </DxcLink>
            <DxcLink href="/vod-migration">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "md88a224a743e")}</DxcButton>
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
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m6896b64b7943")} />
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-500">
            {copy(locale, "m0134a0523908")}{formatDateFa(locale, overview.generatedAt)} {copy(locale, "m875d4ac5800c")}{" "}
            {overview.playback.activeSessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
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
                    {STATUS_LABEL(locale)[c.status] ?? c.status}
                  </Badge>
                }
                hint={c.detail}
              />
            ))}
          </DxcMetricGrid>

          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "m35e28b7ade47")}
              value={overview.playback.success1h.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m108107938103")}
              value={(
                overview.playback.denied1h + overview.playback.fail1h
              ).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
              hint={copy(locale, "mc8e9334753e7", { v0: (overview.playback.failureRate1h * 100).toLocaleString(locale === "en" ? "en-US" : "fa-IR", { maximumFractionDigits: 1 }) })}
            />
            <DxcMetricCard
              label={copy(locale, "mc663be973015")}
              value={`${overview.progress.completed.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} / ${overview.progress.rows.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}`}
            />
            <DxcMetricCard
              label="READY_FOR_REVIEW"
              value={overview.pipeline.readyForReview.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "mbeb8968f4b4d")} className="mb-6">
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
                    value={v.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                  />
                ))}
              </DxcMetricGrid>
            ) : (
              <p className="text-sm text-gray-500">{copy(locale, "m787a61fcd2fe")}</p>
            )}
          </DxcPanel>

          <DxcPanel title={copy(locale, "m84e863d8de91")} className="mb-6">
            <DxcFilterBar>
              <label className="text-sm">
                <span className="mb-1 block text-gray-500">{copy(locale, "m2af70dbe2be2")}</span>
                <select
                  name="category"
                  defaultValue={sp.category ?? ""}
                  className="dxc-native-select h-[46px] w-full rounded-[8px] border border-line bg-surface-muted px-3.5 text-sm text-ink"
                >
                  <option value="">{copy(locale, "mbf742c5a3d64")}</option>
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
                <span className="mb-1 block text-gray-500">{copy(locale, "m7daf35dff762")}</span>
                <select
                  name="outcome"
                  defaultValue={sp.outcome ?? ""}
                  className="dxc-native-select h-[46px] w-full rounded-[8px] border border-line bg-surface-muted px-3.5 text-sm text-ink"
                >
                  <option value="">{copy(locale, "mbf742c5a3d64")}</option>
                  {["SUCCESS", "FAILURE", "DENIED", "ERROR"].map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
            </DxcFilterBar>
            {!events?.items?.length ? (
              <p className="text-sm text-gray-500">{copy(locale, "m5c00fffc5e8b")}</p>
            ) : (
              <DxcDataTable
                headers={[copy(locale, "m0890e940239c"), copy(locale, "m2af70dbe2be2"), copy(locale, "m9ef7bc343f99"), copy(locale, "m7daf35dff762"), copy(locale, "m8cd47c674c43")]}
              >
                {events.items.map((row) => (
                  <DxcRow
                    key={String(row.id)}
                    cells={[
                      formatDateFa(locale, String(row.createdAt)),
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
              {copy(locale, "mf6938eec7c91")}{" "}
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
  const locale = await getLocale();

  const { fetchAdminVodOpsCourse } = await import("@/lib/admin");
  const data = await fetchAdminVodOpsCourse(slug);
  if (!data) {
    return <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m3f5c4d54e214", { v0: slug })} />;
  }
  const course = data.course as { title?: string };
  const lessons = (data.lessons as Array<Record<string, unknown>>) ?? [];
  return (
    <DxcPanel title={copy(locale, "m0480f7185b19", { v0: course.title ?? slug })}>
      <DxcDataTable
        headers={[copy(locale, "medc05b12eab0"), "Provider", copy(locale, "mb270a94612bb"), copy(locale, "md83169b1f407")]}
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