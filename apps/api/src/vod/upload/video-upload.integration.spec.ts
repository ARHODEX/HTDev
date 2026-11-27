import { afterEach as streamingAfterEach } from "vitest";
import { mkdtemp, rm, symlink, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LessonReviewStatus,
  VideoAssetStatus,
} from "@zharfa/database";
import { LocalObjectStorage } from "../storage/local-object-storage";
import { VideoUploadService } from "./video-upload.service";

function mp4Fixture(size = 128): Buffer {
  const buf = Buffer.alloc(size, 0);
  Buffer.from("ftyp").copy(buf, 4);
  return buf;
}

type AssetRow = {
  id: string;
  courseId: string;
  lessonId: string | null;
  uploadedByUserId: string | null;
  uploadedByProfileId: string | null;
  status: VideoAssetStatus;
  originalFilename: string | null;
  contentType: string | null;
  byteSize: bigint | null;
  checksumSha256: string | null;
  storageBackend: string;
  masterObjectKey: string | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function makePrismaMock(state: {
  assignments: Set<string>;
  lessons: Map<string, {
    id: string;
    courseId: string;
    submittedByProfileId: string | null;
    reviewStatus: LessonReviewStatus;
  }>;
  assets: Map<string, AssetRow>;
}) {
  let seq = 0;
  return {
    courseInstructor: {
      findUnique: vi.fn(async ({ where }: { where: { courseId_instructorProfileId: { courseId: string; instructorProfileId: string } } }) => {
        const key = `${where.courseId_instructorProfileId.courseId}:${where.courseId_instructorProfileId.instructorProfileId}`;
        return state.assignments.has(key) ? { id: "ci1" } : null;
      }),
    },
    lesson: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return state.lessons.get(where.id) ?? null;
      }),
    },
    videoAsset: {
      create: vi.fn(async ({ data }: { data: Partial<AssetRow> }) => {
        const id = `asset_${++seq}`;
        const row: AssetRow = {
          id,
          courseId: data.courseId!,
          lessonId: data.lessonId ?? null,
          uploadedByUserId: data.uploadedByUserId ?? null,
          uploadedByProfileId: data.uploadedByProfileId ?? null,
          status: data.status ?? VideoAssetStatus.UPLOADING,
          originalFilename: data.originalFilename ?? null,
          contentType: data.contentType ?? null,
          byteSize: data.byteSize ?? null,
          checksumSha256: data.checksumSha256 ?? null,
          storageBackend: data.storageBackend ?? "local",
          masterObjectKey: data.masterObjectKey ?? null,
          errorMessage: data.errorMessage ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.assets.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<AssetRow> }) => {
        const cur = state.assets.get(where.id);
        if (!cur) throw new Error("missing");
        const next = { ...cur, ...data, updatedAt: new Date() };
        state.assets.set(where.id, next);
        return next;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return state.assets.get(where.id) ?? null;
      }),
      findMany: vi.fn(async () => [...state.assets.values()]),
    },
  };
}

describe("VideoUploadService integration", () => {
  let tmp: string;
  let storage: LocalObjectStorage;
  let state: {
    assignments: Set<string>;
    lessons: Map<string, {
      id: string;
      courseId: string;
      submittedByProfileId: string | null;
      reviewStatus: LessonReviewStatus;
    }>;
    assets: Map<string, AssetRow>;
  };
  let service: VideoUploadService;
  const prev = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    backend: process.env.VIDEO_STORAGE_BACKEND,
  };

  beforeEach(async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-upload-"));
    process.env.VIDEO_MASTER_ROOT = path.join(tmp, "masters");
    process.env.VIDEO_PACKAGE_ROOT = path.join(tmp, "packages");
    process.env.VIDEO_KEY_ROOT = path.join(tmp, "keys");
    process.env.VIDEO_STORAGE_BACKEND = "local";
    storage = new LocalObjectStorage();
    state = {
      assignments: new Set(["courseA:profileA"]),
      lessons: new Map([
        [
          "lessonA",
          {
            id: "lessonA",
            courseId: "courseA",
            submittedByProfileId: "profileA",
            reviewStatus: LessonReviewStatus.DRAFT,
          },
        ],
        [
          "lessonB",
          {
            id: "lessonB",
            courseId: "courseB",
            submittedByProfileId: "profileB",
            reviewStatus: LessonReviewStatus.DRAFT,
          },
        ],
      ]),
      assets: new Map(),
    };
    service = new VideoUploadService(
      makePrismaMock(state) as never,
      storage,
    );
  });

  afterEach(async () => {
    process.env.VIDEO_MASTER_ROOT = prev.master;
    process.env.VIDEO_PACKAGE_ROOT = prev.pkg;
    process.env.VIDEO_KEY_ROOT = prev.key;
    process.env.VIDEO_STORAGE_BACKEND = prev.backend;
    await rm(tmp, { recursive: true, force: true });
  });

  it("uploads master into private root, not package root, without public URL", async () => {
    const dto = await service.uploadMaster({
      instructorProfileId: "profileA",
      userId: "userA",
      courseId: "courseA",
      lessonId: "lessonA",
      filename: "clip.mp4",
      contentType: "video/mp4",
      absoluteSourcePath: await createStreamingFixture(),
    });
    expect(dto.status).toBe(VideoAssetStatus.UPLOADED);
    expect(dto).not.toHaveProperty("masterObjectKey");
    expect(JSON.stringify(dto)).not.toMatch(/\/media\//);

    const row = [...state.assets.values()][0]!;
    expect(row.masterObjectKey).toMatch(/^courses\/courseA\/assets\//);
    expect(await storage.exists("master", row.masterObjectKey!)).toBe(true);
    expect(await storage.exists("package", row.masterObjectKey!)).toBe(false);
  });

  it("rejects upload when CourseInstructor assignment missing (ownership)", async () => {
    await expect(
      service.uploadMaster({
        instructorProfileId: "profileX",
        userId: "userX",
        courseId: "courseA",
        absoluteSourcePath: await createStreamingFixture(),
        filename: "clip.mp4",
        contentType: "video/mp4",
      }),
    ).rejects.toThrow();
    expect(state.assets.size).toBe(0);
  });

  it("isolates instructors: cannot attach to another instructor lesson", async () => {
    const dto = await service.uploadMaster({
      instructorProfileId: "profileA",
      userId: "userA",
      courseId: "courseA",
      absoluteSourcePath: await createStreamingFixture(),
      filename: "clip.mp4",
      contentType: "video/mp4",
    });
    await expect(
      service.attachToDraftLesson({
        instructorProfileId: "profileA",
        assetId: dto.id,
        lessonId: "lessonB",
      }),
    ).rejects.toThrow();
  });

  it("rejects incomplete attach when status is not UPLOADED", async () => {
    const asset = await service.uploadMaster({
      instructorProfileId: "profileA",
      userId: "userA",
      courseId: "courseA",
      absoluteSourcePath: await createStreamingFixture(),
      filename: "clip.mp4",
      contentType: "video/mp4",
    });
    const row = state.assets.get(asset.id)!;
    row.status = VideoAssetStatus.UPLOADING;
    await expect(
      service.attachToDraftLesson({
        instructorProfileId: "profileA",
        assetId: asset.id,
        lessonId: "lessonA",
      }),
    ).rejects.toThrow(/کامل/);
  });

  it("rejects path traversal object keys at storage layer", async () => {
    await expect(
      storage.put("master", {
        objectKey: "../escape.mp4",
        body: Buffer.from("x"),
      }),
    ).rejects.toThrow("INVALID_OBJECT_KEY");
  });

  it("rejects symlink escape out of master root", async () => {
    const outside = path.join(tmp, "outside");
    await mkdir(outside, { recursive: true });
    await writeFile(path.join(outside, "secret.txt"), "secret");
    const masterRoot = process.env.VIDEO_MASTER_ROOT!;
    await mkdir(masterRoot, { recursive: true });
    await symlink(outside, path.join(masterRoot, "linkout"));
    await expect(
      storage.put("master", {
        objectKey: "linkout/secret.txt",
        body: Buffer.from("overwrite"),
      }),
    ).rejects.toThrow("INVALID_OBJECT_KEY");
  });

  it("supports concurrent uploads to distinct asset keys", async () => {
    const results = await Promise.all([
      service.uploadMaster({
        instructorProfileId: "profileA",
        userId: "userA",
        courseId: "courseA",
        absoluteSourcePath: await createStreamingFixture(200),
        filename: "a.mp4",
        contentType: "video/mp4",
      }),
      service.uploadMaster({
        instructorProfileId: "profileA",
        userId: "userA",
        courseId: "courseA",
        absoluteSourcePath: await createStreamingFixture(220),
        filename: "b.mp4",
        contentType: "video/mp4",
      }),
    ]);
    expect(results).toHaveLength(2);
    expect(new Set(results.map((r) => r.id)).size).toBe(2);
    expect(results.every((r) => r.status === VideoAssetStatus.UPLOADED)).toBe(
      true,
    );
  });

  it("never mutates Lesson.activeVideoAssetId / playbackProvider (Phase 3)", async () => {
    const prisma = makePrismaMock(state) as ReturnType<typeof makePrismaMock> & {
      lesson: { update: ReturnType<typeof vi.fn> };
    };
    prisma.lesson.update = vi.fn();
    const svc = new VideoUploadService(prisma as never, storage);
    await svc.uploadMaster({
      instructorProfileId: "profileA",
      userId: "userA",
      courseId: "courseA",
      lessonId: "lessonA",
      absoluteSourcePath: await createStreamingFixture(),
      filename: "clip.mp4",
      contentType: "video/mp4",
    });
    expect(prisma.lesson.update).not.toHaveBeenCalled();
    const row = [...state.assets.values()][0]!;
    expect(row.status).toBe(VideoAssetStatus.UPLOADED);
  });
});


async function createStreamingFixture(
  size = 128,
): Promise<string> {
  const fs = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const crypto = await import("node:crypto");

  if (!streamFixtureRoot) {
    streamFixtureRoot = await fs.mkdtemp(
      path.join(
        os.tmpdir(),
        "dxcode-stream-integration-",
      ),
    );
  }

  const filename = path.join(
    streamFixtureRoot,
    `${crypto.randomUUID()}.upload`,
  );

  const bytes = Buffer.alloc(
    Math.max(size, 24),
  );

  bytes.writeUInt32BE(24, 0);
  bytes.write("ftyp", 4);
  bytes.write("isom", 8);

  await fs.writeFile(filename, bytes, {
    mode: 0o600,
    flag: "wx",
  });

  return filename;
}

let streamFixtureRoot: string | undefined;

streamingAfterEach(async () => {
  if (streamFixtureRoot) {
    const fs = await import("node:fs/promises");

    await fs.rm(streamFixtureRoot, {
      recursive: true,
      force: true,
    });

    streamFixtureRoot = undefined;
  }
});
