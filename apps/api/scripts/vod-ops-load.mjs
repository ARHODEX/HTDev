/**
 * Controlled Development load probe for VOD ops + catalog playback latency.
 * Not a Production capacity claim — measures local Dev thresholds only.
 */
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PrismaClient, UserRole } = require("@zharfa/database");

const prisma = new PrismaClient();
const api = process.env.VOD_LOAD_API ?? "http://127.0.0.1:4000";
const CONCURRENCY = Number(process.env.VOD_LOAD_CONCURRENCY ?? 8);
const ITERATIONS = Number(process.env.VOD_LOAD_ITERATIONS ?? 40);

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

function pct(sorted, p) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[i];
}

async function timed(fn) {
  const t0 = performance.now();
  let ok = false;
  let status = 0;
  try {
    const res = await fn();
    status = res.status;
    ok = res.ok;
    await res.arrayBuffer().catch(() => undefined);
  } catch {
    ok = false;
  }
  return { ms: performance.now() - t0, ok, status };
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
  const course = await prisma.course.findFirstOrThrow({
    where: { slug: "git-daily" },
  });
  const lesson = await prisma.lesson.findFirstOrThrow({
    where: { courseId: course.id },
    orderBy: { sortOrder: "asc" },
  });
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student.id, courseId: course.id } },
    create: { userId: student.id, courseId: course.id },
    update: {},
  });

  const probes = {
    overview: async () =>
      fetch(`${api}/admin/vod-ops/overview`, {
        headers: { Authorization: `Bearer ${ownerTok}` },
      }),
    events: async () =>
      fetch(`${api}/admin/vod-ops/events?limit=20`, {
        headers: { Authorization: `Bearer ${ownerTok}` },
      }),
    playback: async () =>
      fetch(
        `${api}/catalog/courses/git-daily/lessons/${lesson.id}/playback`,
        { headers: { Authorization: `Bearer ${studentTok}` } },
      ),
    progress: async () =>
      fetch(
        `${api}/vod/progress/lessons/${lesson.id}?courseId=${encodeURIComponent(course.id)}`,
        { headers: { Authorization: `Bearer ${studentTok}` } },
      ),
    healthApi: async () => fetch(`${api}/health`),
    healthWorker: async () => fetch("http://127.0.0.1:4001/health"),
  };

  /** @type {Record<string, number[]>} */
  const samples = Object.fromEntries(Object.keys(probes).map((k) => [k, []]));
  /** @type {Record<string, number>} */
  const errors = Object.fromEntries(Object.keys(probes).map((k) => [k, 0]));

  const jobs = [];
  for (let i = 0; i < ITERATIONS; i++) {
    for (const [name, fn] of Object.entries(probes)) {
      jobs.push({ name, fn });
    }
  }

  let cursor = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const idx = cursor++;
      const job = jobs[idx];
      const r = await timed(job.fn);
      samples[job.name].push(r.ms);
      if (!r.ok) errors[job.name] += 1;
    }
  }
  await Promise.all(
    Array.from({ length: CONCURRENCY }, () => worker()),
  );

  const report = {};
  for (const [name, arr] of Object.entries(samples)) {
    const sorted = [...arr].sort((a, b) => a - b);
    report[name] = {
      n: sorted.length,
      errors: errors[name],
      errorRate: errors[name] / Math.max(1, sorted.length),
      p50_ms: Math.round(pct(sorted, 50) ?? 0),
      p95_ms: Math.round(pct(sorted, 95) ?? 0),
      p99_ms: Math.round(pct(sorted, 99) ?? 0),
      max_ms: Math.round(sorted[sorted.length - 1] ?? 0),
    };
  }

  // Dev acceptance thresholds (local machine, not Production SLA).
  // Sequential progress samples (honest latency; avoids intentional rate-limit 429s).
  const progressSeq = [];
  let progressSeqErrors = 0;
  for (let i = 0; i < 20; i++) {
    const r = await timed(probes.progress);
    progressSeq.push(r.ms);
    if (!r.ok) progressSeqErrors += 1;
    await new Promise((r) => setTimeout(r, 50));
  }
  progressSeq.sort((a, b) => a - b);
  report.progress_sequential = {
    n: progressSeq.length,
    errors: progressSeqErrors,
    errorRate: progressSeqErrors / Math.max(1, progressSeq.length),
    p50_ms: Math.round(pct(progressSeq, 50) ?? 0),
    p95_ms: Math.round(pct(progressSeq, 95) ?? 0),
    p99_ms: Math.round(pct(progressSeq, 99) ?? 0),
    max_ms: Math.round(progressSeq[progressSeq.length - 1] ?? 0),
  };

  const thresholds = {
    overview: { p95_ms: 1500, errorRate: 0.05 },
    events: { p95_ms: 1500, errorRate: 0.05 },
    playback: { p95_ms: 800, errorRate: 0.05 },
    // Burst progress may 429 by design (RateLimitStubGuard). Gate on sequential probe.
    progress_sequential: { p95_ms: 800, errorRate: 0.05 },
    healthApi: { p95_ms: 200, errorRate: 0.01 },
    healthWorker: { p95_ms: 200, errorRate: 0.01 },
  };

  const failures = [];
  for (const [name, t] of Object.entries(thresholds)) {
    const r = report[name];
    if (r.p95_ms > t.p95_ms) {
      failures.push(`${name} p95 ${r.p95_ms} > ${t.p95_ms}`);
    }
    if (r.errorRate > t.errorRate) {
      failures.push(
        `${name} errorRate ${(r.errorRate * 100).toFixed(1)}% > ${t.errorRate * 100}%`,
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        concurrency: CONCURRENCY,
        iterations: ITERATIONS,
        report,
        thresholds,
        pass: failures.length === 0,
        failures,
      },
      null,
      2,
    ),
  );
  if (failures.length) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
