import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decryptSystemSecret,
  encryptSystemSecret,
  isSystemConfigEncryptionReady,
  maskSecret,
} from "./system-config-crypto";

describe("system-config-crypto", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports encryption not ready when key missing", () => {
    vi.stubEnv("SYSTEM_CONFIG_ENCRYPTION_KEY", "");
    expect(isSystemConfigEncryptionReady()).toBe(false);
  });

  it("fails closed on encrypt without key", () => {
    vi.stubEnv("SYSTEM_CONFIG_ENCRYPTION_KEY", "short");
    expect(() => encryptSystemSecret("secret-value")).toThrow(
      /SYSTEM_CONFIG_ENCRYPTION_KEY/,
    );
  });

  it("round-trips secrets with a dedicated key", () => {
    vi.stubEnv(
      "SYSTEM_CONFIG_ENCRYPTION_KEY",
      "dev-system-config-encryption-key-32chars-min",
    );
    const plain = "sms-api-key-value-xyz";
    const enc = encryptSystemSecret(plain);
    expect(enc).not.toContain(plain);
    expect(decryptSystemSecret(enc)).toBe(plain);
  });

  it("masks secrets for API responses", () => {
    expect(maskSecret(null)).toBeNull();
    expect(maskSecret("abcd")).toBe("••••");
    expect(maskSecret("sms-api-key-value-xyz")).toBe("••••••••-xyz");
  });
});
