import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LocalObjectStorage } from "./local-object-storage";
import {
  createObjectStorageAdapter,
  resolveVideoStorageBackendId,
} from "./object-storage.factory";
import { assertSafeObjectKey } from "./object-storage.types";

describe("assertSafeObjectKey", () => {
  it("rejects path traversal", () => {
    expect(() => assertSafeObjectKey("../etc/passwd")).toThrow(
      "INVALID_OBJECT_KEY",
    );
    expect(() => assertSafeObjectKey("/abs")).toThrow("INVALID_OBJECT_KEY");
  });

  it("accepts relative opaque keys", () => {
    expect(() =>
      assertSafeObjectKey("masters/asset1/source.mp4"),
    ).not.toThrow();
  });
});

describe("LocalObjectStorage", () => {
  let tmp: string;
  let storage: LocalObjectStorage;
  const prev = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    backend: process.env.VIDEO_STORAGE_BACKEND,
  };

  beforeEach(async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-storage-"));
    process.env.VIDEO_MASTER_ROOT = path.join(tmp, "masters");
    process.env.VIDEO_PACKAGE_ROOT = path.join(tmp, "packages");
    process.env.VIDEO_KEY_ROOT = path.join(tmp, "keys");
    process.env.VIDEO_STORAGE_BACKEND = "local";
    storage = new LocalObjectStorage();
  });

  afterEach(async () => {
    process.env.VIDEO_MASTER_ROOT = prev.master;
    process.env.VIDEO_PACKAGE_ROOT = prev.pkg;
    process.env.VIDEO_KEY_ROOT = prev.key;
    process.env.VIDEO_STORAGE_BACKEND = prev.backend;
    await rm(tmp, { recursive: true, force: true });
  });

  it("round-trips master objects without public URLs", async () => {
    const key = "masters/a1/source.mp4";
    await storage.put("master", {
      objectKey: key,
      body: Buffer.from("fake-mp4"),
      contentType: "video/mp4",
    });
    expect(await storage.exists("master", key)).toBe(true);
    const bytes = await storage.get("master", key);
    expect(bytes.toString()).toBe("fake-mp4");
    const s = await storage.stat("master", key);
    expect(s?.byteSize).toBe(8);
  });

  it("putFile/materializeToFile stream without public paths", async () => {
    const { writeFile } = await import("node:fs/promises");
    const src = path.join(tmp, "src.bin");
    await writeFile(src, Buffer.from("streamed-master"));
    const key = "courses/c1/assets/a1/source.bin";
    await storage.putFile("master", key, src, "application/octet-stream");
    const dest = path.join(tmp, "out.bin");
    await storage.materializeToFile("master", key, dest);
    const again = await storage.get("master", key);
    expect(again.toString()).toBe("streamed-master");
  });

  it("factory stays on local and refuses minio until wired", () => {
    expect(resolveVideoStorageBackendId()).toBe("local");
    expect(createObjectStorageAdapter(storage).backendId).toBe("local");
    process.env.VIDEO_STORAGE_BACKEND = "minio";
    expect(() => createObjectStorageAdapter(storage)).toThrow(/minio/);
  });
});
