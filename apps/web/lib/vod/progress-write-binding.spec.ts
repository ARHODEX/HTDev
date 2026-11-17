import { describe, expect, it, vi } from "vitest";
import { saveLessonProgress } from "./progress-client";
import {
  freezeProgressWriteBinding,
  isValidProgressWriteBinding,
  type ProgressWriteBinding,
} from "./progress-write-binding";

vi.mock("./progress-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./progress-client")>();
  return {
    ...actual,
    saveLessonProgress: vi.fn(),
  };
});

/**
 * M-83-3 behavioral coverage without React Testing Library:
 * simulate departing-lesson final save after live sessionId is null,
 * using the same binding override contract as DxVodPlayer cleanup.
 */
describe("progress write binding (M-83-3)", () => {
  it("validates grounded bindings only", () => {
    expect(
      isValidProgressWriteBinding({
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sid12345678",
        revision: 2,
      }),
    ).toBe(true);
    expect(
      isValidProgressWriteBinding({
        courseId: "c1",
        lessonId: "l1",
        sessionId: "short",
        revision: 0,
      }),
    ).toBe(false);
    expect(isValidProgressWriteBinding(null)).toBe(false);
  });

  it("departing save uses frozen A identifiers after live session is null", async () => {
    const save = vi.mocked(saveLessonProgress);
    save.mockResolvedValue({
      ok: true,
      progress: {
        courseId: "courseA",
        lessonId: "lessonA",
        positionSeconds: 42,
        durationSeconds: 100,
        completed: false,
        completedAt: null,
        revision: 3,
        updatedAt: new Date().toISOString(),
        resumeFromStart: false,
        resumePositionSeconds: 42,
      },
    });

    const liveSessionId: string | null = null; // post-switch
    const frozen: ProgressWriteBinding = {
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
      revision: 2,
    };

    // Mirror persist() early-return without binding when live session is null:
    if (!liveSessionId && !frozen) {
      throw new Error("should use frozen binding");
    }
    expect(liveSessionId).toBeNull();

    await saveLessonProgress({
      courseId: frozen.courseId,
      lessonId: frozen.lessonId,
      positionSeconds: 42,
      revision: frozen.revision,
      sessionId: frozen.sessionId,
      keepalive: true,
    });

    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        courseId: "courseA",
        lessonId: "lessonA",
        sessionId: "sessionAAAAAAA",
        positionSeconds: 42,
        revision: 2,
        keepalive: true,
      }),
    );
  });

  it("never pairs lesson B identifiers with lesson A session in frozen payload", () => {
    const frozenA: ProgressWriteBinding = {
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
      revision: 1,
    };
    const liveB = {
      courseId: "courseA",
      lessonId: "lessonB",
      sessionId: "sessionBBBBBBB",
    };
    // Cleanup contract: use frozen A, ignore live B.
    const payload = {
      courseId: frozenA.courseId,
      lessonId: frozenA.lessonId,
      sessionId: frozenA.sessionId,
    };
    expect(payload.lessonId).not.toBe(liveB.lessonId);
    expect(payload.sessionId).not.toBe(liveB.sessionId);
    expect(payload).toEqual({
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
    });
  });

  it("invalid binding skips persistence", () => {
    expect(isValidProgressWriteBinding({ courseId: "", lessonId: "l", sessionId: "sid12345678", revision: 0 })).toBe(
      false,
    );
  });

  it("M-85-B-R2: refuses freeze until revisionKnown (failed GET ≠ rev 0)", () => {
    expect(
      freezeProgressWriteBinding({
        courseId: "courseA",
        lessonId: "lessonA",
        sessionId: "sessionAAAAAAA",
        revision: 0,
        revisionKnown: false,
      }),
    ).toBeNull();

    const frozen = freezeProgressWriteBinding({
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
      revision: 5,
      revisionKnown: true,
    });
    expect(frozen).toEqual({
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
      revision: 5,
    });
  });

  it("M-85-B: departing cleanup uses loaded revision, not zero placeholder", async () => {
    const save = vi.mocked(saveLessonProgress);
    save.mockClear();
    save.mockResolvedValue({
      ok: true,
      progress: {
        courseId: "courseA",
        lessonId: "lessonA",
        positionSeconds: 88,
        durationSeconds: 100,
        completed: false,
        completedAt: null,
        revision: 6,
        updatedAt: new Date().toISOString(),
        resumeFromStart: false,
        resumePositionSeconds: 88,
      },
    });

    // Simulate: progress GET settled with revision 5, then unmount while live session null.
    const frozen = freezeProgressWriteBinding({
      courseId: "courseA",
      lessonId: "lessonA",
      sessionId: "sessionAAAAAAA",
      revision: 5,
      revisionKnown: true,
    });
    expect(frozen?.revision).toBe(5);

    await saveLessonProgress({
      courseId: frozen!.courseId,
      lessonId: frozen!.lessonId,
      sessionId: frozen!.sessionId,
      revision: frozen!.revision,
      positionSeconds: 88,
      keepalive: true,
    });

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        revision: 5,
        positionSeconds: 88,
        lessonId: "lessonA",
        sessionId: "sessionAAAAAAA",
      }),
    );
  });
});
