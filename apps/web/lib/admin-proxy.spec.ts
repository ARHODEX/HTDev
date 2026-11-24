import { afterEach, beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ token: "session" as string | undefined, purge: vi.fn(() => ["courses"]) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => state.token ? { value: state.token } : undefined }) }));
vi.mock("./site-cache", () => ({ purgeScopes: state.purge, scopesForAdminPath: () => ["courses"] }));
import { proxyAdminJson } from "./admin-proxy";
const request = () => new Request("http://localhost:3000/api/admin/courses", { method: "POST", headers: { origin: "http://localhost:3000" }, body: JSON.stringify({ title: "test" }) });
beforeEach(() => { state.token = "session"; state.purge.mockClear(); vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000"); vi.stubEnv("WEB_ORIGIN", "http://localhost:3000"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it("preserves authoritative backend permission denial without mutation side effects", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ code: "ADMIN_PERMISSION_REQUIRED" }, { status: 403 })));
  const result = await proxyAdminJson(request(), "/admin/courses", "POST"); expect(result.status).toBe(403); expect(state.purge).not.toHaveBeenCalled();
});
it("forwards only authenticated session and purges after backend success", async () => {
  const fetcher = vi.fn(async () => Response.json({ id: "course" }, { status: 201 })); vi.stubGlobal("fetch", fetcher);
  const result = await proxyAdminJson(request(), "/admin/courses", "POST"); expect(result.status).toBe(201);
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("/admin/courses"), expect.objectContaining({ cache: "no-store", headers: expect.objectContaining({ Authorization: "Bearer session" }) }));
  expect(state.purge).toHaveBeenCalledOnce();
});
it("denies absent session and cross-origin mutation before backend forwarding", async () => {
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher); state.token = undefined;
  expect((await proxyAdminJson(request(), "/admin/courses", "POST")).status).toBe(404);
  state.token = "session";
  const foreign = new Request("http://localhost:3000/api/admin/courses", { method: "POST", headers: { origin: "https://foreign.example" } });
  expect((await proxyAdminJson(foreign, "/admin/courses", "POST")).status).toBe(403); expect(fetcher).not.toHaveBeenCalled();
});
