import { afterEach, describe, expect, it, vi } from "vitest";
import { OtpService } from "./otp.service";

describe("OTP cryptography", () => {
  afterEach(() => vi.unstubAllEnvs());
  const service = new OtpService({} as never);
  it("hashes and verifies using the configured pepper", () => {
    vi.stubEnv("OTP_PEPPER", "test-pepper");
    const hash = service.hashCode("004281");
    expect(hash).toHaveLength(64);
    expect(service.verifyCodeHash("004281", hash)).toBe(true);
    expect(service.verifyCodeHash("004282", hash)).toBe(false);
    vi.stubEnv("OTP_PEPPER", "different-pepper");
    expect(service.verifyCodeHash("004281", hash)).toBe(false);
  });
  it("generates six numeric digits including leading zeroes", () => {
    for (let i = 0; i < 100; i++) expect(service.generateCode()).toMatch(/^\d{6}$/);
  });
});
