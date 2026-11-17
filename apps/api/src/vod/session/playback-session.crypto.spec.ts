import { describe, expect, it } from "vitest";
import {
  generatePlaybackSessionToken,
  hashIpForSession,
  hashPlaybackSessionToken,
  looksLikePlaybackSessionToken,
} from "./playback-session.crypto";

describe("playback session crypto", () => {
  it("generates unique opaque tokens", () => {
    const a = generatePlaybackSessionToken();
    const b = generatePlaybackSessionToken();
    expect(a).not.toBe(b);
    expect(looksLikePlaybackSessionToken(a)).toBe(true);
    expect(hashPlaybackSessionToken(a)).not.toBe(a);
    expect(hashPlaybackSessionToken(a)).toBe(hashPlaybackSessionToken(a));
  });

  it("HMAC-fingerprints IP without storing raw form; secret rotation changes digest", () => {
    const prev = process.env.VOD_SESSION_IP_HMAC_SECRET;
    process.env.VOD_SESSION_IP_HMAC_SECRET = "secret-a";
    const h1 = hashIpForSession("203.0.113.10");
    process.env.VOD_SESSION_IP_HMAC_SECRET = "secret-b";
    const h2 = hashIpForSession("203.0.113.10");
    process.env.VOD_SESSION_IP_HMAC_SECRET = prev;
    expect(h1).toHaveLength(64);
    expect(h1).not.toContain("203.0.113");
    expect(h1).not.toBe(h2);
  });
});
