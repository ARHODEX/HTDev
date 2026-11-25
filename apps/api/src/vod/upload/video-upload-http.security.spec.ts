import "reflect-metadata";

import {
  describe,
  expect,
  it,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
} from "vitest";

import {
  ForbiddenException,
  BadRequestException,
  ValidationPipe,
  type INestApplication,
  type ExecutionContext,
} from "@nestjs/common";

import { Test } from "@nestjs/testing";

import {
  readFile,
  readdir,
} from "node:fs/promises";

import { VideoUploadController } from "./video-upload.controller";
import { VideoUploadService } from "./video-upload.service";
import { VideoUploadGuard } from "./video-upload.guard";
import { InstructorGuard } from "../../instructor/instructor.guard";

import {
  VideoUploadCapacityInterceptor,
} from "./video-upload-capacity.interceptor";

import {
  VideoUploadCleanupInterceptor,
} from "./video-upload-cleanup.interceptor";

import {
  VIDEO_UPLOAD_TEMP_ROOT,
} from "./video-upload-temp";

describe("Video upload HTTP multipart security", () => {
  let app: INestApplication;
  let base: string;

  const assignment = vi.fn();

  const uploadMaster = vi.fn(
    async (input: {
      absoluteSourcePath: string;
    }) => {
      const bytes = await readFile(
        input.absoluteSourcePath,
      );

      return {
        id: "synthetic-asset",
        byteSize: bytes.length,
      };
    },
  );

  function mp4(): Uint8Array<ArrayBuffer> {
    const bytes = Buffer.alloc(128);

    bytes.writeUInt32BE(24, 0);
    bytes.write("ftyp", 4);
    bytes.write("isom", 8);

    const result = new Uint8Array(
      new ArrayBuffer(bytes.length),
    );

    result.set(bytes);

    return result;
  }

  function form() {
    const data = new FormData();

    data.append(
      "file",
      new Blob([mp4()], {
        type: "video/mp4",
      }),
      "test.mp4",
    );

    return data;
  }

  async function upload(
    data: FormData,
    authenticated = true,
  ) {
    return fetch(
      `${base}/instructor/me/courses/course-test/video-assets`,
      {
        method: "POST",
        headers: authenticated
          ? { "x-test-auth": "synthetic" }
          : {},
        body: data,
        signal: AbortSignal.timeout(5000),
      },
    );
  }

  async function files() {
    try {
      return await readdir(
        VIDEO_UPLOAD_TEMP_ROOT,
      );
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException).code === "ENOENT"
      ) {
        return [];
      }

      throw error;
    }
  }

  async function assertCleanup() {
    await vi.waitFor(
      async () => {
        expect(await files()).toEqual([]);
      },
      {
        timeout: 3000,
        interval: 50,
      },
    );
  }

  beforeAll(async () => {
    const module = await Test
      .createTestingModule({
        controllers: [
          VideoUploadController,
        ],

        providers: [
          VideoUploadGuard,
          VideoUploadCapacityInterceptor,
          VideoUploadCleanupInterceptor,

          {
            provide: VideoUploadService,
            useValue: {
              assertCourseAssignment: assignment,
              uploadMaster,
            },
          },
        ],
      })
      .overrideGuard(InstructorGuard)
      .useValue({
        canActivate: (
          context: ExecutionContext,
        ) => {
          const req = context
            .switchToHttp()
            .getRequest();

          if (
            req.headers["x-test-auth"] !== "synthetic"
          ) {
            throw new ForbiddenException();
          }

          req.user = {
            id: "synthetic-user",
          };

          req.instructorProfileId =
            "synthetic-profile";

          return true;
        },
      })
      .compile();

    app = module.createNestApplication({
      logger: false,
    });

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.listen(0, "127.0.0.1");

    base = await app.getUrl();
  });

  beforeEach(() => {
    assignment.mockReset();
    assignment.mockResolvedValue({
      courseId: "course-test",
    });

    uploadMaster.mockClear();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("rejects anonymous multipart uploads", async () => {
    const response = await upload(form(), false);

    expect(response.status).toBe(403);

    expect(assignment).not.toHaveBeenCalled();
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("rejects unauthorized course uploads before ingest", async () => {
    assignment.mockRejectedValueOnce(
      new ForbiddenException(),
    );

    const response = await upload(form());

    expect(response.status).toBe(403);
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("accepts an authorized multipart upload", async () => {
    const response = await upload(form());

    expect(response.status).toBe(201);

    expect(await response.json()).toMatchObject({
      id: "synthetic-asset",
      byteSize: 128,
    });

    expect(uploadMaster).toHaveBeenCalledTimes(1);

    await assertCleanup();
  });

  it("rejects multiple uploaded files", async () => {
    const data = form();

    data.append(
      "file",
      new Blob([mp4()], {
        type: "video/mp4",
      }),
      "second.mp4",
    );

    const response = await upload(data);

    expect(response.status).toBe(400);
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("rejects unexpected multipart fields", async () => {
    const data = form();

    data.append("unexpected", "value");

    const response = await upload(data);

    expect(response.status).toBe(400);
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("rejects excessive multipart fields", async () => {
    const data = form();

    for (let i = 0; i < 6; i++) {
      data.append(`field${i}`, "value");
    }

    const response = await upload(data);

    expect(response.status).toBe(400);
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("rejects oversized multipart text fields", async () => {
    const data = form();

    data.append(
      "lessonId",
      "A".repeat(2048),
    );

    const response = await upload(data);

    expect([400, 413]).toContain(
      response.status,
    );

    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("rejects missing files", async () => {
    const data = new FormData();

    data.append("lessonId", "lesson-test");

    const response = await upload(data);

    expect(response.status).toBe(400);
    expect(uploadMaster).not.toHaveBeenCalled();

    await assertCleanup();
  });

  it("cleans temporary files after service failure", async () => {
    uploadMaster.mockRejectedValueOnce(
      new BadRequestException(
        "Synthetic storage failure",
      ),
    );

    const response = await upload(form());

    expect(response.status).toBe(400);

    await assertCleanup();
  });

  it("recovers after rejected uploads", async () => {
    assignment.mockRejectedValueOnce(
      new ForbiddenException(),
    );

    const rejected = await upload(form());

    expect(rejected.status).toBe(403);

    const accepted = await upload(form());

    expect(accepted.status).toBe(201);

    await assertCleanup();
  });
});
