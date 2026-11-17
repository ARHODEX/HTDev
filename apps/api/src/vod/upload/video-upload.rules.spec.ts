import { describe, expect, it } from "vitest";
import {
  assertNotPublicMediaPath,
  assertVideoMasterPayload,
  buildMasterObjectKey,
  sanitizeOriginalFilename,
  VIDEO_MASTER_MAX_BYTES,
} from "./video-upload.rules";

function mp4Fixture(size = 64): Buffer {
  const buf = Buffer.alloc(size, 0);
  Buffer.from("ftyp").copy(buf, 4);
  return buf;
}

describe("video-upload.rules", () => {
  it("accepts magic-matched mp4", () => {
    const kind = assertVideoMasterPayload({
      contentType: "video/mp4",
      filename: "clip.mp4",
      bytes: mp4Fixture(),
    });
    expect(kind.ext).toBe("mp4");
  });

  it("rejects MIME spoof (declared mp4, not ftyp)", () => {
    expect(() =>
      assertVideoMasterPayload({
        contentType: "video/mp4",
        filename: "evil.mp4",
        bytes: Buffer.from("not-a-video"),
      }),
    ).toThrow(/هم‌خوان/);
  });

  it("rejects oversized payload", () => {
    const huge = Buffer.alloc(64, 0);
    Object.defineProperty(huge, "length", { value: VIDEO_MASTER_MAX_BYTES + 1 });
    expect(() =>
      assertVideoMasterPayload({
        contentType: "video/mp4",
        filename: "big.mp4",
        bytes: huge,
      }),
    ).toThrow(/۱۵۰/);
  });

  it("rejects path traversal in original filename sanitization", () => {
    expect(sanitizeOriginalFilename("../../etc/passwd.mp4")).toBe(
      "passwd.mp4",
    );
    expect(sanitizeOriginalFilename("a/b\\c.mp4")).toBe("c.mp4");
  });

  it("builds opaque keys without client path segments", () => {
    const key = buildMasterObjectKey({
      courseId: "course_1",
      assetId: "asset_2",
      ext: "mp4",
    });
    expect(key).toBe("courses/course_1/assets/asset_2/source.mp4");
    expect(key.includes("..")).toBe(false);
  });

  it("rejects public /media paths for instructor writes", () => {
    expect(() =>
      assertNotPublicMediaPath(
        "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
      ),
    ).toThrow(/آپلود عمومی/);
  });
});
