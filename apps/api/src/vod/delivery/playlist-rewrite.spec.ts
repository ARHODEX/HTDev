import { describe, expect, it } from "vitest";
import { rewriteHlsPlaylist } from "./playlist-rewrite";

describe("rewriteHlsPlaylist", () => {
  const keyId = "a".repeat(32);

  it("rewrites master variant refs and key URN", () => {
    const src = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${keyId}",IV=0x${"b".repeat(32)}`,
      "#EXT-X-STREAM-INF:BANDWIDTH=800000",
      "stream_0/index.m3u8",
      "",
    ].join("\n");

    const out = rewriteHlsPlaylist(src, {
      mediaBasePath: "/vod/delivery/sessions/s1/media",
      keyUrl: `/vod/delivery/sessions/s1/keys/${keyId}`,
      expectedKeyId: keyId,
    });

    expect(out).toContain(
      `#EXT-X-KEY:METHOD=AES-128,URI="/vod/delivery/sessions/s1/keys/${keyId}",IV=0x${"b".repeat(32)}`,
    );
    expect(out).toContain("/vod/delivery/sessions/s1/media/stream_0/index.m3u8");
    expect(out).not.toContain("urn:zharfa:vod-key:");
    expect(out).not.toContain(".data/vod");
  });

  it("rewrites variant segment refs under variant media base", () => {
    const src = [
      "#EXTM3U",
      `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${keyId}",IV=0x${"c".repeat(32)}`,
      "#EXTINF:4.0,",
      "seg_00001.ts",
      "#EXT-X-ENDLIST",
    ].join("\n");

    const out = rewriteHlsPlaylist(src, {
      mediaBasePath: "/vod/delivery/sessions/s1/media/stream_0",
      keyUrl: `/vod/delivery/sessions/s1/keys/${keyId}`,
      expectedKeyId: keyId,
    });

    expect(out).toContain(
      "/vod/delivery/sessions/s1/media/stream_0/seg_00001.ts",
    );
    expect(out).toContain("METHOD=AES-128");
  });

  it("rejects mismatched keyId", () => {
    const src = `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${"d".repeat(32)}"`;
    expect(() =>
      rewriteHlsPlaylist(src, {
        mediaBasePath: "/m",
        keyUrl: "/k",
        expectedKeyId: keyId,
      }),
    ).toThrow();
  });

  it("rejects path traversal in playlist refs", () => {
    const src = ["#EXTM3U", "../etc/passwd"].join("\n");
    expect(() =>
      rewriteHlsPlaylist(src, {
        mediaBasePath: "/m",
        keyUrl: `/k/${keyId}`,
        expectedKeyId: keyId,
      }),
    ).toThrow();
  });

  it("rejects URI-bearing HLS comment tags (M1)", () => {
    const poisoned = [
      `#EXT-X-MEDIA:TYPE=AUDIO,URI="https://evil/a.m3u8"`,
      `#EXT-X-MAP:URI="https://evil/init.mp4"`,
      `#EXT-X-SESSION-KEY:METHOD=AES-128,URI="https://evil/k"`,
      `# note with :// sneak`,
    ];
    for (const line of poisoned) {
      expect(() =>
        rewriteHlsPlaylist(`#EXTM3U\n${line}\nseg_00001.ts`, ctxBase()),
      ).toThrow(/URI|غیرمجاز/);
    }
  });

  it("allows safe comment tags without URI", () => {
    const src = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-TARGETDURATION:4",
      `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${keyId}",IV=0x${"c".repeat(32)}`,
      "#EXTINF:4.0,",
      "seg_00001.ts",
      "#EXT-X-ENDLIST",
    ].join("\n");
    const out = rewriteHlsPlaylist(src, ctxBase());
    expect(out).toContain("#EXT-X-VERSION:3");
    expect(out).toContain("/m/seg_00001.ts");
  });
});

function ctxBase() {
  return {
    mediaBasePath: "/m",
    keyUrl: `/k/${"a".repeat(32)}`,
    expectedKeyId: "a".repeat(32),
  };
}