import { describe, expect, it, vi } from "vitest";
import {
  PROGRESS_FINALIZE_TOTAL_DEADLINE_MS,
  PROGRESS_GET_TIMEOUT_MS,
  PROGRESS_PUT_TIMEOUT_MS,
  PROGRESS_SAVE_TOTAL_DEADLINE_MS,
  type LessonProgress,
} from "./progress-client";
import {
  finalizeDepartingProgress,
  persistWithConflictRetry,
  reconcileAfterAmbiguousTimeout,
  remainingMs,
} from "./progress-continuity";
import {
  shouldApplyWriteOutcome,
  statusAfterWriteOutcome,
} from "./progress-write-generation";

function dto(
  overrides: Partial<LessonProgress> &
    Pick<LessonProgress, "courseId" | "lessonId" | "revision" | "positionSeconds">,
): LessonProgress {
  return {
    durationSeconds: 600,
    completed: false,
    completedAt: null,
    updatedAt: new Date().toISOString(),
    resumeFromStart: false,
    resumePositionSeconds: overrides.positionSeconds,
    ...overrides,
  };
}

describe("M-85-R6 bounds and deadlines", () => {
  it("15: documents exact maximum totals from constants", () => {
    expect(PROGRESS_PUT_TIMEOUT_MS).toBe(8_000);
    expect(PROGRESS_SAVE_TOTAL_DEADLINE_MS).toBe(10_000);
    expect(PROGRESS_FINALIZE_TOTAL_DEADLINE_MS).toBe(
      PROGRESS_GET_TIMEOUT_MS + PROGRESS_SAVE_TOTAL_DEADLINE_MS,
    );
    expect(PROGRESS_FINALIZE_TOTAL_DEADLINE_MS).toBe(18_000);
  });

  it("11: first PUT 409 then retry succeeds within deadline", async () => {
    const revisions: number[] = [];
    const save = vi.fn(async (input: { revision: number; timeoutMs?: number }) => {
      revisions.push(input.revision);
      expect(input.timeoutMs).toBeLessThanOrEqual(PROGRESS_PUT_TIMEOUT_MS);
      if (input.revision === 1) {
        return {
          ok: false as const,
          status: 409,
          conflict: dto({
            courseId: "c1",
            lessonId: "l1",
            revision: 2,
            positionSeconds: 5,
          }),
        };
      }
      return {
        ok: true as const,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 3,
          positionSeconds: 40,
        }),
      };
    });

    const result = await persistWithConflictRetry({
      binding: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
        revision: 1,
      },
      positionSeconds: 40,
      save,
      deadlineAt: Date.now() + 10_000,
    });
    expect(result.ok).toBe(true);
    expect(revisions).toEqual([1, 2]);
  });

  it("12–13: conflict retries share deadline; no retry after deadline", async () => {
    let t = 1_000;
    const save = vi.fn(async (input: { revision: number; timeoutMs?: number }) => {
      expect(input.timeoutMs).toBeLessThanOrEqual(remainingMs(1_000 + 200, t));
      t += 150;
      return {
        ok: false as const,
        status: 409,
        conflict: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: input.revision + 1,
          positionSeconds: 1,
        }),
      };
    });

    const result = await persistWithConflictRetry({
      binding: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
        revision: 1,
      },
      positionSeconds: 99,
      save,
      deadlineAt: 1_000 + 200,
      now: () => t,
      maxRetries: 5,
    });
    expect(result.ok).toBe(false);
    expect(["deadline", "conflict_exhausted"]).toContain(result.unresolved);
    expect(save.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it("14: hung conflict attempt cannot exceed remaining budget (timeoutMs capped)", async () => {
    const save = vi.fn(async (input: { timeoutMs?: number }) => {
      expect(input.timeoutMs).toBe(300);
      return { ok: false as const, status: 0, reason: "timeout" as const };
    });
    const result = await persistWithConflictRetry({
      binding: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
        revision: 1,
      },
      positionSeconds: 10,
      save,
      now: () => 1_000,
      deadlineAt: 1_300,
      putTimeoutMs: 8_000,
    });
    expect(result.unresolved).toBe("timeout");
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("M-85-R6 ambiguous commit / reconciliation", () => {
  it("16–17: timeout does not blind-retry PUT", async () => {
    const save = vi.fn(async () => ({
      ok: false as const,
      status: 0,
      reason: "timeout" as const,
    }));
    const result = await persistWithConflictRetry({
      binding: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
        revision: 1,
      },
      positionSeconds: 50,
      save,
      deadlineAt: Date.now() + 5_000,
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    expect(result.unresolved).toBe("timeout");
  });

  it("18: reconciliation returns newer server position without ok:true", async () => {
    const result = await reconcileAfterAmbiguousTimeout({
      binding: { courseId: "c1", lessonId: "l1" },
      timeoutMs: 1_000,
      fetchOnce: async () => ({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 9,
          positionSeconds: 200,
        }),
      }),
    });
    expect(result.ok).toBe(false);
    expect(result.unresolved).toBe("timeout");
    expect(result.revision).toBe(9);
    expect(result.progress?.positionSeconds).toBe(200);
  });

  it("19: reconciliation GET fail → timeout unresolved", async () => {
    const result = await reconcileAfterAmbiguousTimeout({
      binding: { courseId: "c1", lessonId: "l1" },
      timeoutMs: 1_000,
      fetchOnce: async () => ({ ok: false, reason: "timeout" }),
    });
    expect(result).toEqual({ ok: false, unresolved: "timeout" });
  });

  it("20: reconciliation mismatched identity", async () => {
    const result = await reconcileAfterAmbiguousTimeout({
      binding: { courseId: "c1", lessonId: "lA" },
      timeoutMs: 1_000,
      fetchOnce: async () => ({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "lB",
          revision: 1,
          positionSeconds: 1,
        }),
      }),
    });
    expect(result.unresolved).toBe("identity");
  });

  it("21: no fabricated revision 0 on failed reconcile", async () => {
    const result = await reconcileAfterAmbiguousTimeout({
      binding: { courseId: "c1", lessonId: "l1" },
      timeoutMs: 0,
      fetchOnce: async () => ({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 0,
          positionSeconds: 0,
        }),
      }),
    });
    expect(result).toEqual({ ok: false, unresolved: "timeout" });
  });

  it("timeout path with fetchOnce reconciles once, no second PUT", async () => {
    const save = vi.fn(async () => ({
      ok: false as const,
      status: 0,
      reason: "timeout" as const,
    }));
    const fetchOnce = vi.fn(async () => ({
      ok: true as const,
      progress: dto({
        courseId: "c1",
        lessonId: "l1",
        revision: 4,
        positionSeconds: 12,
      }),
    }));
    const result = await persistWithConflictRetry({
      binding: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
        revision: 3,
      },
      positionSeconds: 50,
      save,
      fetchOnce,
      deadlineAt: Date.now() + 8_000,
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(fetchOnce).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    expect(result.revision).toBe(4);
    expect(result.unresolved).toBe("timeout");
  });
});

describe("M-85-R6 generation / status", () => {
  it("22–23/29–30: old timeout cannot overwrite newer saved", () => {
    let gen = 0;
    let status = "idle";
    let revision = 1;
    const apply = (writeGen: number, outcome: { ok: boolean; unresolved?: string; revision?: number }) => {
      if (!shouldApplyWriteOutcome({ writeGen, currentGen: gen })) return false;
      if (outcome.revision != null) revision = outcome.revision;
      status = statusAfterWriteOutcome(outcome);
      return true;
    };
    const older = ++gen;
    const newer = ++gen;
    apply(newer, { ok: true, revision: 8 });
    expect(status).toBe("saved");
    expect(apply(older, { ok: false, unresolved: "timeout", revision: 2 })).toBe(
      false,
    );
    expect(status).toBe("saved");
    expect(revision).toBe(8);
  });

  it("28: timeout maps to error terminal status (not saving/saved)", () => {
    expect(statusAfterWriteOutcome({ ok: false, unresolved: "timeout" })).toBe(
      "error",
    );
    expect(statusAfterWriteOutcome({ ok: false, unresolved: "deadline" })).toBe(
      "error",
    );
  });

  it("26: two finalize gens — later wins", () => {
    let gen = 0;
    let revision = 1;
    const a = ++gen;
    const b = ++gen;
    if (shouldApplyWriteOutcome({ writeGen: b, currentGen: gen })) revision = 5;
    if (shouldApplyWriteOutcome({ writeGen: a, currentGen: gen })) revision = 4;
    expect(revision).toBe(5);
  });

  it("27: finalize known path respects deadline before save", async () => {
    const save = vi.fn();
    const result = await finalizeDepartingProgress({
      identity: {
        courseId: "c1",
        lessonId: "lA",
        sessionId: "sessionAAAA",
      },
      positionSeconds: 10,
      loadPhase: "pending",
      knownRevision: null,
      deadlineMs: 0,
      now: () => 1_000,
      fetchOnce: async () => ({ ok: false, reason: "timeout" }),
      save,
    });
    expect(result.unresolved).toBe("deadline");
    expect(save).not.toHaveBeenCalled();
  });

  it("finalize timeout after known uses reconcile not blind replay", async () => {
    const save = vi.fn(async () => ({
      ok: false as const,
      status: 0,
      reason: "timeout" as const,
    }));
    const fetchOnce = vi.fn(async () => ({
      ok: true as const,
      progress: dto({
        courseId: "c1",
        lessonId: "l1",
        revision: 7,
        positionSeconds: 33,
      }),
    }));
    const result = await finalizeDepartingProgress({
      identity: {
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAA",
      },
      positionSeconds: 40,
      loadPhase: "known",
      knownRevision: 6,
      fetchOnce,
      save,
      deadlineMs: 10_000,
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    expect(result.unresolved).toBe("timeout");
    expect(result.revision).toBe(7);
  });
});
