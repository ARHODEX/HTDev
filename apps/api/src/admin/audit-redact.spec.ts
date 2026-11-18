import { describe, expect, it } from "vitest";
import { redactAuditMetadata } from "./audit-redact";

describe("redactAuditMetadata", () => {
  it("redacts password, otp, token and apiKey fields", () => {
    const out = redactAuditMetadata({
      action: "settings.update",
      password: "hunter2",
      otp: "123456",
      apiKey: "sk-live-abcdef",
      sessionToken: "abc".repeat(20),
      before: { displayName: "Ali" },
      after: { displayName: "Sara" },
    });
    expect(out).toEqual({
      action: "settings.update",
      password: "[redacted]",
      otp: "[redacted]",
      apiKey: "[redacted]",
      sessionToken: "[redacted]",
      before: { displayName: "Ali" },
      after: { displayName: "Sara" },
    });
  });

  it("redacts long opaque bearer-like strings", () => {
    const out = redactAuditMetadata({
      note: "ok",
      blob: "A".repeat(48),
      authHeader: "Bearer super-secret-token-value",
    });
    expect(out?.blob).toBe("[redacted]");
    expect(String(out?.authHeader)).toContain("[redacted]");
    expect(out?.note).toBe("ok");
  });
});
