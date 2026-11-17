import { describe, expect, it } from "vitest";
import {
  assertNoKeyMaterialLeak,
  buildKeyObjectKey,
  contentKeyUrn,
  decryptHlsSegment,
  generateContentKeyMaterial,
  looksLikeMpegTs,
  unwrapContentKeyMaterial,
  wrapContentKeyMaterial,
} from "./content-key.js";
import { createCipheriv, randomBytes } from "node:crypto";

describe("content-key crypto", () => {
  it("generates unique random 16-byte keys and IVs", () => {
    const a = generateContentKeyMaterial();
    const b = generateContentKeyMaterial();
    expect(a.key.length).toBe(16);
    expect(a.iv.length).toBe(16);
    expect(a.keyId).not.toBe(b.keyId);
    expect(a.key.equals(b.key)).toBe(false);
    expect(a.iv.equals(b.iv)).toBe(false);
  });

  it("wraps/unwraps without exposing plaintext equality bugs", () => {
    const m = generateContentKeyMaterial();
    const wrapped = wrapContentKeyMaterial(m);
    expect(wrapped.includes(m.key.toString("hex"))).toBe(false);
    expect(wrapped.includes(m.iv.toString("hex"))).toBe(false);
    const back = unwrapContentKeyMaterial(wrapped);
    expect(back?.key.equals(m.key)).toBe(true);
    expect(back?.iv.equals(m.iv)).toBe(true);
  });

  it("keeps key object keys under key namespace, not package/hls", () => {
    const key = buildKeyObjectKey({
      assetId: "asset1",
      version: 3,
      keyId: "abcd".repeat(8),
    });
    expect(key.startsWith("assets/")).toBe(true);
    expect(key.includes("/hls/")).toBe(false);
    expect(key.includes("media")).toBe(false);
  });

  it("URN is non-HTTP deny-by-default reference", () => {
    const id = "a".repeat(32);
    const urn = contentKeyUrn(id);
    expect(urn.startsWith("urn:zharfa:vod-key:")).toBe(true);
    expect(urn.startsWith("http")).toBe(false);
  });

  it("detects key material leaks in API-shaped payloads", () => {
    const leaks = assertNoKeyMaterialLeak({
      id: "j1",
      playable: false,
      wrappedKey: "iv:tag:cipher",
    });
    expect(leaks.some((l) => l.includes("wrappedKey"))).toBe(true);
  });

  it("round-trips AES-128-CBC segment decrypt like HLS", () => {
    const key = randomBytes(16);
    const iv = randomBytes(16);
    // Fake TS-like plaintext with sync bytes
    const plain = Buffer.alloc(188 * 4, 0);
    for (let i = 0; i < 4; i++) plain[i * 188] = 0x47;
    const cipher = createCipheriv("aes-128-cbc", key, iv);
    const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
    const dec = decryptHlsSegment({ ciphertext: enc, key, iv });
    expect(looksLikeMpegTs(dec)).toBe(true);
    expect(dec.subarray(0, plain.length).equals(plain)).toBe(true);
  });
});
