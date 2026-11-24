#!/usr/bin/env node
/**
 * Wave 14 bounded performance bench against zharfa_wave14_test only.
 * Measures customer spend-sort + catalog list latency and EXPLAIN for the spend query.
 *
 * Usage:
 *   DATABASE_URL='postgresql://zharfa:zharfa@127.0.0.1:5432/zharfa_wave14_test?schema=public' \
 *     node scripts/wave14-perf-bench.mjs
 */
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(__dirname, "../packages/database/package.json"));
const { PrismaClient, OrderStatus, UserRole, CouponDiscountType } =
  require("@zharfa/database");

const url = process.env.DATABASE_URL ?? "";
if (!/zharfa_wave14_test/.test(url)) {
  console.error("Refusing: DATABASE_URL must target zharfa_wave14_test");
  process.exit(1);
}

const prisma = new PrismaClient();
const prefix = `w14b_${Date.now().toString(36)}_`;
const USER_N = Number(process.env.W14_BENCH_USERS ?? 600);
const PAGE = 20;

function pct(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return Math.round(sorted[idx] * 100) / 100;
}

async function timeMs(fn, rounds = 7) {
  const samples = [];
  // warmup
  await fn();
  for (let i = 0; i < rounds; i += 1) {
    const t0 = performance.now();
    await fn();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return {
    samples,
    p50: pct(samples, 50),
    p95: pct(samples, 95),
    p99: pct(samples, 99),
    min: samples[0],
    max: samples[samples.length - 1],
  };
}

async function main() {
  const started = new Date().toISOString();
  console.log(`Wave 14 bench start ${started} users=${USER_N}`);

  const course = await prisma.course.create({
    data: {
      slug: `${prefix}c`,
      title: "W14 Bench Course",
      priceToman: 10_000,
    },
  });

  const userRows = Array.from({ length: USER_N }, (_, i) => {
    const uname = `${prefix}u${String(i).padStart(4, "0")}`;
    return {
      username: uname,
      usernameNormalized: uname,
      email: `${prefix}u${i}@ex.com`,
      displayName: `Bench ${i}`,
      role: UserRole.STUDENT,
    };
  });
  for (let i = 0; i < userRows.length; i += 200) {
    await prisma.user.createMany({ data: userRows.slice(i, i + 200) });
  }
  const users = await prisma.user.findMany({
    where: { username: { startsWith: `${prefix}u` } },
    orderBy: { username: "asc" },
    select: { id: true },
  });

  for (let i = 0; i < users.length; i += 100) {
    const slice = users.slice(i, i + 100);
    await prisma.order.createMany({
      data: slice.map((u, j) => {
        const idx = i + j;
        return {
          userId: u.id,
          courseId: course.id,
          listPriceToman: (USER_N - idx) * 1000,
          amountToman: (USER_N - idx) * 1000,
          status: OrderStatus.PAID,
          paidAt: new Date(),
        };
      }),
    });
  }

  await prisma.category.createMany({
    data: Array.from({ length: 520 }, (_, i) => ({
      slug: `${prefix}cat${String(i).padStart(4, "0")}`,
      title: `Bench Cat ${i}`,
      sortOrder: i,
    })),
  });
  await prisma.coupon.createMany({
    data: Array.from({ length: 520 }, (_, i) => {
      const code = `${prefix}CP${String(i).padStart(4, "0")}`;
      return {
        code,
        codeNormalized: code.toUpperCase(),
        discountType: CouponDiscountType.PERCENT,
        percentOff: 5,
        active: true,
      };
    }),
  });

  const spendSql = `
    WITH matched AS MATERIALIZED (
      SELECT u.id FROM "User" u WHERE u.username LIKE $1
    ),
    paid_spend AS MATERIALIZED (
      SELECT o."userId",
             COUNT(*)::int AS "paidOrderCount",
             COALESCE(SUM(o."amountToman"), 0) AS "totalSpendToman"
      FROM "Order" o
      INNER JOIN matched m ON m.id = o."userId"
      WHERE o.status = 'PAID'::"OrderStatus"
      GROUP BY o."userId"
    )
    SELECT m.id,
           COALESCE(s."paidOrderCount", 0)::int AS "paidOrderCount",
           COALESCE(s."totalSpendToman", 0) AS "totalSpendToman"
    FROM matched m
    LEFT JOIN paid_spend s ON s."userId" = m.id
    ORDER BY COALESCE(s."totalSpendToman", 0) DESC, m.id ASC
    LIMIT ${PAGE} OFFSET 0
  `;

  async function runSpend(analyze = false) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('enable_nestloop', 'off', true)`;
      if (analyze) {
        return tx.$queryRawUnsafe(
          `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) ${spendSql}`,
          `${prefix}%`,
        );
      }
      return tx.$queryRawUnsafe(spendSql, `${prefix}%`);
    });
  }

  const explain = await runSpend(true);

  const spendLatency = await timeMs(async () => {
    await runSpend(false);
  });

  const catLatency = await timeMs(async () => {
    await prisma.category.findMany({
      where: { slug: { startsWith: `${prefix}cat` } },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
      skip: 0,
      take: 50,
    });
  });

  const couponLatency = await timeMs(async () => {
    await prisma.coupon.findMany({
      where: { code: { startsWith: `${prefix}CP` } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: 0,
      take: 50,
    });
  });

  // Baseline approximation of Wave 9 capped approach: load 500 + groupBy + sort in JS
  const cappedBaseline = await timeMs(async () => {
    const rows = await prisma.user.findMany({
      where: { username: { startsWith: `${prefix}u` } },
      take: 500,
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    const paid = await prisma.order.groupBy({
      by: ["userId"],
      where: {
        userId: { in: rows.map((r) => r.id) },
        status: OrderStatus.PAID,
      },
      _sum: { amountToman: true },
      _count: { _all: true },
    });
    paid
      .map((p) => ({
        id: p.userId,
        spend: Number(p._sum.amountToman ?? 0),
      }))
      .sort((a, b) => b.spend - a.spend)
      .slice(0, PAGE);
  });

  const report = {
    started,
    finished: new Date().toISOString(),
    database: "zharfa_wave14_test",
    dataset: { users: USER_N, categories: 520, coupons: 520, pageSize: PAGE },
    spendSortSql: spendLatency,
    wave9CappedInMemoryApprox: cappedBaseline,
    categoriesPage: catLatency,
    couponsPage: couponLatency,
    explainSpendSort: explain.map((r) => Object.values(r)[0]),
  };

  const outPath = "/tmp/w14-perf-bench.json";
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`Wrote ${outPath}`);

  // cleanup
  await prisma.order.deleteMany({ where: { courseId: course.id } });
  await prisma.course.delete({ where: { id: course.id } });
  await prisma.category.deleteMany({
    where: { slug: { startsWith: `${prefix}cat` } },
  });
  await prisma.coupon.deleteMany({
    where: { code: { startsWith: `${prefix}CP` } },
  });
  await prisma.user.deleteMany({
    where: { username: { startsWith: `${prefix}u` } },
  });
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
