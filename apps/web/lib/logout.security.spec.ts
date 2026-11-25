import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mocks.getCookie,
  }),
}));

vi.mock("./site-url", () => ({
  siteUrl: () => "https://dxcode.ir",
}));

import { POST } from "../app/api/auth/logout/route";

describe("Web logout route security", () => {
  const token = "A".repeat(43);

  function request(origin = "https://dxcode.ir") {
    return new Request(
      "https://dxcode.ir/api/auth/logout",
      {
        method: "POST",
        headers: { origin },
      },
    );
  }

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("WEB_ORIGIN", "https://dxcode.ir");
    vi.stubEnv("ALLOW_INSECURE_HTTP", "false");

    vi.stubGlobal("fetch", mocks.fetch);

    mocks.getCookie.mockReturnValue({
      value: token,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("rejects cross-origin logout before API access", async () => {
    const result = await POST(
      request("https://example.invalid"),
    );

    expect(result.status).toBe(403);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("returns success after confirmed revocation", async () => {
    mocks.fetch.mockResolvedValue(
      Response.json({ ok: true }),
    );

    const result = await POST(request());

    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ ok: true });

    expect(mocks.fetch).toHaveBeenCalledTimes(1);

    expect(mocks.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/identity/logout"),
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: `Bearer ${token}`,
        }),
      }),
    );
  });

  it("clears the session cookie after success", async () => {
    mocks.fetch.mockResolvedValue(
      Response.json({ ok: true }),
    );

    const result = await POST(request());

    const cookie = result.headers.get("set-cookie") ?? "";

    expect(cookie).toContain("zharfa_session=");
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it("returns 503 when upstream returns 500", async () => {
    mocks.fetch.mockResolvedValue(
      new Response(null, { status: 500 }),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);

    expect(await result.json()).toMatchObject({
      ok: false,
      localSessionCleared: true,
      serverSessionRevoked: false,
    });
  });

  it("returns 503 when upstream is unreachable", async () => {
    mocks.fetch.mockRejectedValue(
      new Error("Connection refused"),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);
    expect(await result.json()).toMatchObject({
      ok: false,
      serverSessionRevoked: false,
    });
  });

  it("clears local cookies even when upstream fails", async () => {
    mocks.fetch.mockRejectedValue(
      new Error("Simulated timeout"),
    );

    const result = await POST(request());

    const cookie = result.headers.get("set-cookie") ?? "";

    expect(result.status).toBe(503);
    expect(cookie).toContain("zharfa_session=");
    expect(cookie).toMatch(/Max-Age=0/i);
  });

  it("does not contact upstream without a session", async () => {
    mocks.getCookie.mockReturnValue(undefined);

    const result = await POST(request());

    expect(result.status).toBe(200);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("prevents caching of logout responses", async () => {
    mocks.fetch.mockResolvedValue(
      Response.json({ ok: true }),
    );

    const result = await POST(request());

    expect(result.headers.get("cache-control")).toBe(
      "no-store",
    );
  });
});
