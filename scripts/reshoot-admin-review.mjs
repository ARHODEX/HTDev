import playwright from "../node_modules/.pnpm/playwright@1.58.2/node_modules/playwright/index.js";
import { readFileSync } from "node:fs";
import path from "node:path";

const { chromium } = playwright;
const out = path.resolve("docs/admin-design/review");
const logPath =
  "/Users/dn/.grok/agent-host-daemon/projects/Users-dn-Desktop-htdev/terminals/766622.txt";
const base = "http://localhost:3100/admin";
const routes = [
  "/spotplayer",
  "/integrations",
  "/ai-studio/articles",
  "/ai-studio/review",
  "/ai-studio/competitors",
  "/ai-studio/strategy",
  "/ai-studio/history",
  "/ai-studio/opportunities",
  "/ai-studio/cannibalization",
  "/coupons/cmw6wve0600a2p10s55b7cbek",
  "/security",
  "/settlements",
  "/seo",
  "/vod-ops",
  "/paths/cmw6wvdzz0094p10st8jad4r3",
  "/customers/cmw6wvdys0008p10sm8845buy",
];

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
const before = latestOtp();
const requested = await page.request.post(`${base}/api/auth/otp/request`, {
  data: { phone: "09120000000" },
  headers: { Origin: "http://localhost:3100" },
});
if (!requested.ok()) throw new Error(`request ${requested.status()}`);
const challenge = await requested.json();
let code = "";
for (let i = 0; i < 25 && !code; i++) {
  await page.waitForTimeout(400);
  const next = latestOtp();
  if (next && next !== before) code = next;
}
if (!code) throw new Error("no otp");
const verified = await page.request.post(`${base}/api/auth/otp/verify`, {
  data: { phone: "09120000000", code, challengeId: challenge.challengeId },
  headers: { Origin: "http://localhost:3100" },
});
if (!verified.ok()) throw new Error(`verify ${verified.status()}`);

const results = [];
for (const locale of ["en", "fa"]) {
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: locale, url: base }]);
  for (const route of routes) {
    let status = "ok";
    try {
      const res = await page.goto(`${base}${route}`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      status = res?.status() ?? "no-response";
    } catch (error) {
      status = error.message.slice(0, 80);
    }
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => ({
      h1: document.querySelector("h1")?.textContent?.trim().slice(0, 80) ?? "",
      dir: document.documentElement.dir,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      url: location.pathname,
    })).catch(() => ({ h1: "", dir: "", overflow: -1, url: "" }));
    const safe = route.replaceAll("/", "_").replace(/^_/, "");
    await page.screenshot({ path: path.join(out, `${locale}-${safe}.png`) }).catch(() => {});
    results.push({ locale, route, status, ...info });
  }
}
console.log(JSON.stringify(results, null, 2));
await browser.close();
