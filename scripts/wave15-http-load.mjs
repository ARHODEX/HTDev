#!/usr/bin/env node
/**
 * Wave 15 bounded HTTP load against local staging rehearsal API (:4032).
 * Uses a pre-issued OWNER session token (env W15_OWNER_TOKEN).
 */
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";

const API = process.env.W15_API ?? "http://127.0.0.1:4032";
const token = process.env.W15_OWNER_TOKEN ?? "";
if (!token) {
  console.error("W15_OWNER_TOKEN required");
  process.exit(1);
}

const CONCURRENCY = Number(process.env.W15_LOAD_CONCURRENCY ?? 8);
const ROUNDS = Number(process.env.W15_LOAD_ROUNDS ?? 40);

const PATHS = [
  "/health",
  "/admin/courses?page=1&pageSize=30",
  "/admin/customers?page=1&pageSize=20&sortBy=totalSpendToman&sortDir=desc",
  "/admin/orders?page=1&pageSize=20",
  "/admin/categories?page=1&pageSize=50",
  "/admin/me/permissions",
];

async function one(n) {
  const path = PATHS[n % PATHS.length];
  const headers =
    path === "/health"
      ? {}
      : {
          Authorization: `Bearer ${token}`,
          "x-session-token": token,
        };
  const t0 = performance.now();
  const res = await fetch(`${API}${path}`, { headers });
  const ms = performance.now() - t0;
  const text = await res.text();
  return { path, status: res.status, ms, bytes: text.length };
}

async function main() {
  let next = 0;
  const results = [];
  const errors = [];
  async function worker() {
    while (next < ROUNDS) {
      const n = next;
      next += 1;
      try {
        results.push(await one(n));
      } catch (e) {
        errors.push(String(e));
      }
    }
  }
  const wall0 = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const wallMs = performance.now() - wall0;
  const lat = results.map((r) => r.ms).sort((a, b) => a - b);
  const p = (q) =>
    lat.length
      ? lat[
          Math.min(
            lat.length - 1,
            Math.max(0, Math.ceil((q / 100) * lat.length) - 1),
          )
        ]
      : null;
  const byPath = {};
  for (const r of results) {
    byPath[r.path] = byPath[r.path] ?? [];
    byPath[r.path].push(r);
  }
  const report = {
    api: API,
    concurrency: CONCURRENCY,
    rounds: ROUNDS,
    wallMs: Math.round(wallMs),
    throughputOpsPerSec: Math.round((results.length / wallMs) * 1000 * 100) / 100,
    httpErrors: results.filter((r) => r.status >= 400).length,
    transportErrors: errors.length,
    latencyMs: {
      p50: p(50),
      p95: p(95),
      p99: p(99),
      max: lat[lat.length - 1] ?? null,
    },
    byPath: Object.fromEntries(
      Object.entries(byPath).map(([path, rows]) => {
        const s = rows.map((r) => r.ms).sort((a, b) => a - b);
        return [
          path,
          {
            n: rows.length,
            statuses: [...new Set(rows.map((r) => r.status))],
            p50: s[Math.floor(s.length * 0.5)] ?? null,
            p95: s[Math.floor(s.length * 0.95)] ?? null,
          },
        ];
      }),
    ),
  };
  writeFileSync("/tmp/w15-http-load.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
