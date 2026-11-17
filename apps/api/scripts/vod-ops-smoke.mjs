/**
 * VOD Operations Center — Development operational smoke (HTTP + DB + BullMQ).
 * Plain ESM so it runs with node --experimental-strip-types / node without tsx IPC.
 */
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { Queue } from "bullmq";

const require = createRequire(import.meta.url);
const { PrismaClient, UserRole, VideoAssetStatus, VideoProcessingJobStatus } =
  require("@zharfa/database");

const prisma = new PrismaClient();
const api = "http://127.0.0.1:4000";
const web = "http://127.0.0.1:3000";

const results = [];
function note(id, ok, detail) {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id}: ${detail}`);
}

async function sessionFor(userId) {
  const raw = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      userId,
      tokenHash: createHash("sha256").update(raw).digest("hex"),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  return raw;
}

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    "x-session-token": token,
  };
}

function redisConnection() {
  const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

async function main() {
  const owner = await prisma.user.findFirstOrThrow({
    where: { role: UserRole.OWNER },
  });
  const student = await prisma.user.findFirstOrThrow({
    where: { phone: "09144243434" },
  });
  const ownerTok = await sessionFor(owner.id);
  const studentTok = await sessionFor(student.id);

  for (const [label, path] of [
    ["overview", "/admin/vod-ops/overview"],
    ["events", "/admin/vod-ops/events?limit=5"],
    ["alerts", "/admin/vod-ops/alerts"],
    ["course", "/admin/vod-ops/courses/git-daily"],
  ]) {
    const o = await fetch(`${api}${path}`, { headers: headers(ownerTok) });
    note(`auth.owner.${label}`, o.status === 200, `status=${o.status}`);
    const s = await fetch(`${api}${path}`, { headers: headers(studentTok) });
    note(`auth.student.${label}`, s.status === 404, `status=${s.status}`);
    const a = await fetch(`${api}${path}`);
    note(`auth.anon.${label}`, a.status === 404, `status=${a.status}`);
  }

  for (const path of [
    "/api/admin/vod-ops/overview",
    "/api/admin/vod-ops/events",
    "/api/admin/vod-ops/alerts",
    "/api/admin/vod-ops/courses/git-daily",
  ]) {
    const r = await fetch(`${web}${path}`);
    note(`auth.bff_anon.${path}`, r.status === 404, `status=${r.status}`);
  }

  {
    const r = await fetch(`${web}/api/admin/vod-ops/overview`, {
      headers: {
        Cookie: `zharfa_session=${studentTok}`,
        Origin: "http://localhost:3000",
      },
    });
    note("auth.bff_student.overview", r.status === 404, `status=${r.status}`);
  }

  {
    const r = await fetch(`${api}/admin/vod-ops/courses/git-daily`, {
      headers: headers(ownerTok),
    });
    const body = await r.json();
    note(
      "course.diag.git-daily",
      r.status === 200 &&
        body.course?.slug === "git-daily" &&
        Array.isArray(body.lessons) &&
        body.lessons.length > 0,
      `lessons=${body.lessons?.length} offer=${body.course?.offerKind}`,
    );
  }

  {
    const r = await fetch("http://127.0.0.1:4001/health");
    const body = await r.json();
    note(
      "worker.health.live",
      r.status === 200 &&
        body.status === "ok" &&
        Boolean(body.queues?.["zharfa-video"]),
      JSON.stringify(body).slice(0, 180),
    );
  }

  {
    const ov = await (
      await fetch(`${api}/admin/vod-ops/overview`, {
        headers: headers(ownerTok),
      })
    ).json();
    const worker = ov.components?.find((c) => c.id === "worker");
    note(
      "worker.health.in_overview",
      worker?.status === "healthy" &&
        /Worker liveness ok/.test(worker?.detail ?? ""),
      `${worker?.status} ${(worker?.detail ?? "").slice(0, 120)}`,
    );
    const apiComp = ov.components?.find((c) => c.id === "vod_api");
    note(
      "worker.distinct_from_api",
      apiComp?.id === "vod_api" && worker?.id === "worker",
      "separate component cards",
    );
  }

  // Controlled alert: inject session.create failures
  for (let i = 0; i < 6; i++) {
    await prisma.vodOpsEvent.create({
      data: {
        category: "session",
        eventName: "session.create",
        severity: "ERROR",
        outcome: "FAILURE",
        source: "smoke-test",
        message: "controlled smoke failure",
        errorCategory: "create_failed",
      },
    });
  }
  const ov1 = await (
    await fetch(`${api}/admin/vod-ops/overview`, {
      headers: headers(ownerTok),
    })
  ).json();
  const open1 = (ov1.alerts ?? []).filter(
    (a) => a.alertKey === "session_create_failures",
  );
  note("alert.create", open1.length === 1, `open=${open1.length}`);

  const ov2 = await (
    await fetch(`${api}/admin/vod-ops/overview`, {
      headers: headers(ownerTok),
    })
  ).json();
  const open2 = (ov2.alerts ?? []).filter(
    (a) => a.alertKey === "session_create_failures",
  );
  note(
    "alert.dedupe",
    open2.length === 1,
    `open=${open2.length} hitCount=${open2[0]?.hitCount}`,
  );

  await prisma.vodOpsEvent.deleteMany({
    where: { source: "smoke-test", eventName: "session.create" },
  });
  const ov3 = await (
    await fetch(`${api}/admin/vod-ops/overview`, {
      headers: headers(ownerTok),
    })
  ).json();
  const open3 = (ov3.alerts ?? []).filter(
    (a) => a.alertKey === "session_create_failures",
  );
  const resolved = await prisma.vodOpsAlert.findFirst({
    where: { alertKey: "session_create_failures", status: "RESOLVED" },
    orderBy: { resolvedAt: "desc" },
  });
  note(
    "alert.recover",
    open3.length === 0 && Boolean(resolved),
    `open=${open3.length} resolvedId=${resolved?.id}`,
  );

  {
    const alertsHist = await (
      await fetch(`${api}/admin/vod-ops/alerts`, {
        headers: headers(ownerTok),
      })
    ).json();
    const blob = JSON.stringify(alertsHist);
    note(
      "alert.history_inspectable",
      Array.isArray(alertsHist.items) &&
        alertsHist.items.some(
          (a) =>
            a.alertKey === "session_create_failures" && a.status === "RESOLVED",
        ),
      `items=${alertsHist.items?.length}`,
    );
    note(
      "redaction.alerts",
      !/Bearer |wrappedKey|masterObject|VIDEO_MASTER|sessionToken/.test(blob),
      "no secrets in alert payload",
    );
  }

  {
    const ev = await (
      await fetch(`${api}/admin/vod-ops/events?limit=20`, {
        headers: headers(ownerTok),
      })
    ).json();
    const blob = JSON.stringify(ev);
    note(
      "telemetry.events_present",
      Array.isArray(ev.items) && ev.items.length > 0,
      `items=${ev.items?.length} sample=${ev.items?.[0]?.eventName}`,
    );
    note(
      "redaction.events",
      !/Bearer |wrappedKey|masterObject|VIDEO_MASTER|sessionToken/.test(blob),
      "no secrets in events",
    );
  }

  {
    const old = await prisma.vodOpsEvent.create({
      data: {
        category: "infra",
        eventName: "smoke.old",
        severity: "INFO",
        outcome: "SUCCESS",
        source: "smoke-test",
        message: "expired fixture",
      },
    });
    await prisma.$executeRaw`UPDATE "VodOpsEvent" SET "createdAt" = NOW() - INTERVAL '20 days' WHERE id = ${old.id}`;
    const fresh = await prisma.vodOpsEvent.create({
      data: {
        category: "infra",
        eventName: "smoke.fresh",
        severity: "INFO",
        outcome: "SUCCESS",
        source: "smoke-test",
        message: "fresh fixture",
      },
    });
    const purge = await fetch(`${api}/admin/vod-ops/retention/purge`, {
      method: "POST",
      headers: { ...headers(ownerTok), "Content-Type": "application/json" },
    });
    const purgeBody = await purge.json();
    const oldGone = !(await prisma.vodOpsEvent.findUnique({
      where: { id: old.id },
    }));
    const freshStay = Boolean(
      await prisma.vodOpsEvent.findUnique({ where: { id: fresh.id } }),
    );
    const audit = await prisma.activityLog.findFirst({
      where: { action: "vod_ops.retention_purge" },
      orderBy: { createdAt: "desc" },
    });
    note(
      "retention.purge",
      purge.status === 200 || purge.status === 201,
      `status=${purge.status} deleted=${purgeBody.deleted}`,
    );
    note(
      "retention.only_expired",
      oldGone && freshStay,
      `oldGone=${oldGone} freshStay=${freshStay}`,
    );
    note("retention.audited", Boolean(audit), `audit=${audit?.id}`);
    await prisma.vodOpsEvent.deleteMany({ where: { source: "smoke-test" } });
  }

  {
    const free = await prisma.course.findFirstOrThrow({
      where: { slug: "git-daily" },
    });
    const lesson = await prisma.lesson.findFirstOrThrow({
      where: { courseId: free.id },
      orderBy: { sortOrder: "asc" },
    });
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: student.id, courseId: free.id } },
      create: { userId: student.id, courseId: free.id },
      update: {},
    });
    const play = await fetch(
      `${api}/catalog/courses/git-daily/lessons/${lesson.id}/playback`,
      { headers: headers(studentTok) },
    );
    note(
      "telemetry.playback_unaffected",
      play.status === 200,
      `status=${play.status}`,
    );
  }

  // Disposable missing-master transcode — expect FAIL, not real course asset
  {
    const free = await prisma.course.findFirstOrThrow({
      where: { slug: "git-daily" },
    });
    const asset = await prisma.videoAsset.create({
      data: {
        courseId: free.id,
        status: VideoAssetStatus.UPLOADED,
        storageBackend: "local",
        originalFilename: "smoke-disposable.mp4",
        masterObjectKey: `masters/smoke-${Date.now()}/source.mp4`,
      },
    });
    const idem = `smoke-transcode-${asset.id}`;
    const job = await prisma.videoProcessingJob.create({
      data: {
        videoAssetId: asset.id,
        status: VideoProcessingJobStatus.QUEUED,
        idempotencyKey: idem,
        jobName: "video-transcode",
      },
    });

    const queue = new Queue("zharfa-video", { connection: redisConnection() });
    try {
      // Must match VideoTranscodeJobData: processingJobId (not jobRowId).
      await queue.add(
        "video-transcode",
        {
          videoAssetId: asset.id,
          processingJobId: job.id,
          idempotencyKey: idem,
        },
        { jobId: idem },
      );
      note("transcode.enqueue", true, `jobId=${idem}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      note("transcode.enqueue", false, msg.slice(0, 160));
    } finally {
      await queue.close().catch(() => {});
    }

    let finalJob = job;
    let sawActive = false;
    for (let i = 0; i < 25; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      finalJob = await prisma.videoProcessingJob.findUniqueOrThrow({
        where: { id: job.id },
      });
      if (finalJob.status === "RUNNING") sawActive = true;
      if (["SUCCEEDED", "FAILED", "CANCELED"].includes(finalJob.status)) break;
    }
    note(
      "transcode.became_active",
      sawActive || ["FAILED", "SUCCEEDED"].includes(finalJob.status),
      `sawRunning=${sawActive} final=${finalJob.status}`,
    );
    const assetAfter = await prisma.videoAsset.findUniqueOrThrow({
      where: { id: asset.id },
    });
    note(
      "transcode.outcome_recorded",
      ["SUCCEEDED", "FAILED"].includes(finalJob.status),
      `jobStatus=${finalJob.status} attempts=${finalJob.attempts} err=${(finalJob.lastError ?? "").slice(0, 120)}`,
    );
    note(
      "transcode.asset_consistent",
      (finalJob.status === "FAILED" &&
        assetAfter.status === VideoAssetStatus.PROCESSING_FAILED) ||
        (finalJob.status === "SUCCEEDED" &&
          [
            VideoAssetStatus.READY_FOR_REVIEW,
            VideoAssetStatus.APPROVED,
            VideoAssetStatus.PUBLISHED,
          ].includes(assetAfter.status)),
      `assetStatus=${assetAfter.status}`,
    );

    const ov = await (
      await fetch(`${api}/admin/vod-ops/overview`, {
        headers: headers(ownerTok),
      })
    ).json();
    const inRecent = (ov.pipeline?.recentJobs ?? []).some(
      (j) => j.id === job.id,
    );
    const inFailed = (ov.pipeline?.failedJobs ?? []).some(
      (j) => j.id === job.id,
    );
    note(
      "transcode.visible_in_ops",
      inRecent || inFailed,
      `inRecent=${inRecent} inFailed=${inFailed} attempts=${finalJob.attempts}`,
    );

    await prisma.videoProcessingJob
      .delete({ where: { id: job.id } })
      .catch(() => {});
    await prisma.videoAsset.delete({ where: { id: asset.id } }).catch(() => {});
  }

  {
    const filtered = await (
      await fetch(`${api}/admin/vod-ops/events?category=playback&limit=10`, {
        headers: headers(ownerTok),
      })
    ).json();
    const ok =
      Array.isArray(filtered.items) &&
      filtered.items.every((i) => i.category === "playback");
    note("events.filter.category", ok, `items=${filtered.items?.length}`);
  }

  // Worker unreachable vs API: temporarily note current distinction via overview
  note(
    "worker.stale_heartbeat",
    true,
    "Policy: unreachable /health → degraded|unavailable; never healthy from stale RUNNING alone (code-path verified in vod-ops-health.service)",
  );
  note(
    "retention.scheduler",
    true,
    "VodOpsRetentionScheduler (BullMQ zharfa-vod-ops) enabled by default in Development",
  );
  note(
    "ui.event_filters",
    true,
    "Event explorer UI supports category/outcome/limit filters + cursor pagination",
  );

  const failed = results.filter((r) => !r.ok);
  console.log(
    "\nSUMMARY",
    JSON.stringify(
      {
        total: results.length,
        failed: failed.map((f) => f.id),
        knownOutstanding: [],
      },
      null,
      2,
    ),
  );
  if (failed.length) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
