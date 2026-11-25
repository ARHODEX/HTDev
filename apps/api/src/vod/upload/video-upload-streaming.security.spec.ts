import {
  describe,
  expect,
  it,
  beforeEach,
  afterEach,
} from "vitest";

import {
  mkdtemp,
  writeFile,
  rm,
  symlink,
  truncate,
} from "node:fs/promises";

import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  inspectVideoUploadFile,
} from "./video-upload-file";

import {
  assertVideoMasterFileHeader,
  VIDEO_MASTER_MAX_BYTES,
} from "./video-upload.rules";

describe("Streaming video upload security", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(
      path.join(tmpdir(), "dxcode-stream-test-"),
    );
  });

  afterEach(async () => {
    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  function mp4Header() {
    const bytes = Buffer.alloc(24);
    bytes.writeUInt32BE(24, 0);
    bytes.write("ftyp", 4);
    bytes.write("isom", 8);
    return bytes;
  }

  it("reads bounded headers and computes file checksum", async () => {
    const filename = path.join(root, "test.upload");

    const bytes = Buffer.concat([
      mp4Header(),
      Buffer.alloc(256 * 1024),
    ]);

    await writeFile(filename, bytes);

    const result =
      await inspectVideoUploadFile(filename);

    expect(result.header.length).toBe(64);
    expect(result.byteSize).toBe(bytes.length);

    expect(result.checksumSha256).toBe(
      createHash("sha256")
        .update(bytes)
        .digest("hex"),
    );
  });

  it("rejects empty files", async () => {
    const filename = path.join(root, "empty");
    await writeFile(filename, Buffer.alloc(0));

    await expect(
      inspectVideoUploadFile(filename),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects oversized files before streaming", async () => {
    const filename = path.join(root, "large");

    await writeFile(filename, Buffer.alloc(1));

    await truncate(
      filename,
      VIDEO_MASTER_MAX_BYTES + 1,
    );

    await expect(
      inspectVideoUploadFile(filename),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects symbolic link sources", async () => {
    const source = path.join(root, "source");
    const link = path.join(root, "link");

    await writeFile(source, mp4Header());
    await symlink(source, link);

    await expect(
      inspectVideoUploadFile(link),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects directory sources", async () => {
    await expect(
      inspectVideoUploadFile(root),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("accepts valid MP4 file headers", () => {
    expect(
      assertVideoMasterFileHeader({
        filename: "test.mp4",
        contentType: "video/mp4",
        header: mp4Header(),
        byteSize: 24,
      }).ext,
    ).toBe("mp4");
  });

  it("rejects invalid MP4 signatures", () => {
    expect(() =>
      assertVideoMasterFileHeader({
        filename: "test.mp4",
        contentType: "video/mp4",
        header: Buffer.from(
          "invalid video contents",
        ),
        byteSize: 22,
      }),
    ).toThrow();
  });

  it("rejects invalid MP4 box length", () => {
    const header = mp4Header();
    header.writeUInt32BE(5000, 0);

    expect(() =>
      assertVideoMasterFileHeader({
        filename: "test.mp4",
        header,
        byteSize: 24,
      }),
    ).toThrow();
  });

  it("rejects invalid declared sizes", () => {
    expect(() =>
      assertVideoMasterFileHeader({
        filename: "test.mp4",
        header: mp4Header(),
        byteSize: NaN,
      }),
    ).toThrow();
  });

  it("rejects unsupported file types", () => {
    expect(() =>
      assertVideoMasterFileHeader({
        filename: "test.exe",
        contentType: "application/octet-stream",
        header: mp4Header(),
        byteSize: 24,
      }),
    ).toThrow();
  });
});
