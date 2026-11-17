import { afterEach, describe, expect, it } from "vitest";
import {
  emptyVault,
  redactVodSecrets,
  scrubSessionToken,
  sealVodVault,
  unsealVodVault,
  type VodCredentialEntry,
  type VodCredentialVault,
} from "./credential-crypto";
import {
  applyCreateSuccess,
  looksLikeOpaqueId,
  shouldRenewCredential,
} from "./session-ops";
import { nestVodFetch, safeCreateResponse } from "./nest-client";
import { clearLegacyVodCredentialCookie } from "./credential-store";

const sampleEntry = (
  overrides: Partial<VodCredentialEntry> = {},
): VodCredentialEntry => ({
  v: 1,
  userId: "user_a",
  sessionId: "sess_a_12345678",
  sessionToken: "vodsess_abcdefghijklmnopqrstuvwxyz0123456789abcd",
  courseId: "course_12345678",
  lessonId: "lesson_12345678",
  videoAssetId: "asset_12345678",
  accessMode: "student",
  expiresAt: new Date(Date.now() + 120_000).toISOString(),
  issuedAt: new Date().toISOString(),
  ...overrides,
});

describe("vod credential crypto (unit)", () => {
  const prev = process.env.SESSION_SECRET;

  afterEach(() => {
    process.env.SESSION_SECRET = prev;
  });

  it("seals and unseals a vault envelope", () => {
    process.env.SESSION_SECRET = "phase81-test-secret";
    const vault: VodCredentialVault = {
      v: 1,
      userId: "user_a",
      entries: { sess_a_12345678: sampleEntry() },
    };
    const sealed = sealVodVault(vault);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(sealed).not.toContain("vodsess_");
    const opened = unsealVodVault(sealed);
    expect(opened?.entries.sess_a_12345678?.sessionToken).toBe(
      vault.entries.sess_a_12345678!.sessionToken,
    );
  });

  it("rejects tampered ciphertext", () => {
    process.env.SESSION_SECRET = "phase81-test-secret";
    const sealed = sealVodVault({
      v: 1,
      userId: "user_a",
      entries: { sess_a_12345678: sampleEntry() },
    });
    const parts = sealed.split(".");
    const buf = Buffer.from(parts[3]!, "base64url");
    buf[0] = buf[0]! ^ 0xff;
    parts[3] = buf.toString("base64url");
    expect(unsealVodVault(parts.join("."))).toBeNull();
  });

  it("scrubs sessionToken from JSON-facing objects", () => {
    const safe = scrubSessionToken({
      sessionId: "x",
      sessionToken: "vodsess_secret",
      expiresAt: "t",
    });
    expect(safe).not.toHaveProperty("sessionToken");
  });

  it("redacts tokens from log strings", () => {
    const line = redactVodSecrets(
      'got {"sessionToken":"vodsess_abcdefghijklmnopqrstuvwxyz0123456789abcd"}',
    );
    expect(line).toContain("[REDACTED]");
  });

  it("safe create response never includes sessionToken", () => {
    const safe = safeCreateResponse({
      sessionId: "sess_a_12345678",
      sessionToken: "vodsess_abcdefghijklmnopqrstuvwxyz0123456789abcd",
      expiresAt: new Date().toISOString(),
      courseId: "course_12345678",
      lessonId: "lesson_12345678",
      videoAssetId: "asset_12345678",
      accessMode: "student",
      playable: false,
      encryption: "HLS-AES-128",
    });
    expect(JSON.stringify(safe)).not.toContain("sessionToken");
    expect(JSON.stringify(safe)).not.toContain("vodsess_");
  });

  it("rejects opaque id that looks like a URL", () => {
    expect(looksLikeOpaqueId("https://evil.example/x")).toBe(false);
    expect(looksLikeOpaqueId("course_12345678")).toBe(true);
  });

  it("renewal threshold uses issued/expires window", () => {
    expect(
      shouldRenewCredential(
        sampleEntry({
          issuedAt: new Date(Date.now() - 100_000).toISOString(),
          expiresAt: new Date(Date.now() + 10_000).toISOString(),
        }),
      ),
    ).toBe(true);
    expect(
      shouldRenewCredential(
        sampleEntry({
          issuedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 120_000).toISOString(),
        }),
      ),
    ).toBe(false);
  });

  it("applyCreateSuccess keeps token only on entry", () => {
    const { entry, response } = applyCreateSuccess("user_a", {
      sessionId: "sess_c_12345678",
      sessionToken: "vodsess_CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC",
      expiresAt: new Date(Date.now() + 120_000).toISOString(),
      courseId: "course_12345678",
      lessonId: "lesson_12345678",
      videoAssetId: "asset_12345678",
      accessMode: "student",
      playable: false,
      encryption: "HLS-AES-128",
    });
    expect(entry.sessionToken).toBeTruthy();
    expect(JSON.stringify(response)).not.toContain("sessionToken");
  });

  it("clearLegacyVodCredentialCookie sets maxAge 0", () => {
    const calls: Array<{ name: string; value: string; maxAge: number }> = [];
    clearLegacyVodCredentialCookie({
      set: (name, value, options) => {
        calls.push({ name, value, maxAge: options.maxAge });
      },
    });
    expect(calls[0]?.maxAge).toBe(0);
    expect(calls[0]?.value).toBe("");
  });

  it("emptyVault helper remains available for AEAD envelope", () => {
    expect(emptyVault("u").entries).toEqual({});
  });
});

describe("vod nest client allowlist (unit)", () => {
  it("rejects non-/vod paths and absolute URLs", async () => {
    await expect(
      nestVodFetch("tok", "https://evil.example/vod/x"),
    ).rejects.toThrow(/allowlisted|rejected/i);
    await expect(nestVodFetch("tok", "/identity/me")).rejects.toThrow(
      /allowlisted/i,
    );
  });
});
