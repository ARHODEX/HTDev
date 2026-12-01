#!/usr/bin/env node
/**
 * One-command local UX on :3000:
 * - Starts `@zharfa/admin` (TailAdmin, basePath `/admin`) on loopback :3100
 * - Starts `@zharfa/web` on :3000 with same-origin rewrites to that admin
 *
 * Browsers only use http://localhost:3000 (storefront, /dashboard, /admin).
 */
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const webRoot = path.join(repoRoot, "apps/web");
const adminPort = Number(process.env.ADMIN_INTERNAL_PORT || 3100);
const webPort = Number(process.env.PORT || 3000);
// Prefer localhost (not 127.0.0.1) — Next 16 + next-intl absolute rewrite loop.
const adminOrigin =
  process.env.ADMIN_INTERNAL_URL?.replace(/\/$/, "") ||
  `http://localhost:${adminPort}`;
const publicOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  process.env.WEB_ORIGIN?.replace(/\/$/, "") ||
  `http://localhost:${webPort}`;

const children = [];

function run(cwd, command, args, extraEnv = {}) {
  const child = spawn(command, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
    shell: process.platform === "win32",
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    if (signal) return;
    for (const c of children) {
      if (c !== child && !c.killed) c.kill("SIGTERM");
    }
    process.exit(code ?? 1);
  });
  return child;
}

function waitForPort(port, host = "localhost", timeoutMs = 120_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const socket = createConnection({ port, host }, () => {
        socket.end();
        resolve();
      });
      socket.on("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(
            new Error(
              `Timed out waiting for ${host}:${port} (TailAdmin). Is pnpm install complete?`,
            ),
          );
          return;
        }
        setTimeout(tryOnce, 400);
      });
    };
    tryOnce();
  });
}

function shutdown() {
  for (const c of children) {
    if (!c.killed) c.kill("SIGTERM");
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(130);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(143);
});

console.log(
  `[web+admin] TailAdmin internal ${adminOrigin} → public ${publicOrigin}/admin`,
);

run(
  path.join(repoRoot, "apps/admin"),
  "pnpm",
  ["exec", "--", "next", "dev", "--port", String(adminPort), "--hostname", "localhost", "--webpack"],
  {
    ADMIN_INTERNAL_URL: adminOrigin,
    NEXT_PUBLIC_ADMIN_URL: publicOrigin,
    ADMIN_APP_URL: publicOrigin,
    NEXT_PUBLIC_SITE_URL: publicOrigin,
    WEB_ORIGIN: publicOrigin,
  },
);

try {
  await waitForPort(adminPort);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  shutdown();
  process.exit(1);
}

run(webRoot, "pnpm", ["exec", "next", "dev", "--port", String(webPort)], {
  ADMIN_INTERNAL_URL: adminOrigin,
  NEXT_PUBLIC_ADMIN_URL: publicOrigin,
  ADMIN_APP_URL: publicOrigin,
});
