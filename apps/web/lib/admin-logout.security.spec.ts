import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  cookie: vi.fn(),
  setCookie: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mocks.cookie,
  }),
}));

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: ResponseInit) => {
      const response = Response.json(body, init);

      return Object.assign(response, {
        cookies: {
          set: mocks.setCookie,
        },
      });
    },
  },
}));

vi.mock("../../admin/src/lib/auth-constants", () => ({
  apiBaseUrl: () => "http://127.0.0.1:4000",
}));

vi.mock("../../admin/src/lib/session-cookie", () => ({
  SESSION_COOKIE_NAME: "zharfa_session",
  sessionCookieOptions: () => ({
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
  }),
}));

vi.mock("../../admin/src/lib/owner-marker", () => ({
  OWNER_MARKER_COOKIE: "owner-test-marker",
}));

vi.mock("../../admin/src/lib/csrf", async () => {
  return await import("../../admin/src/lib/csrf");
});

vi.mock("../../admin/src/lib/site-url", () => ({
  siteUrl: () => "https://dxcode.ir",
}));

import { POST } from
  "../../admin/src/app/api/auth/logout/route";

describe("Admin logout security", () => {
  function request(origin = "https://dxcode.ir") {
    return new Request(
      "https://dxcode.ir/admin/api/auth/logout",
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
    vi.stubGlobal("fetch", mocks.fetch);

    mocks.cookie.mockReturnValue({
      value: "A".repeat(43),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("blocks cross-origin logout", async () => {
    const res = await POST(
      request("https://example.invalid"),
    );

    expect(res.status).toBe(403);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });

  it("accepts successful revocation", async () => {
    mocks.fetch.mockResolvedValue(
      Response.json({ ok: true }),
    );

    const res = await POST(request());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("reports upstream failure as HTTP 503", async () => {
    mocks.fetch.mockResolvedValue(
      new Response(null, { status: 500 }),
    );

    const res = await POST(request());

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      ok: false,
      serverSessionRevoked: false,
    });
  });

  it("handles unavailable upstream", async () => {
    mocks.fetch.mockRejectedValue(
      new Error("Connection refused"),
    );

    const res = await POST(request());

    expect(res.status).toBe(503);
  });

  it("clears session and owner cookies on failure", async () => {
    mocks.fetch.mockRejectedValue(
      new Error("Timeout"),
    );

    await POST(request());

    expect(mocks.setCookie).toHaveBeenCalledTimes(2);

    expect(mocks.setCookie).toHaveBeenCalledWith(
      "zharfa_session",
      "",
      expect.objectContaining({
        maxAge: 0,
      }),
    );

    expect(mocks.setCookie).toHaveBeenCalledWith(
      "owner-test-marker",
      "",
      expect.objectContaining({
        maxAge: 0,
      }),
    );
  });

  it("does not call upstream without a session", async () => {
    mocks.cookie.mockReturnValue(undefined);

    const res = await POST(request());

    expect(res.status).toBe(200);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("sets no-store cache policy", async () => {
    mocks.fetch.mockResolvedValue(
      Response.json({ ok: true }),
    );

    const res = await POST(request());

    expect(res.headers.get("cache-control")).toBe(
      "no-store",
    );
  });
});
