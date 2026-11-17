import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildKeyObjectKey, generateContentKeyMaterial } from "./content-key.js";
import { createWorkerObjectStorage } from "./local-storage.js";
import { buildPackageObjectKey } from "./local-storage.js";

/**
 * Incomplete package/key cleanup contract used by processVideoTranscode.
 * Simulates failure after writing key + one package object — both must be removable
 * without marking a version as succeeded (DB side covered elsewhere).
 */
describe("incomplete encrypted package cleanup", () => {
  let tmp: string;
  const prev = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    backend: process.env.VIDEO_STORAGE_BACKEND,
  };

  beforeEach(async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-cleanup-"));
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

  it("deletes orphan key and package objects without leaving them as current", async () => {
    const storage = createWorkerObjectStorage();
    const material = generateContentKeyMaterial();
    const keyObjectKey = buildKeyObjectKey({
      assetId: "a1",
      version: 9,
      keyId: material.keyId,
    });
    const pkgKey = buildPackageObjectKey({
      courseId: "c1",
      assetId: "a1",
      version: 9,
      relativePath: "stream_0/index.m3u8",
    });

    const keyFile = path.join(tmp, "k.bin");
    const pkgFile = path.join(tmp, "p.m3u8");
    await writeFile(keyFile, material.key);
    await writeFile(pkgFile, "#EXTM3U\n");
    await storage.putFile("key", keyObjectKey, keyFile);
    await storage.putFile("package", pkgKey, pkgFile);

    expect(await storage.exists("key", keyObjectKey)).toBe(true);
    expect(await storage.exists("package", pkgKey)).toBe(true);

    // Simulate cleanupIncomplete
    await storage.delete("package", pkgKey);
    await storage.delete("key", keyObjectKey);

    expect(await storage.exists("key", keyObjectKey)).toBe(false);
    expect(await storage.exists("package", pkgKey)).toBe(false);
  });
});
