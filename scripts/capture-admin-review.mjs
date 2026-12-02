import playwright from "../node_modules/.pnpm/playwright@1.58.2/node_modules/playwright/index.js";

const { chromium } = playwright;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const out = path.resolve("docs/admin-design/review");
mkdirSync(out, { recursive: true });
const logPath =
  "/Users/dn/.grok/agent-host-daemon/projects/Users-dn-Desktop-htdev/terminals/766622.txt";
const base = "http://localhost:3100/admin";

const staticRoutes = [
  "/",
  "/analytics/realtime",
  "/analytics/traffic",
  "/analytics/revenue",
  "/analytics/courses",
  "/security",
  "/activity",
  "/courses",
  "/courses/new",
  "/categories",
  "/categories/new",
  "/topics",
  "/topics/new",
  "/paths",
  "/paths/new",
  "/instructors",
  "/instructors/new",
  "/instructor-sessions",
  "/orders",
  "/transactions",
  "/settlements",
  "/coupons",
  "/coupons/new",
  "/payments",
  "/customers",
  "/tickets",
  "/account",
  "/cms",
  "/journal",
  "/journal/new",
  "/journal/automation",
  "/media",
  "/seo",
  "/seo/google",
  "/vod-ops",
  "/vod-ops/assets",
  "/vod-ops/jobs",
  "/vod-migration",
  "/spotplayer",
  "/settings",
  "/integrations",
  "/staff",
  "/roles",
  "/ai-studio",
  "/ai-studio/articles",
  "/ai-studio/courses",
  "/ai-studio/research",
  "/ai-studio/review",
  "/ai-studio/planner",
  "/ai-studio/keywords",
  "/ai-studio/opportunities",
  "/ai-studio/competitors",
  "/ai-studio/clusters",
  "/ai-studio/content-gaps",
  "/ai-studio/topic-map",
  "/ai-studio/strategy",
  "/ai-studio/audit",
  "/ai-studio/technical-audit",
  "/ai-studio/cannibalization",
  "/ai-studio/internal-links",
  "/ai-studio/seo-intelligence",
  "/ai-studio/google",
  "/ai-studio/history",
  "/ai-studio/settings",
];

function safeName(route) {
  return route === "/" ? "home" : route.replaceAll("/", "_").replace(/^_/, "");
}

function latestOtp() {
  const log = readFileSync(logPath, "utf8");
  const matches = [...log.matchAll(/\[DEV OTP → 09120000000\] (\d{6})/g)];
  return matches.at(-1)?.[1] ?? "";
}

const browser = await chromium.launch({
  headless: true,
  executablePath:
    "/Users/dn/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", (err) => pageErrors.push(err.message.slice(0, 220)));

const before = latestOtp();
const requested = await page.request.post(`${base}/api/auth/otp/request`, {
  data: { phone: "09120000000" },
  headers: { Origin: "http://localhost:3000" },
});
if (!requested.ok()) {
  writeFileSync(
    path.join(out, "login-failed.txt"),
    `request ${requested.status()} ${await requested.text()}`,
  );
  await browser.close();
  process.exit(2);
}
const challenge = await requested.json();
let code = "";
for (let i = 0; i < 25 && !code; i++) {
  await page.waitForTimeout(400);
  const next = latestOtp();
  if (next && next !== before) code = next;
}
if (!code) {
  writeFileSync(path.join(out, "login-failed.txt"), "no fresh dev otp after bff request");
  await browser.close();
  process.exit(2);
}
const verified = await page.request.post(`${base}/api/auth/otp/verify`, {
  data: { phone: "09120000000", code, challengeId: challenge.challengeId },
  headers: { Origin: "http://localhost:3000" },
});
if (!verified.ok()) {
  writeFileSync(
    path.join(out, "login-failed.txt"),
    `verify ${verified.status()} ${await verified.text()}`,
  );
  await browser.close();
  process.exit(2);
}
await page.context().addCookies([
  { name: "NEXT_LOCALE", value: "en", url: base },
]);
await page.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });

async function shot(locale, route) {
  const beforeErr = pageErrors.length;
  let status = "nav-error";
  try {
    const res = await page.goto(`${base}${route === "/" ? "" : route}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    status = res?.status() ?? "no-response";
  } catch (error) {
    status = `nav-error:${error.message.slice(0, 120)}`;
  }
  await page.waitForTimeout(500);
  let metrics = { overflow: -1, h1: "", dir: "", title: "" };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1: document.querySelector("h1")?.textContent?.trim().slice(0, 90) ?? "",
        dir: document.documentElement.dir,
        title: document.title,
      }));
      break;
    } catch {
      await page.waitForLoadState("domcontentloaded").catch(() => {});
      await page.waitForTimeout(400);
    }
  }
  await page.screenshot({
    path: path.join(out, `${locale}-${safeName(route)}.png`),
  }).catch(() => {});
  return {
    route,
    status,
    ...metrics,
    errors: pageErrors.slice(beforeErr),
  };
}

const report = { en: [], fa: [], dynamic: [] };

await page.waitForFunction(() => document.documentElement.lang === "en").catch(() => {});

for (const route of staticRoutes) report.en.push(await shot("en", route));

async function firstHref(pattern) {
  try {
    return await page.evaluate((source) => {
      const re = new RegExp(source);
      const link = [...document.querySelectorAll("a[href]")].find((node) =>
        re.test(node.getAttribute("href") ?? ""),
      );
      return link?.getAttribute("href") ?? "";
    }, pattern);
  } catch {
    return "";
  }
}

const dynamicSources = [
  ["/courses", "^/admin/courses/(?!new$)[^/]+$"],
  ["/categories", "^/admin/categories/(?!new$)[^/]+$"],
  ["/topics", "^/admin/topics/(?!new$)[^/]+$"],
  ["/paths", "^/admin/paths/(?!new$)[^/]+$"],
  ["/instructors", "^/admin/instructors/(?!new$)[^/]+$"],
  ["/instructor-sessions", "^/admin/instructor-sessions/[^/]+$"],
  ["/orders", "^/admin/orders/[^/]+$"],
  ["/coupons", "^/admin/coupons/(?!new$)[^/]+$"],
  ["/customers", "^/admin/customers/[^/]+$"],
  ["/tickets", "^/admin/tickets/[^/]+$"],
  ["/journal", "^/admin/journal/(?!new$|automation$)[^/]+$"],
];
const dynamic = [];
for (const [list, pattern] of dynamicSources) {
  await page.goto(`${base}${list}`, { waitUntil: "domcontentloaded", timeout: 90000 }).catch(() => {});
  const href = await firstHref(pattern);
  if (href) dynamic.push(href.replace(/^\/admin/, ""));
}
const pathHref = dynamic.find((route) => route.startsWith("/paths/") && !route.includes("/steps"));
if (pathHref) {
  await page.goto(`${base}${pathHref}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  const step = await firstHref("^/admin/paths/[^/]+/steps/(?!new$)[^/]+$");
  const create = await firstHref("^/admin/paths/[^/]+/steps/new$");
  if (step) dynamic.push(step.replace(/^\/admin/, ""));
  if (create) dynamic.push(create.replace(/^\/admin/, ""));
}
report.dynamic = dynamic;

for (const route of dynamic) report.en.push(await shot("en", route));

await page.context().addCookies([
  { name: "NEXT_LOCALE", value: "fa", url: base },
]);
await page.goto(`${base}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => document.documentElement.lang === "fa").catch(() => {});

for (const route of [...staticRoutes, ...dynamic]) report.fa.push(await shot("fa", route));

writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
const all = [...report.en, ...report.fa];
const bad = all.filter(
  (row) =>
    row.overflow > 2 ||
    row.errors.length > 0 ||
    String(row.status).startsWith("nav") ||
    Number(row.status) >= 500,
);
console.log(
  JSON.stringify(
    {
      en: report.en.length,
      fa: report.fa.length,
      dynamic,
      badCount: bad.length,
      bad: bad.slice(0, 20),
    },
    null,
    2,
  ),
);
await browser.close();
