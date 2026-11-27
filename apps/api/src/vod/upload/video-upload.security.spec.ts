import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  ForbiddenException,
  type ExecutionContext,
} from "@nestjs/common";

import { VideoUploadGuard } from "./video-upload.guard";

function setup(
  overrides: Record<string, unknown> = {},
) {
  const assertCourseAssignment = vi.fn()
    .mockResolvedValue({
      courseId: "course-test",
      instructorProfileId: "profile-test",
    });

  const guard = new VideoUploadGuard({
    assertCourseAssignment,
  } as never);

  const req = {
    instructorProfileId: "profile-test",
    user: {
      id: "user-test",
    },
    params: {
      courseId: "course-test",
    },
    ...overrides,
  };

  const ctx = {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;

  return {
    guard,
    ctx,
    assertCourseAssignment,
  };
}

describe("Video upload authorization", () => {
  it("allows an assigned instructor", async () => {
    const state = setup();

    await expect(
      state.guard.canActivate(state.ctx),
    ).resolves.toBe(true);

    expect(state.assertCourseAssignment)
      .toHaveBeenCalledWith(
        "profile-test",
        "course-test",
      );
  });

  it("rejects an unassigned instructor", async () => {
    const state = setup();

    state.assertCourseAssignment.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it("rejects missing instructor identity", async () => {
    const state = setup({
      instructorProfileId: undefined,
    });

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(state.assertCourseAssignment)
      .not.toHaveBeenCalled();
  });

  it("rejects missing authenticated user", async () => {
    const state = setup({
      user: undefined,
    });

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(state.assertCourseAssignment)
      .not.toHaveBeenCalled();
  });

  it("rejects missing course ID", async () => {
    const state = setup({
      params: {},
    });

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it("rejects invalid course ID types", async () => {
    const state = setup({
      params: {
        courseId: ["course-test"],
      },
    });

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it("rejects oversized course identifiers", async () => {
    const state = setup({
      params: {
        courseId: "A".repeat(129),
      },
    });

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it("does not bypass assignment lookup failures", async () => {
    const state = setup();

    state.assertCourseAssignment.mockRejectedValue(
      new Error("Database unavailable"),
    );

    await expect(
      state.guard.canActivate(state.ctx),
    ).rejects.toThrow("Database unavailable");
  });
});
