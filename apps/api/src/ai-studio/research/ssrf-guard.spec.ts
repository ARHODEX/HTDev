import { describe, expect, it } from "vitest";
import { assertSafeResearchUrl } from "./ssrf-guard";

describe("assertSafeResearchUrl", () => {
  it("allows https allowlisted hosts", () => {
    const r = assertSafeResearchUrl("https://www.mongard.ir/courses");
    expect(r.ok).toBe(true);
  });

  it("rejects http, localhost, IPs, and off-list hosts", () => {
    expect(assertSafeResearchUrl("http://dxcode.ir/").ok).toBe(false);
    expect(assertSafeResearchUrl("https://127.0.0.1/").ok).toBe(false);
    expect(assertSafeResearchUrl("https://localhost/").ok).toBe(false);
    expect(assertSafeResearchUrl("https://evil.example/").ok).toBe(false);
    expect(
      assertSafeResearchUrl("https://user:pass@dxcode.ir/").ok,
    ).toBe(false);
  });
});
