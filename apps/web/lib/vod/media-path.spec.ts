import { describe, expect, it } from "vitest";
import {
  assertSafeKeyId,
  assertSafeMediaRelativePath,
  assertSafeSegment,
  assertSafeSessionId,
  assertSafeVariant,
  deliveryChannelFromAccessMode,
  MediaPathError,
  nestUpstreamPath,
} from "./media-path";

describe("media-path allowlist (unit)", () => {
  it("accepts safe session / media / key ids", () => {
    expect(assertSafeSessionId("clxxxxxxxx0123456789")).toBe(
      "clxxxxxxxx0123456789",
    );
    expect(assertSafeMediaRelativePath("master.m3u8")).toBe("master.m3u8");
    expect(assertSafeMediaRelativePath("stream_0/index.m3u8")).toBe(
      "stream_0/index.m3u8",
    );
    expect(assertSafeMediaRelativePath("stream_0/seg_00001.ts")).toBe(
      "stream_0/seg_00001.ts",
    );
    expect(assertSafeKeyId("abcdef0123456789abcdef0123456789")).toBe(
      "abcdef0123456789abcdef0123456789",
    );
    expect(assertSafeVariant("stream_1")).toBe("stream_1");
    expect(assertSafeSegment("seg_00002.ts")).toBe("seg_00002.ts");
  });

  it("rejects path traversal and malformed identifiers", () => {
    expect(() => assertSafeMediaRelativePath("../master.m3u8")).toThrow(
      MediaPathError,
    );
    expect(() => assertSafeMediaRelativePath("stream_0/../../etc/passwd")).toThrow(
      MediaPathError,
    );
    expect(() => assertSafeMediaRelativePath("https://evil/x.m3u8")).toThrow(
      MediaPathError,
    );
    expect(() => assertSafeSessionId("../x")).toThrow(MediaPathError);
    expect(() => assertSafeKeyId("not-hex")).toThrow(MediaPathError);
    expect(() => assertSafeSegment("seg_1.mp4")).toThrow(MediaPathError);
  });

  it("maps accessMode to channel and builds Nest upstream paths", () => {
    expect(deliveryChannelFromAccessMode("student")).toBe("student");
    expect(deliveryChannelFromAccessMode("owner_review")).toBe("review");
    const path = nestUpstreamPath({
      sessionId: "clsession012345678901",
      channel: "student",
      kind: "media",
      relativePath: "master.m3u8",
    });
    expect(path).toBe(
      "/vod/delivery/sessions/clsession012345678901/media/master.m3u8",
    );
    const keyPath = nestUpstreamPath({
      sessionId: "clsession012345678901",
      channel: "review",
      kind: "key",
      keyId: "abcdef0123456789abcdef0123456789",
    });
    expect(keyPath).toContain("/vod/delivery/review/sessions/");
    expect(keyPath).toContain("/keys/abcdef0123456789abcdef0123456789");
  });
});
