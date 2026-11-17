import { describe, expect, it } from "vitest";
import { rewriteNestPlaylistToBff } from "./bff-playlist-rewrite";
import { MediaPathError } from "./media-path";

const SID = "clsession012345678901";
const KEY = "abcdef0123456789abcdef0123456789";

describe("rewriteNestPlaylistToBff (unit)", () => {
  it("rewrites master playlist media URIs to same-origin BFF", () => {
    const nest = [
      "#EXTM3U",
      "#EXT-X-STREAM-INF:BANDWIDTH=800000",
      `/vod/delivery/sessions/${SID}/media/stream_0/index.m3u8`,
    ].join("\n");
    const out = rewriteNestPlaylistToBff(nest, {
      sessionId: SID,
      channel: "student",
    });
    expect(out).toContain(
      `/api/vod/delivery/sessions/${SID}/media/stream_0/index.m3u8`,
    );
    // Nest absolute prefix must not remain (avoid false match on /api/vod/...).
    expect(out).not.toMatch(/(^|\n)\/vod\/delivery\/sessions\//);
  });

  it("rewrites variant playlist key + segment URIs", () => {
    const nest = [
      "#EXTM3U",
      `#EXT-X-KEY:METHOD=AES-128,URI="/vod/delivery/sessions/${SID}/keys/${KEY}",IV=0x01`,
      "#EXTINF:4.0,",
      `/vod/delivery/sessions/${SID}/media/stream_0/seg_00001.ts`,
    ].join("\n");
    const out = rewriteNestPlaylistToBff(nest, {
      sessionId: SID,
      channel: "student",
    });
    expect(out).toContain(
      `URI="/api/vod/delivery/sessions/${SID}/keys/${KEY}"`,
    );
    expect(out).toContain(
      `/api/vod/delivery/sessions/${SID}/media/stream_0/seg_00001.ts`,
    );
  });

  it("fail-closed on foreign or escaped URIs", () => {
    expect(() =>
      rewriteNestPlaylistToBff(
        `#EXTM3U\nhttps://evil.example/seg.ts`,
        { sessionId: SID, channel: "student" },
      ),
    ).toThrow(MediaPathError);

    expect(() =>
      rewriteNestPlaylistToBff(
        `#EXTM3U\n/vod/delivery/sessions/otherSessionXXXX/media/stream_0/seg_00001.ts`,
        { sessionId: SID, channel: "student" },
      ),
    ).toThrow(MediaPathError);

    expect(() =>
      rewriteNestPlaylistToBff(
        `#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="https://evil/key"`,
        { sessionId: SID, channel: "student" },
      ),
    ).toThrow(MediaPathError);
  });
});
