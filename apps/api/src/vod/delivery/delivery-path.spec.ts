import { describe, expect, it } from "vitest";
import {
  assertSafeHlsRelativePath,
  buildPackageObjectKey,
  contentTypeForHlsPath,
} from "./delivery-path";

describe("delivery-path", () => {
  it("accepts known HLS shapes", () => {
    expect(assertSafeHlsRelativePath("master.m3u8")).toBe("master.m3u8");
    expect(assertSafeHlsRelativePath("stream_0/index.m3u8")).toBe(
      "stream_0/index.m3u8",
    );
    expect(assertSafeHlsRelativePath("stream_0/seg_00001.ts")).toBe(
      "stream_0/seg_00001.ts",
    );
  });

  it("rejects traversal and arbitrary names", () => {
    expect(() => assertSafeHlsRelativePath("../secret")).toThrow();
    expect(() => assertSafeHlsRelativePath("/etc/passwd")).toThrow();
    expect(() => assertSafeHlsRelativePath("stream_0/../../keys")).toThrow();
    expect(() => assertSafeHlsRelativePath("notes.txt")).toThrow();
    expect(() => assertSafeHlsRelativePath("stream_0/raw.mp4")).toThrow();
  });

  it("builds package keys under course/asset/version only", () => {
    const key = buildPackageObjectKey({
      courseId: "course1",
      assetId: "asset1",
      version: 2,
      relativePath: "stream_0/seg_00001.ts",
    });
    expect(key).toBe(
      "courses/course1/assets/asset1/v2/hls/stream_0/seg_00001.ts",
    );
  });

  it("maps MIME types", () => {
    expect(contentTypeForHlsPath("master.m3u8")).toBe(
      "application/vnd.apple.mpegurl",
    );
    expect(contentTypeForHlsPath("stream_0/seg_00001.ts")).toBe("video/mp2t");
  });
});
