import { test as base, expect, type APIResponse, type Page } from "@playwright/test";
import { createRequire } from "node:module";
import { unlink } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "../packages/database/src";

const req = createRequire(path.resolve("apps/api/package.json"));
const { PrismaClient: Client } = req("@zharfa/database");

const origin = "http://localhost:3012";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

type Fixtures = { db: PrismaClient; owner: { id: string; phone: string } };
const test = base.extend<Fixtures>({
  db: async ({}, use) => {
    const db = new Client();
    await use(db);
    await db.$disconnect();
  },
  owner: async ({ db }, use) => {
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const user = await db.user.create({
      data: {
        phone: `098${stamp.slice(-8)}`,
        username: `ops_${stamp}`,
        usernameNormalized: `ops_${stamp}`,
        email: `ops_${stamp}@example.test`,
        displayName: "Ops owner",
        role: "OWNER",
      },
    });
    try {
      await use({ id: user.id, phone: user.phone! });
    } finally {
      await db.user.delete({ where: { id: user.id } }).catch(() => undefined);
    }
  },
});

async function login(page: Page, phone: string) {
  await page.goto("/login");
  await page.getByLabel("شماره موبایل", { exact: true }).fill(phone);
  await page.getByRole("button", { name: "دریافت کد تأیید", exact: true }).click();
  await page.getByLabel("کد تأیید", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "تأیید و ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function admin(
  page: Page,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  apiPath: string,
  data?: unknown,
): Promise<APIResponse> {
  return page.request.fetch(`/admin/api/admin/${apiPath}`, {
    method,
    data,
    headers: { Origin: origin },
  });
}

test("roles can be created, edited, restricted, and archived on the test database", async ({
  page,
  owner,
  db,
  request,
}) => {
  const anon = await request.post("/admin/api/admin/roles", {
    data: { key: "anon-role", nameFa: "Anon", permissionKeys: ["courses.read"] },
    headers: { Origin: origin },
  });
  expect(anon.status()).toBe(404);

  await login(page, owner.phone);
  const key = `e2e${Date.now().toString(36)}`;
  const created = await admin(page, "POST", "roles", {
    key,
    nameFa: "Review desk",
    permissionKeys: ["courses.read"],
  });
  expect(created.status()).toBe(201);
  const role = (await created.json()) as { id: string };

  const renamed = await admin(page, "PATCH", `roles/${role.id}`, {
    nameFa: "Review desk edited",
    permissionKeys: ["courses.read", "articles.read"],
  });
  expect(renamed.ok()).toBeTruthy();

  const listed = await admin(page, "GET", "roles");
  expect(listed.ok()).toBeTruthy();
  const rows = (await listed.json()) as Array<{
    id: string;
    nameFa: string;
    permissions: { key: string }[];
  }>;
  const saved = rows.find((row) => row.id === role.id);
  expect(saved?.nameFa).toBe("Review desk edited");
  expect(saved?.permissions.map((item) => item.key).sort()).toEqual([
    "articles.read",
    "courses.read",
  ]);

  const archived = await admin(page, "DELETE", `roles/${role.id}`);
  expect(archived.ok()).toBeTruthy();
  const after = (await (await admin(page, "GET", "roles")).json()) as Array<{ id: string }>;
  expect(after.some((row) => row.id === role.id)).toBe(false);
  const stored = await db.adminRole.findUniqueOrThrow({ where: { id: role.id } });
  expect(stored.archivedAt).not.toBeNull();
  await db.adminRole.delete({ where: { id: role.id } });
});

test("SEO analysis and decision stay on the analyzer, without inventing a score", async ({
  page,
  owner,
  db,
}) => {
  await login(page, owner.phone);
  const overview = await admin(page, "GET", "seo/overview");
  expect(overview.ok()).toBeTruthy();
  const audit = await admin(page, "GET", "seo/content-audit");
  expect(audit.ok()).toBeTruthy();

  const analyzed = await admin(page, "POST", "seo/analyze", {
    entityType: "ARTICLE",
    title: "Isolated SEO title for operations",
    slug: "isolated-seo-title",
    body: "Short.",
  });
  expect(analyzed.ok()).toBeTruthy();
  const analysis = (await analyzed.json()) as {
    scores: { overall: number };
    issues: Array<{ id: string }>;
  };
  expect(analysis.scores.overall).toBeGreaterThanOrEqual(0);
  expect(analysis.scores.overall).toBeLessThanOrEqual(100);
  expect(analysis.issues.some((issue) => issue.id === "content-thin")).toBe(true);

  const decision = await admin(page, "POST", "seo/decision", {
    entityType: "ARTICLE",
    action: "seo_title",
    decision: "REJECTED",
    summary: "Isolated decision",
  });
  expect(decision.ok()).toBeTruthy();
  const log = await db.seoSuggestionLog.findFirst({
    where: { summary: "Isolated decision", actorId: owner.id },
  });
  expect(log?.decision).toBe("REJECTED");
  if (log) await db.seoSuggestionLog.delete({ where: { id: log.id } });
});

test("media upload is listed by the library and can be removed from the test disk", async ({
  page,
  owner,
}) => {
  await login(page, owner.phone);
  const uploaded = await page.request.post("/admin/api/admin/uploads/image", {
    multipart: {
      file: { name: "dot.png", mimeType: "image/png", buffer: png },
    },
    headers: { Origin: origin },
  });
  expect(uploaded.ok()).toBeTruthy();
  const body = (await uploaded.json()) as { url: string };
  expect(body.url).toMatch(/^\/media\/covers\/[0-9a-f-]+\.png$/);
  const filename = body.url.split("/").pop()!;

  const library = await page.request.get("/admin/api/admin/uploads/library?kind=image");
  expect(library.ok()).toBeTruthy();
  const items = ((await library.json()) as { items: Array<{ filename: string }> }).items;
  expect(items.some((item) => item.filename === filename)).toBe(true);

  await page.goto("/admin/media");
  await expect(page.getByText(filename, { exact: true })).toBeVisible();

  const root = process.env.E2E_MEDIA_ROOT;
  expect(root).toBeTruthy();
  await unlink(path.join(root!, "uploads", "covers", filename));
});

test("VOD reads assets and jobs and rejects an unknown course", async ({ page, owner }) => {
  await login(page, owner.phone);
  for (const path of ["vod-ops/overview", "vod-ops/assets", "vod-ops/jobs"]) {
    const response = await admin(page, "GET", path);
    expect(response.ok(), path).toBeTruthy();
  }
  const missing = await admin(page, "GET", "vod-ops/courses/missing-isolated-course");
  expect(missing.status()).toBe(400);
});

test("SpotPlayer reads licenses without issuing a provider license", async ({ page, owner, db }) => {
  await login(page, owner.phone);
  const token = (await page.context().cookies()).find((cookie) => cookie.name === "zharfa_session")?.value;
  expect(token).toBeTruthy();
  const headers = { Authorization: `Bearer ${token}`, "x-session-token": token! };
  const before = await db.spotPlayerLicense.count();
  const diagnostics = await page.request.get("http://127.0.0.1:4012/spotplayer/admin/diagnostics", { headers });
  expect(diagnostics.ok()).toBeTruthy();
  const licenses = await page.request.get("http://127.0.0.1:4012/spotplayer/admin/licenses", { headers });
  expect(licenses.ok()).toBeTruthy();
  const retry = await page.request.post(
    "http://127.0.0.1:4012/spotplayer/admin/licenses/missing-license/retry",
    { headers },
  );
  expect(retry.status()).toBe(404);
  expect(await db.spotPlayerLicense.count()).toBe(before);
});

test("course and article draft, edit, publish, and markdown survive a round trip", async ({
  page,
  owner,
}) => {
  await login(page, owner.phone);
  const stamp = Date.now().toString(36);
  const courseSlug = `ops-course-${stamp}`;
  const articleSlug = `ops-article-${stamp}`;
  const sentence = `Isolated markdown sentence ${stamp}`;
  let courseId: string | null = null;
  let articleId: string | null = null;
  try {
    const draft = await admin(page, "POST", "courses", {
      slug: courseSlug,
      title: "Isolated draft course",
      offerKind: "FREE",
      priceToman: 0,
      publicationStatus: "DRAFT",
      description: "Draft body for the isolated course operation.",
    });
    expect(draft.status()).toBe(201);
    courseId = ((await draft.json()) as { id: string }).id;

    const edited = await admin(page, "PATCH", `courses/${courseId}`, {
      slug: courseSlug,
      title: "Isolated published course",
      offerKind: "FREE",
      priceToman: 0,
      publicationStatus: "PUBLISHED",
      description: "Published body for the isolated course operation.",
    });
    expect(edited.ok()).toBeTruthy();
    const course = (await (await admin(page, "GET", `courses/${courseId}`)).json()) as {
      title: string;
      publicationStatus: string;
    };
    expect(course.title).toBe("Isolated published course");
    expect(course.publicationStatus).toBe("PUBLISHED");

    const article = await admin(page, "POST", "articles", {
      slug: articleSlug,
      title: "Isolated draft article",
      body: `${sentence}\n\nMore than twenty characters of markdown body.`,
      published: false,
    });
    expect(article.status()).toBe(201);
    articleId = ((await article.json()) as { id: string }).id;
    expect((await page.request.get(`/journal/${articleSlug}`)).status()).toBe(404);

    const published = await admin(page, "PATCH", `articles/${articleId}`, {
      slug: articleSlug,
      title: "Isolated published article",
      body: `# Heading\n\n${sentence}\n\n- kept as a list`,
      published: true,
    });
    expect(published.ok()).toBeTruthy();
    await page.goto(`/journal/${articleSlug}`);
    await expect(page.getByRole("heading", { level: 1, name: "Isolated published article" })).toBeVisible();
    await expect(page.getByText(sentence, { exact: true })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "kept as a list" })).toBeVisible();
  } finally {
    if (articleId) await admin(page, "DELETE", `articles/${articleId}`);
    if (courseId) await admin(page, "DELETE", `courses/${courseId}`);
  }
});

test("markdown toolbar writes bold, italic, heading, link, and table syntax", async ({
  page,
  owner,
}) => {
  await login(page, owner.phone);
  await page.goto("/admin/journal/new");
  const editor = page.locator(".md-editor textarea").first();
  await expect(editor).toBeVisible();
  await editor.click();
  await editor.fill("alpha");
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(editor).toHaveValue("**alpha**");
  await editor.fill("beta");
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await expect(editor).toHaveValue("*beta*");
  await editor.fill("gamma");
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Heading H1", exact: true }).click();
  await expect(editor).toHaveValue("# gamma");
  await editor.fill("delta");
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await expect(editor).toHaveValue("[delta](url)");
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(editor).toHaveValue(/\|/);
});

test("admin shell switches direction and stays inside the viewport", async ({ page, owner }, info) => {
  await login(page, owner.phone);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/roles");
  await expect(page.getByRole("heading", { level: 1, name: "Roles and permissions" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("roles-ltr.png"), fullPage: true });

  await page.getByRole("button", { name: "FA", exact: true }).click();
  await page.goto("/admin/roles");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "نقش‌ها و مجوزها" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("roles-rtl.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
