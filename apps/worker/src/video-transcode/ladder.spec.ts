import { describe, expect, it } from "vitest";
import { selectLadder } from "./ladder.js";
import { buildPackageObjectKey } from "./local-storage.js";

describe("selectLadder", () => {
  it("does not upscale above source height", () => {
    const ladder = selectLadder(720);
    expect(ladder.map((r) => r.name)).toEqual(["360p", "720p"]);
    expect(ladder.every((r) => r.height <= 728)).toBe(true);
  });

  it("includes 1080p only when source is tall enough", () => {
    expect(selectLadder(1080).map((r) => r.name)).toContain("1080p");
    expect(selectLadder(900).map((r) => r.name)).not.toContain("1080p");
  });
});

describe("buildPackageObjectKey", () => {
  it("keeps packages under private key namespace", () => {
    const key = buildPackageObjectKey({
      courseId: "c1",
      assetId: "a1",
      version: 2,
      relativePath: "stream_0/index.m3u8",
    });
    expect(key).toBe("courses/c1/assets/a1/v2/hls/stream_0/index.m3u8");
    expect(key.includes("media")).toBe(false);
  });

  it("rejects traversal in relative path", () => {
    expect(() =>
      buildPackageObjectKey({
        courseId: "c1",
        assetId: "a1",
        version: 1,
        relativePath: "../escape.m3u8",
      }),
    ).toThrow("INVALID_PACKAGE_KEY");
  });
});
