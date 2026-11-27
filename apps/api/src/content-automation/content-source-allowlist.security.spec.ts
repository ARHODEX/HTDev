import {
  describe,
  expect,
  it,
} from "vitest";

import {
  assertSafeContentSourceUrl,
} from "./content-source-policy";

describe("Curated content source allowlist", () => {
  it.each([
    "docs.python.org",
    "fastapi.tiangolo.com",
    "docs.pytest.org",
    "docs.flutter.dev",
    "riverpod.dev",
    "pub.dev",
    "owasp.org",
    "cheatsheetseries.owasp.org",
  ])("accepts approved host %s", (host) => {
    expect(
      assertSafeContentSourceUrl(
        `https://${host}/`,
      ).ok,
    ).toBe(true);
  });

  it.each([
    "example.com",
    "docs.python.org.example.com",
    "unapproved.python.org",
    "www.owasp.org",
    "dxcode.ir",
    "api.x.ai",
  ])("rejects unapproved host %s", (host) => {
    expect(
      assertSafeContentSourceUrl(
        `https://${host}/`,
      ),
    ).toEqual({
      ok: false,
      reason: "host_not_allowlisted",
    });
  });
});
