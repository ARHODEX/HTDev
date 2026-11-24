import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { allowedOrderTransitions, canAccessAdminPath, fetchAdminPermissions, permissionForAdminPath } from "./admin-rbac";

const session = vi.hoisted(() => ({ user: null as any, token: "test-token" as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => session.token ? { value: session.token } : undefined }) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("./session", () => ({ fetchCurrentUser: async () => session.user }));
import { requireAdminPage } from "../components/admin/require-owner";
import { assertAdminBffAccess } from "./admin-bff-auth";

function permissions(keys: string[] = [], isStaff = true) { return { rbacEnabled: true, isOwner: false, isStaff, permissionVersion: 1, permissions: keys, roleKeys: [] }; }
function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }); }

beforeEach(() => { session.user = { id: "staff", role: "STUDENT" }; session.token = "test-token"; vi.stubEnv("ADMIN_RBAC_V1", "true"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("page policy", () => {
  it("keeps write and read independent and unknown paths denied", () => {
    expect(canAccessAdminPath("/admin/courses/new", ["courses.read"])).toBe(false);
    expect(canAccessAdminPath("/admin/courses/new", ["courses.write"])).toBe(true);
    expect(canAccessAdminPath("/admin/courses/course-1", ["courses.read"])).toBe(true);
    expect(canAccessAdminPath("/admin/future-endpoint", ["dashboard.read"])).toBe(false);
    expect(permissionForAdminPath("/admin/account")).toEqual([]);
  });
  it("supports actual finance and role alternative permissions", () => {
    expect(canAccessAdminPath("/admin/settlements", ["instructor_finance.read"])).toBe(true);
    expect(canAccessAdminPath("/admin/settlements", ["settlements.read"])).toBe(false);
    expect(canAccessAdminPath("/admin/roles", ["roles.manage"])).toBe(true);
    expect(canAccessAdminPath("/admin/vod-migration", ["vod.migration.review"])).toBe(true);
  });
  it("separates refund and manual paid transitions", () => {
    const statuses = ["PAID", "CANCELED", "REFUNDED"];
    expect(allowedOrderTransitions(statuses, ["orders.update"], false)).toEqual(["CANCELED"]);
    expect(allowedOrderTransitions(statuses, ["orders.refund"], false)).toEqual(["REFUNDED"]);
    expect(allowedOrderTransitions(statuses, [], true)).toEqual(statuses);
  });
  it("guards every admin page independently of cached layouts", () => {
    let count = 0;
    function check(directory: string) {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const file = join(directory, entry.name);
        if (entry.isDirectory()) check(file);
        else if (entry.name === "page.tsx") {
          const source = readFileSync(file, "utf8");
          expect(source, file).toMatch(/await requireAdminPage\("\/admin[^"]*"\)/);
          expect(source, file).not.toMatch(/^"use client"/);
          count++;
        }
      }
    }
    check(join(process.cwd(), "app/admin"));
    expect(count).toBeGreaterThanOrEqual(54);
  });
});

describe("server-rendered page authorization", () => {
  it.each(["true", "false", ""])('keeps OWNER access with flag "%s"', async (flag) => {
    vi.stubEnv("ADMIN_RBAC_V1", flag); session.user = { id: "owner", role: "OWNER" };
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect((await requireAdminPage("/admin/roles")).authz?.isOwner).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each(["STUDENT", "INSTRUCTOR"])("denies ordinary %s without membership", async (role) => {
    session.user.role = role; vi.stubGlobal("fetch", vi.fn(async () => json({}, 404)));
    await expect(requireAdminPage("/admin")).rejects.toThrow("NOT_FOUND");
  });
  it("denies STAFF with flag off before permission resolution", async () => {
    vi.stubEnv("ADMIN_RBAC_V1", "false"); const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(requireAdminPage("/admin/tickets")).rejects.toThrow("NOT_FOUND"); expect(fetcher).not.toHaveBeenCalled();
  });
  it("allows domain page, denies cross-domain data and sees revocation next request", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(permissions(["tickets.read"]))).mockResolvedValueOnce(json(permissions(["tickets.read"]))).mockResolvedValueOnce(json(permissions([])));
    vi.stubGlobal("fetch", fetcher);
    await expect(requireAdminPage("/admin/tickets")).resolves.toBeTruthy();
    await expect(requireAdminPage("/admin/orders")).rejects.toThrow("NOT_FOUND");
    await expect(requireAdminPage("/admin/tickets")).rejects.toThrow("NOT_FOUND");
    expect(fetcher).toHaveBeenLastCalledWith(expect.stringContaining("/admin/me/permissions"), expect.objectContaining({ cache: "no-store" }));
  });
  it("fails closed on backend outage", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    await expect(fetchAdminPermissions("x")).resolves.toBeNull();
    await expect(requireAdminPage("/admin")).rejects.toThrow("NOT_FOUND");
  });
});

describe("web-only BFF authorization", () => {
  it("requires a session", async () => { session.token = undefined; expect(await assertAdminBffAccess("uploads.manage")).toEqual({ ok: false, status: 404 }); });
  it("allows OWNER with flag disabled", async () => { vi.stubEnv("ADMIN_RBAC_V1", "false"); vi.stubGlobal("fetch", vi.fn(async () => json({ user: { role: "OWNER" } }))); expect(await assertAdminBffAccess("cache.purge")).toEqual({ ok: true }); });
  it("requires the independent upload/cache grant", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => json(url.endsWith("/identity/me") ? { user: { role: "STUDENT" } } : permissions(["uploads.manage"]))));
    expect(await assertAdminBffAccess("uploads.manage")).toEqual({ ok: true });
    expect(await assertAdminBffAccess("cache.purge")).toEqual({ ok: false, status: 403 });
  });
  it("denies disabled membership", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/identity/me") ? json({ user: { role: "STUDENT" } }) : json({}, 404)));
    expect(await assertAdminBffAccess("uploads.manage")).toEqual({ ok: false, status: 404 });
  });
});
