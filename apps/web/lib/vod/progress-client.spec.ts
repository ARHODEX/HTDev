import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchLessonProgress,
  PROGRESS_GET_TIMEOUT_MS,
  saveLessonProgress,
} from "./progress-client";

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("M-85-R4 fetchLessonProgress timeout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("default timeout constant is finite and documented", () => {
    expect(PROGRESS_GET_TIMEOUT_MS).toBe(8_000);
  });

  it("initial GET that never resolves settles as timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );

    const pending = fetchLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      timeoutMs: 2_000,
    });
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(pending).resolves.toEqual({ ok: false, reason: "timeout" });
  });

  it("original request resolving after timeout does not become success", async () => {
    vi.useFakeTimers();
    const d = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: { signal?: AbortSignal }) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => {
            d.reject(new DOMException("Aborted", "AbortError"));
          });
        }
        return d.promise;
      }),
    );

    const pending = fetchLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      timeoutMs: 1_000,
    });
    await vi.advanceTimersByTimeAsync(1_000);
    const timedOut = await pending;
    expect(timedOut).toEqual({ ok: false, reason: "timeout" });

    // Late resolve of the underlying deferred is irrelevant — caller already settled.
    d.resolve(
      new Response(
        JSON.stringify({
          courseId: "c1",
          lessonId: "l1",
          revision: 9,
          positionSeconds: 1,
          durationSeconds: 10,
          completed: false,
          completedAt: null,
          updatedAt: new Date().toISOString(),
          resumeFromStart: false,
          resumePositionSeconds: 1,
        }),
        { status: 200 },
      ),
    );
  });

  it("HTTP 500 never establishes revision 0 / success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("err", { status: 500 })),
    );
    const result = await fetchLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      timeoutMs: 0,
    });
    expect(result).toEqual({ ok: false, reason: "http", status: 500 });
  });

  it("successful empty-shaped DTO is ok:true (revision may be 0)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              courseId: "c1",
              lessonId: "l1",
              revision: 0,
              positionSeconds: 0,
              durationSeconds: null,
              completed: false,
              completedAt: null,
              updatedAt: new Date(0).toISOString(),
              resumeFromStart: true,
              resumePositionSeconds: 0,
            }),
            { status: 200 },
          ),
      ),
    );
    const result = await fetchLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      timeoutMs: 0,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.progress.revision).toBe(0);
  });

  it("external abort settles as aborted", async () => {
    const ac = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: { signal?: AbortSignal }) =>
          new Promise((_res, rej) => {
            init?.signal?.addEventListener("abort", () => {
              rej(new DOMException("Aborted", "AbortError"));
            });
          }),
      ),
    );
    const pending = fetchLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      signal: ac.signal,
      timeoutMs: 0,
    });
    ac.abort();
    await expect(pending).resolves.toEqual({ ok: false, reason: "aborted" });
  });
});

describe("M-85-R6 saveLessonProgress timeout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("1: PUT never settles / ignores abort → timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const pending = saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 10,
      revision: 1,
      sessionId: "sessionAAAA",
      timeoutMs: 1_000,
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).resolves.toEqual({
      ok: false,
      status: 0,
      reason: "timeout",
    });
  });

  it("2: PUT rejects before timeout → network", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const result = await saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 10,
      revision: 1,
      sessionId: "sessionAAAA",
      timeoutMs: 5_000,
    });
    expect(result).toEqual({ ok: false, status: 0, reason: "network" });
  });

  it("3: PUT resolves immediately before timeout → ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              courseId: "c1",
              lessonId: "l1",
              revision: 2,
              positionSeconds: 10,
              durationSeconds: 100,
              completed: false,
              completedAt: null,
              updatedAt: new Date().toISOString(),
              resumeFromStart: false,
              resumePositionSeconds: 10,
            }),
            { status: 200 },
          ),
      ),
    );
    const result = await saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 10,
      revision: 1,
      sessionId: "sessionAAAA",
      timeoutMs: 5_000,
    });
    expect(result.ok).toBe(true);
  });

  it("5: PUT resolves after timeout → caller already timed out; not success", async () => {
    vi.useFakeTimers();
    const d = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        init?.signal?.addEventListener("abort", () => {
          d.reject(new DOMException("Aborted", "AbortError"));
        });
        return d.promise;
      }),
    );
    const pending = saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 10,
      revision: 1,
      sessionId: "sessionAAAA",
      timeoutMs: 500,
    });
    await vi.advanceTimersByTimeAsync(500);
    const timed = await pending;
    expect(timed).toEqual({ ok: false, status: 0, reason: "timeout" });
    d.resolve(
      new Response(
        JSON.stringify({
          courseId: "c1",
          lessonId: "l1",
          revision: 99,
          positionSeconds: 10,
          durationSeconds: 100,
          completed: false,
          completedAt: null,
          updatedAt: new Date().toISOString(),
          resumeFromStart: false,
          resumePositionSeconds: 10,
        }),
        { status: 200 },
      ),
    );
  });

  it("6: external abort before dispatch", async () => {
    const ac = new AbortController();
    ac.abort();
    const result = await saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 1,
      revision: 0,
      sessionId: "sessionAAAA",
      signal: ac.signal,
      timeoutMs: 5_000,
    });
    expect(result).toEqual({ ok: false, status: 0, reason: "aborted" });
  });

  it("7: external abort while pending", async () => {
    const ac = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_res, rej) => {
            init?.signal?.addEventListener("abort", () => {
              rej(new DOMException("Aborted", "AbortError"));
            });
          }),
      ),
    );
    const pending = saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 1,
      revision: 0,
      sessionId: "sessionAAAA",
      signal: ac.signal,
      timeoutMs: 0,
    });
    ac.abort();
    await expect(pending).resolves.toEqual({
      ok: false,
      status: 0,
      reason: "aborted",
    });
  });

  it("9: keepalive omits AbortSignal but still times out via finish", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    const pending = saveLessonProgress({
      courseId: "c1",
      lessonId: "l1",
      positionSeconds: 10,
      revision: 1,
      sessionId: "sessionAAAA",
      keepalive: true,
      timeoutMs: 800,
    });
    await vi.advanceTimersByTimeAsync(800);
    await expect(pending).resolves.toEqual({
      ok: false,
      status: 0,
      reason: "timeout",
    });
    const firstCall = fetchMock.mock.calls[0] as
      | [unknown, RequestInit?]
      | undefined;
    const init = firstCall?.[1];
    expect(init?.keepalive).toBe(true);
    expect(init?.signal).toBeUndefined();
  });
});
