import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

vi.mock("../../../web/lib/site-url", () => ({
  siteUrl: () => "https://dxcode.ir",
}));

vi.mock("../../../admin/src/lib/site-url", () => ({
  siteUrl: () => "https://dxcode.ir",
}));

import {
  assertSameOrigin as webCsrf,
} from "../../../web/lib/csrf";

import {
  assertSameOrigin as adminCsrf,
} from "../../../admin/src/lib/csrf";

describe.each([
  ["Web", webCsrf],
  ["Admin", adminCsrf],
] as const)("%s CSRF security", (_, check) => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("WEB_ORIGIN", "https://dxcode.ir");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function request(headers: Record<string, string>) {
    return new Request("https://dxcode.ir/api/auth/logout", {
      method: "POST",
      headers,
    });
  }

  it("accepts the configured origin", () => {
    expect(check(request({
      origin: "https://dxcode.ir",
    }))).toBeNull();
  });

  it("rejects a foreign origin", () => {
    expect(check(request({
      origin: "https://example.invalid",
    }))?.status).toBe(403);
  });

  it("rejects missing origin and referer in production", () => {
    expect(check(request({}))?.status).toBe(403);
  });

  it("rejects null origin despite a valid referer", () => {
    expect(check(request({
      origin: "null",
      referer: "https://dxcode.ir/dashboard",
    }))?.status).toBe(403);
  });

  it("rejects malformed origin despite a valid referer", () => {
    expect(check(request({
      origin: "invalid-origin",
      referer: "https://dxcode.ir/dashboard",
    }))?.status).toBe(403);
  });

  it("rejects an origin containing a URL path", () => {
    expect(check(request({
      origin: "https://dxcode.ir/dashboard",
    }))?.status).toBe(403);
  });

  it("rejects a foreign origin despite a valid referer", () => {
    expect(check(request({
      origin: "https://example.invalid",
      referer: "https://dxcode.ir/dashboard",
    }))?.status).toBe(403);
  });

  it("accepts valid referer when origin is absent", () => {
    expect(check(request({
      referer: "https://dxcode.ir/dashboard",
    }))).toBeNull();
  });

  it("rejects lookalike domains", () => {
    expect(check(request({
      origin: "https://dxcode.ir.example.invalid",
    }))?.status).toBe(403);
  });

  it("rejects insecure HTTP origin", () => {
    expect(check(request({
      origin: "http://dxcode.ir",
    }))?.status).toBe(403);
  });
});
