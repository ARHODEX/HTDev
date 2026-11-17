import { spawn } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildKeyObjectKey,
  decryptHlsSegment,
  generateContentKeyMaterial,
  looksLikeMpegTs,
} from "./content-key.js";
import { buildAes128Hls } from "./ffmpeg-hls.js";
import { probeVideoFile } from "./ffprobe.js";
import { ingestHlsPackage } from "./ingest-package.js";
import { selectLadder } from "./ladder.js";
import { createWorkerObjectStorage } from "./local-storage.js";

async function makeTinyMp4(dest: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.env.FFMPEG_PATH?.trim() || "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=size=640x360:rate=15",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=44100",
        "-t",
        "1",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        dest,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let err = "";
    child.stderr.on("data", (c: Buffer) => {
      err += c.toString("utf8");
    });
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`fixture ffmpeg failed: ${err.slice(-300)}`));
    });
  });
}

describe("ffmpeg AES-128 HLS pipeline", () => {
  let tmp: string;
  const prev = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    backend: process.env.VIDEO_STORAGE_BACKEND,
  };

  beforeEach(async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-ffmpeg-"));
    process.env.VIDEO_MASTER_ROOT = path.join(tmp, "masters");
    process.env.VIDEO_PACKAGE_ROOT = path.join(tmp, "packages");
    process.env.VIDEO_KEY_ROOT = path.join(tmp, "keys");
    process.env.VIDEO_STORAGE_BACKEND = "local";
  });

  afterEach(async () => {
    process.env.VIDEO_MASTER_ROOT = prev.master;
    process.env.VIDEO_PACKAGE_ROOT = prev.pkg;
    process.env.VIDEO_KEY_ROOT = prev.key;
    process.env.VIDEO_STORAGE_BACKEND = prev.backend;
    await rm(tmp, { recursive: true, force: true });
  });

  it("encrypts HLS, separates key/package roots, decrypts a segment", async () => {
    const source = path.join(tmp, "clip.mp4");
    await makeTinyMp4(source);
    const probe = await probeVideoFile(source);
    const material = generateContentKeyMaterial();
    const outDir = path.join(tmp, "hls");
    const hls = await buildAes128Hls({
      sourceAbsPath: source,
      outputDir: outDir,
      ladder: selectLadder(probe.height).slice(0, 1),
      hasAudio: probe.hasAudio,
      material,
      workDir: tmp,
      shouldCancel: async () => false,
    });
    expect(hls.encrypted).toBe(true);

    const playlist = await readFile(
      path.join(outDir, "stream_0", "index.m3u8"),
      "utf8",
    );
    expect(playlist).toContain("METHOD=AES-128");
    expect(playlist).toContain(hls.keyUrn);
    expect(playlist).not.toMatch(/URI="https?:\/\//);
    expect(playlist).not.toContain("/media/");

    const segs = (await readdir(path.join(outDir, "stream_0"))).filter((f) =>
      f.endsWith(".ts"),
    );
    expect(segs.length).toBeGreaterThan(0);
    const cipher = await readFile(path.join(outDir, "stream_0", segs[0]!));
    // Ciphertext should not look like clear TS
    expect(looksLikeMpegTs(cipher)).toBe(false);
    const plain = decryptHlsSegment({
      ciphertext: cipher,
      key: material.key,
      iv: material.iv,
    });
    expect(looksLikeMpegTs(plain)).toBe(true);

    const storage = createWorkerObjectStorage();
    const keyObjectKey = buildKeyObjectKey({
      assetId: "a1",
      version: 1,
      keyId: material.keyId,
    });
    const keyTmp = path.join(tmp, "persist.key");
    await writeFile(keyTmp, material.key);
    await storage.putFile("key", keyObjectKey, keyTmp);

    await storage.putFile("master", "courses/c1/assets/a1/source.mp4", source);
    const ingested = await ingestHlsPackage({
      storage,
      courseId: "c1",
      assetId: "a1",
      version: 1,
      localDir: outDir,
    });
    expect(ingested.every((o) => o.objectKey.includes("/hls/"))).toBe(true);
    expect(await storage.exists("key", keyObjectKey)).toBe(true);
    expect(await storage.exists("package", keyObjectKey)).toBe(false);
    expect(
      ingested.every((o) => !o.objectKey.endsWith(".aes128")),
    ).toBe(true);
  }, 90_000);

  it("rejects non-video bytes at probe", async () => {
    const junk = path.join(tmp, "junk.bin");
    await writeFile(junk, Buffer.from("not-a-video"));
    await expect(probeVideoFile(junk)).rejects.toThrow();
  });

  it("MinIO backend stays fail-closed in worker storage", () => {
    process.env.VIDEO_STORAGE_BACKEND = "minio";
    expect(() => createWorkerObjectStorage()).toThrow(/minio/);
  });

  it("asset/version isolation in key paths", () => {
    const a = buildKeyObjectKey({
      assetId: "assetA",
      version: 1,
      keyId: "b".repeat(32),
    });
    const b = buildKeyObjectKey({
      assetId: "assetB",
      version: 1,
      keyId: "b".repeat(32),
    });
    const c = buildKeyObjectKey({
      assetId: "assetA",
      version: 2,
      keyId: "b".repeat(32),
    });
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });
});
