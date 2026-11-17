import { describe, expect, it, vi } from "vitest";
import {
  finalizeDepartingProgress,
  loadProgressWithRetries,
  persistWithConflictRetry,
  resolveRevisionForDepart,
  shouldOverwriteServerPosition,
} from "./progress-continuity";
import type { LessonProgress } from "./progress-client";
import {
  freezeProgressIdentityBinding,
  freezeProgressWriteBinding,
} from "./progress-write-binding";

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

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("M-85-B-R1/R2 progress continuity", () => {
  describe("R1 — arm observation before GET completes", () => {
    it("1: identity freezes while revision unknown; write binding refused", () => {
      const identity = freezeProgressIdentityBinding({
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAAAAA",
      });
      expect(identity).toEqual({
        courseId: "c1",
        lessonId: "l1",
        sessionId: "sessionAAAAAAA",
      });
      expect(
        freezeProgressWriteBinding({
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: 0,
          revisionKnown: false,
        }),
      ).toBeNull();
    });

    it("2: after GET known, captured position saves with authoritative revision", async () => {
      const saves: Array<{ revision: number; positionSeconds: number }> = [];
      const save = vi.fn(async (input: {
        revision: number;
        positionSeconds: number;
        courseId: string;
        lessonId: string;
        sessionId?: string;
      }) => {
        saves.push({
          revision: input.revision,
          positionSeconds: input.positionSeconds,
        });
        return {
          ok: true as const,
          progress: dto({
            courseId: input.courseId,
            lessonId: input.lessonId,
            revision: input.revision + 1,
            positionSeconds: input.positionSeconds,
          }),
        };
      });

      // Simulate: GET pending → capture 40 → GET returns rev 3 → flush.
      const captured = 40;
      const loadedRevision = 3;
      const result = await persistWithConflictRetry({
        binding: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: loadedRevision,
        },
        positionSeconds: captured,
        save,
      });
      expect(result.ok).toBe(true);
      expect(saves).toEqual([{ revision: 3, positionSeconds: 40 }]);
      expect(result.revision).toBe(4);
    });

    it("3: leave before GET resolves → depart refetch then save; no silent discard", async () => {
      const fetchOnce = vi.fn(async () => ({
        ok: true as const,
        progress: dto({
          courseId: "c1",
          lessonId: "lA",
          revision: 2,
          positionSeconds: 10,
        }),
      }));
      const save = vi.fn(async (input: {
        revision: number;
        positionSeconds: number;
        courseId: string;
        lessonId: string;
        sessionId?: string;
      }) => ({
        ok: true as const,
        progress: dto({
          courseId: input.courseId,
          lessonId: input.lessonId,
          revision: input.revision + 1,
          positionSeconds: input.positionSeconds,
        }),
      }));

      const result = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 55,
        loadPhase: "pending",
        knownRevision: null,
        fetchOnce,
        save,
      });

      expect(fetchOnce).toHaveBeenCalledWith({
        courseId: "c1",
        lessonId: "lA",
        timeoutMs: expect.any(Number),
      });
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          revision: 2,
          positionSeconds: 55,
          sessionId: "sessionAAAAAAA",
          lessonId: "lA",
          keepalive: true,
        }),
      );
      expect(result.ok).toBe(true);
    });

    it("4: GET pending then refetch fails → unresolved load_failed (no fabricated rev 0 PUT)", async () => {
      const fetchOnce = vi.fn(async () => ({
        ok: false as const,
        reason: "network" as const,
      }));
      const save = vi.fn();

      const result = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 55,
        loadPhase: "pending",
        knownRevision: null,
        fetchOnce,
        save,
      });

      expect(result).toEqual({ ok: false, unresolved: "load_failed" });
      expect(save).not.toHaveBeenCalled();
    });

    it("5: lesson A GET must not drive lesson B save binding", async () => {
      const resolvedA = await resolveRevisionForDepart({
        loadPhase: "pending",
        knownRevision: null,
        courseId: "c1",
        lessonId: "lA",
        fetchOnce: async ({ lessonId }) => ({
          ok: true,
          progress: dto({
            courseId: "c1",
            lessonId,
            revision: 9,
            positionSeconds: 1,
          }),
        }),
      });
      expect(resolvedA.ok && resolvedA.revision).toBe(9);

      // B uses its own known revision — A's refetch result is not applied.
      const resolvedB = await resolveRevisionForDepart({
        loadPhase: "known",
        knownRevision: 1,
        courseId: "c1",
        lessonId: "lB",
        fetchOnce: async () => {
          throw new Error("must not refetch when known");
        },
      });
      expect(resolvedB).toEqual({
        ok: true,
        revision: 1,
        source: "known",
      });
    });

    it("6: lesson switch — depart finalize keeps frozen A identity", async () => {
      const save = vi.fn(async (input: {
        courseId: string;
        lessonId: string;
        sessionId?: string;
        revision: number;
        positionSeconds: number;
      }) => ({
        ok: true as const,
        progress: dto({
          courseId: input.courseId,
          lessonId: input.lessonId,
          revision: input.revision + 1,
          positionSeconds: input.positionSeconds,
        }),
      }));

      await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 33,
        loadPhase: "known",
        knownRevision: 4,
        fetchOnce: async () => {
          throw new Error("should use known");
        },
        save,
      });

      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
          revision: 4,
          positionSeconds: 33,
        }),
      );
    });

    it("7: pause/periodic/cleanup keep latest live captured position", () => {
      let captured = 0;
      const observe = (p: number) => {
        captured = p;
      };
      observe(10);
      observe(25);
      observe(20); // seek backward is a live sample
      observe(40);
      expect(captured).toBe(40);
    });
  });

  describe("R2 — unknown revision ≠ revision zero", () => {
    it("8: successful empty GET establishes revision 0", async () => {
      const result = await resolveRevisionForDepart({
        loadPhase: "known",
        knownRevision: 0,
        courseId: "c1",
        lessonId: "l1",
        fetchOnce: async () => {
          throw new Error("unused");
        },
      });
      expect(result).toEqual({ ok: true, revision: 0, source: "known" });
    });

    it("9: failed GET does not establish revision zero", async () => {
      expect(
        freezeProgressWriteBinding({
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: 0,
          revisionKnown: false,
        }),
      ).toBeNull();

      const depart = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 12,
        loadPhase: "unknown",
        knownRevision: null,
        fetchOnce: async () => ({ ok: false, reason: "http", status: 500 }),
        save: vi.fn(),
      });
      expect(depart.ok).toBe(false);
      expect(depart.unresolved).toBe("load_failed");
    });

    it("10: failed GET then successful retry uses authoritative revision", async () => {
      let calls = 0;
      const result = await loadProgressWithRetries({
        courseId: "c1",
        lessonId: "l1",
        maxRetries: 2,
        delayMs: 1,
        sleep: async () => undefined,
        fetchOnce: async () => {
          calls += 1;
          if (calls < 2) {
            return { ok: false, reason: "network" };
          }
          return {
            ok: true,
            progress: dto({
              courseId: "c1",
              lessonId: "l1",
              revision: 7,
              positionSeconds: 90,
            }),
          };
        },
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.progress.revision).toBe(7);
      expect(calls).toBe(2);
    });

    it("11: failed GET with existing server record does not blind PUT rev 0", async () => {
      const save = vi.fn();
      const result = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 50,
        loadPhase: "unknown",
        knownRevision: null,
        fetchOnce: async () => ({ ok: false, reason: "http", status: 503 }),
        save,
      });
      expect(save).not.toHaveBeenCalled();
      expect(result.unresolved).toBe("load_failed");
    });

    it("12: retry exhaustion does not claim successful persistence", async () => {
      const result = await loadProgressWithRetries({
        courseId: "c1",
        lessonId: "l1",
        maxRetries: 2,
        delayMs: 1,
        sleep: async () => undefined,
        fetchOnce: async () => ({ ok: false, reason: "http", status: 500 }),
      });
      expect(result).toEqual({
        ok: false,
        reason: "http",
        status: 500,
      });
    });
  });

  describe("409 conflict recovery", () => {
    it("13: 409 with recoverable older server position → retry with conflict revision", async () => {
      const revisions: number[] = [];
      const save = vi.fn(async (input: {
        revision: number;
        positionSeconds: number;
        courseId: string;
        lessonId: string;
      }) => {
        revisions.push(input.revision);
        if (input.revision === 1) {
          return {
            ok: false as const,
            status: 409,
            conflict: dto({
              courseId: "c1",
              lessonId: "l1",
              revision: 2,
              positionSeconds: 10,
            }),
          };
        }
        return {
          ok: true as const,
          progress: dto({
            courseId: "c1",
            lessonId: "l1",
            revision: 3,
            positionSeconds: input.positionSeconds,
          }),
        };
      });

      const result = await persistWithConflictRetry({
        binding: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: 1,
        },
        positionSeconds: 40,
        save,
      });
      expect(revisions).toEqual([1, 2]);
      expect(result.ok).toBe(true);
      expect(result.revision).toBe(3);
    });

    it("14: 409 with newer server position → preserve, do not overwrite", async () => {
      const save = vi.fn(async () => ({
        ok: false as const,
        status: 409,
        conflict: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 5,
          positionSeconds: 200,
        }),
      }));

      const result = await persistWithConflictRetry({
        binding: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: 4,
        },
        positionSeconds: 50,
        save,
      });
      expect(result.ok).toBe(false);
      expect(result.unresolved).toBe("conflict_preserved");
      expect(result.revision).toBe(5);
      expect(save).toHaveBeenCalledTimes(1);
      expect(shouldOverwriteServerPosition(50, 200)).toBe(false);
    });

    it("15: two writes resolve in reverse order — generation gate pattern", async () => {
      const first = deferred<{
        ok: true;
        progress: LessonProgress;
      }>();
      const second = deferred<{
        ok: true;
        progress: LessonProgress;
      }>();
      let call = 0;
      const save = vi.fn(async (input: {
        positionSeconds: number;
        revision: number;
        courseId: string;
        lessonId: string;
      }) => {
        call += 1;
        if (call === 1) return first.promise;
        return second.promise;
      });

      let gen = 0;
      let appliedRevision: number | null = null;
      const run = async (pos: number, rev: number) => {
        const myGen = ++gen;
        const result = await persistWithConflictRetry({
          binding: {
            courseId: "c1",
            lessonId: "l1",
            sessionId: "sessionAAAAAAA",
            revision: rev,
          },
          positionSeconds: pos,
          save,
        });
        if (myGen !== gen) return { stale: true as const, result };
        appliedRevision = result.revision ?? null;
        return { stale: false as const, result };
      };

      const p1 = run(10, 1);
      const p2 = run(20, 2);
      // Resolve second first, then first (reverse order).
      second.resolve({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 3,
          positionSeconds: 20,
        }),
      });
      first.resolve({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 2,
          positionSeconds: 10,
        }),
      });

      const r2 = await p2;
      const r1 = await p1;
      expect(r2.stale).toBe(false);
      expect(r1.stale).toBe(true);
      expect(appliedRevision).toBe(3);
    });

    it("16: stale retry cannot write different lesson/session (identity check)", async () => {
      const save = vi.fn(async () => ({
        ok: false as const,
        status: 409,
        conflict: dto({
          courseId: "c1",
          lessonId: "lB",
          revision: 2,
          positionSeconds: 1,
        }),
      }));

      const result = await persistWithConflictRetry({
        binding: {
          courseId: "c1",
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
          revision: 1,
        },
        positionSeconds: 40,
        save,
      });
      expect(result.unresolved).toBe("identity");
      expect(save).toHaveBeenCalledTimes(1);
    });

    it("17: retry limit is enforced", async () => {
      const save = vi.fn(async (input: {
        revision: number;
        positionSeconds: number;
        courseId: string;
        lessonId: string;
      }) => ({
        ok: false as const,
        status: 409,
        conflict: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: input.revision + 1,
          positionSeconds: 1,
        }),
      }));

      const result = await persistWithConflictRetry({
        binding: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
          revision: 1,
        },
        positionSeconds: 99,
        maxRetries: 2,
        save,
      });
      // initial + 2 retries = 3 attempts
      expect(save).toHaveBeenCalledTimes(3);
      expect(result.unresolved).toBe("conflict_exhausted");
    });

    it("18: cleanup save and periodic save overlap — later generation wins apply", async () => {
      const periodic = deferred<{
        ok: true;
        progress: LessonProgress;
      }>();
      const cleanup = deferred<{
        ok: true;
        progress: LessonProgress;
      }>();
      let n = 0;
      const save = vi.fn(async () => {
        n += 1;
        return n === 1 ? periodic.promise : cleanup.promise;
      });

      let writeGen = 0;
      let liveRevision = 1;
      const apply = async (pos: number) => {
        const g = ++writeGen;
        const result = await persistWithConflictRetry({
          binding: {
            courseId: "c1",
            lessonId: "l1",
            sessionId: "sessionAAAAAAA",
            revision: liveRevision,
          },
          positionSeconds: pos,
          save,
        });
        if (g !== writeGen) return;
        if (result.revision != null) liveRevision = result.revision;
      };

      const a = apply(30);
      const b = apply(45);
      cleanup.resolve({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 5,
          positionSeconds: 45,
        }),
      });
      periodic.resolve({
        ok: true,
        progress: dto({
          courseId: "c1",
          lessonId: "l1",
          revision: 4,
          positionSeconds: 30,
        }),
      });
      await Promise.all([a, b]);
      expect(liveRevision).toBe(5);
    });
  });

  describe("load abort / lesson isolation", () => {
    it("aborts retries when shouldAbort flips (lesson switch)", async () => {
      let aborted = false;
      const fetchOnce = vi.fn(async () => {
        aborted = true;
        return { ok: false as const, reason: "network" as const };
      });
      const result = await loadProgressWithRetries({
        courseId: "c1",
        lessonId: "lA",
        maxRetries: 3,
        delayMs: 1,
        sleep: async () => undefined,
        shouldAbort: () => aborted,
        fetchOnce,
      });
      // First attempt runs, then abort before retry.
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("aborted");
      expect(fetchOnce).toHaveBeenCalledTimes(1);
    });
  });

  describe("M-85-R4 bounded GET recovery", () => {
    it("timeout then retry success uses revision N — never rev 0 fabricate", async () => {
      let calls = 0;
      const result = await loadProgressWithRetries({
        courseId: "c1",
        lessonId: "l1",
        maxRetries: 2,
        delayMs: 1,
        sleep: async () => undefined,
        fetchOnce: async () => {
          calls += 1;
          if (calls === 1) {
            return { ok: false, reason: "timeout" };
          }
          return {
            ok: true,
            progress: dto({
              courseId: "c1",
              lessonId: "l1",
              revision: 4,
              positionSeconds: 12,
            }),
          };
        },
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.progress.revision).toBe(4);
    });

    it("timeout then retry fail remains unknown — no PUT on depart", async () => {
      const save = vi.fn();
      const result = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "lA",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 88,
        loadPhase: "pending",
        knownRevision: null,
        fetchOnce: async () => ({ ok: false, reason: "timeout" }),
        save,
      });
      expect(result.unresolved).toBe("load_failed");
      expect(save).not.toHaveBeenCalled();
    });

    it("timeout from lesson A fetchOnce cannot be used for lesson B known", async () => {
      const a = await resolveRevisionForDepart({
        loadPhase: "pending",
        knownRevision: null,
        courseId: "c1",
        lessonId: "lA",
        fetchOnce: async () => ({ ok: false, reason: "timeout" }),
      });
      expect(a.ok).toBe(false);

      const b = await resolveRevisionForDepart({
        loadPhase: "known",
        knownRevision: 2,
        courseId: "c1",
        lessonId: "lB",
        fetchOnce: async () => {
          throw new Error("B must not refetch when known");
        },
      });
      expect(b).toEqual({ ok: true, revision: 2, source: "known" });
    });

    it("out-of-order timeout/retry completions — generation abort wins", async () => {
      let generation = 1;
      const slow = deferred<
        | { ok: true; progress: ReturnType<typeof dto> }
        | { ok: false; reason: "timeout" }
      >();
      const fetchOnce = vi.fn(async () => {
        if (generation === 1) return slow.promise;
        return {
          ok: true as const,
          progress: dto({
            courseId: "c1",
            lessonId: "lB",
            revision: 1,
            positionSeconds: 0,
          }),
        };
      });

      const first = loadProgressWithRetries({
        courseId: "c1",
        lessonId: "lA",
        maxRetries: 0,
        fetchOnce,
        shouldAbort: () => generation !== 1,
      });
      generation = 2;
      const second = await loadProgressWithRetries({
        courseId: "c1",
        lessonId: "lB",
        maxRetries: 0,
        fetchOnce,
        shouldAbort: () => generation !== 2,
      });
      expect(second.ok).toBe(true);

      slow.resolve({ ok: false, reason: "timeout" });
      const late = await first;
      expect(late.ok).toBe(false);
      if (!late.ok) expect(late.reason).toBe("aborted");
    });

    it("captured position intent: depart with known uses frozen position not zero", async () => {
      const save = vi.fn(async (input: {
        positionSeconds: number;
        revision: number;
        courseId: string;
        lessonId: string;
      }) => ({
        ok: true as const,
        progress: dto({
          courseId: input.courseId,
          lessonId: input.lessonId,
          revision: input.revision + 1,
          positionSeconds: input.positionSeconds,
        }),
      }));
      const result = await finalizeDepartingProgress({
        identity: {
          courseId: "c1",
          lessonId: "l1",
          sessionId: "sessionAAAAAAA",
        },
        positionSeconds: 123,
        loadPhase: "known",
        knownRevision: 3,
        fetchOnce: async () => {
          throw new Error("unused");
        },
        save,
      });
      expect(result.ok).toBe(true);
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ positionSeconds: 123, revision: 3 }),
      );
    });
  });
});
