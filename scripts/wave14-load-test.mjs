#!/usr/bin/env node
/**
 * Bounded concurrent load against isolated Wave 14 DB (SQL only — no live API servers).
 * Simulates mixed read patterns: spend sort, catalog pages, membership-style lookups.
 *
 *   DATABASE_URL=...zharfa_wave14_test... node scripts/wave14-load-test.mjs
 */
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(__dirname, "../packages/database/package.json"));
const { PrismaClient, OrderStatus, UserRole } = require("@zharfa/database");

const url = process.env.DATABASE_URL ?? "";
if (!/zharfa_wave14_test/.test(url)) {
  console.error("Refusing: DATABASE_URL must target zharfa_wave14_test");
  process.exit(1);
}

const prisma = new PrismaClient();
const CONCURRENCY = Number(process.env.W14_LOAD_CONCURRENCY ?? 8);
const ROUNDS = Number(process.env.W14_LOAD_ROUNDS ?? 40);
const prefix = `w14l_${Date.now().toString(36)}_`;

async function ensureFixture() {
  const existing = await prisma.user.count({
    where: { username: { startsWith: "w14l_seed_" } },
  });
  if (existing >= 200) return "w14l_seed_";

  const seedPrefix = "w14l_seed_";
  const course =
    (await prisma.course.findFirst({ where: { slug: `${seedPrefix}c` } })) ??
    (await prisma.course.create({
      data: { slug: `${seedPrefix}c`, title: "W14 Load Course", priceToman: 1 },
    }));

  const users = Array.from({ length: 200 }, (_, i) => {
    const uname = `${seedPrefix}u${String(i).padStart(3, "0")}`;
    return {
      username: uname,
      usernameNormalized: uname,
      email: `${seedPrefix}${i}@ex.com`,
      displayName: `Load ${i}`,
      role: UserRole.STUDENT,
    };
  });
  await prisma.user.createMany({ data: users, skipDuplicates: true });
  const rows = await prisma.user.findMany({
    where: { username: { startsWith: `${seedPrefix}u` } },
    select: { id: true },
  });
  const haveOrders = await prisma.order.count({ where: { courseId: course.id } });
  if (haveOrders < rows.length) {
    await prisma.order.deleteMany({ where: { courseId: course.id } });
    await prisma.order.createMany({
      data: rows.map((u, i) => ({
        userId: u.id,
        courseId: course.id,
        listPriceToman: (i + 1) * 1000,
        amountToman: (i + 1) * 1000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      })),
    });
  }
  return seedPrefix;
}

async function oneOp(seedPrefix, n) {
  const kind = n % 4;
  if (kind === 0) {
    await prisma.$queryRawUnsafe(
      `SELECT u.id FROM "User" u
       LEFT JOIN (
         SELECT "userId", COALESCE(SUM("amountToman"),0) AS spend
         FROM "Order" WHERE status = 'PAID'::"OrderStatus" GROUP BY "userId"
       ) s ON s."userId" = u.id
       WHERE u.username LIKE $1
       ORDER BY COALESCE(s.spend,0) DESC, u.id ASC
       LIMIT 20`,
      `${seedPrefix}%`,
    );
    return "spend_sort";
  }
  if (kind === 1) {
    await prisma.user.findMany({
      where: { username: { startsWith: seedPrefix } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 30,
      skip: (n % 5) * 30,
    });
    return "customers_page";
  }
  if (kind === 2) {
    await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      take: 50,
      skip: 0,
    });
    return "categories";
  }
  await prisma.adminMembership.findMany({ take: 10 }).catch(() => []);
  return "membership_probe";
}

async function main() {
  const seedPrefix = await ensureFixture();
  const latencies = [];
  const errors = [];
  const byOp = {};

  let next = 0;
  async function worker() {
    while (next < ROUNDS) {
      const n = next;
      next += 1;
      const t0 = performance.now();
      try {
        const op = await oneOp(seedPrefix, n);
        const ms = performance.now() - t0;
        latencies.push(ms);
        byOp[op] = byOp[op] ?? [];
        byOp[op].push(ms);
      } catch (err) {
        errors.push(String(err));
      }
    }
  }

  const tStart = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const wallMs = performance.now() - tStart;
  latencies.sort((a, b) => a - b);
  const p = (q) =>
    latencies.length
      ? latencies[
          Math.min(
            latencies.length - 1,
            Math.max(0, Math.ceil((q / 100) * latencies.length) - 1),
          )
        ]
      : null;

  const report = {
    database: "zharfa_wave14_test",
    concurrency: CONCURRENCY,
    rounds: ROUNDS,
    wallMs: Math.round(wallMs),
    throughputOpsPerSec: Math.round((ROUNDS / wallMs) * 1000 * 100) / 100,
    errors: errors.length,
    errorSamples: errors.slice(0, 5),
    latencyMs: {
      p50: p(50),
      p95: p(95),
      p99: p(99),
      max: latencies[latencies.length - 1] ?? null,
    },
    byOp: Object.fromEntries(
      Object.entries(byOp).map(([k, arr]) => {
        const s = [...arr].sort((a, b) => a - b);
        return [
          k,
          {
            n: s.length,
            p50: s[Math.floor(s.length * 0.5)] ?? null,
            p95: s[Math.floor(s.length * 0.95)] ?? null,
          },
        ];
      }),
    ),
    note: `ephemeral prefix unused=${prefix}; shared seed ${seedPrefix}* retained for repeatability`,
  };

  writeFileSync("/tmp/w14-load-test.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
