import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  type ExecutionContext,
} from "@nestjs/common";

import {
  Subject,
  of,
  throwError,
  firstValueFrom,
} from "rxjs";

import {
  VideoUploadCapacityInterceptor,
} from "./video-upload-capacity.interceptor";

describe("Video upload concurrency lifecycle", () => {
  const ctx = {} as ExecutionContext;

  it("allows two concurrent uploads and rejects a third", () => {
    const interceptor =
      new VideoUploadCapacityInterceptor();

    const first = new Subject<void>();
    const second = new Subject<void>();

    const a = interceptor.intercept(ctx, {
      handle: () => first,
    }).subscribe();

    const b = interceptor.intercept(ctx, {
      handle: () => second,
    }).subscribe();

    const rejected = vi.fn(() => of(true));

    try {
      expect(() =>
        interceptor.intercept(ctx, {
          handle: rejected,
        }),
      ).toThrow();

      expect(rejected).not.toHaveBeenCalled();
    } finally {
      a.unsubscribe();
      b.unsubscribe();
    }
  });

  it("releases capacity after successful completion", async () => {
    const interceptor =
      new VideoUploadCapacityInterceptor();

    for (let i = 0; i < 5; i++) {
      await expect(
        firstValueFrom(
          interceptor.intercept(ctx, {
            handle: () => of("completed"),
          }),
        ),
      ).resolves.toBe("completed");
    }
  });

  it("releases capacity after asynchronous errors", async () => {
    const interceptor =
      new VideoUploadCapacityInterceptor();

    for (let i = 0; i < 5; i++) {
      await expect(
        firstValueFrom(
          interceptor.intercept(ctx, {
            handle: () => throwError(
              () => new Error("synthetic failure"),
            ),
          }),
        ),
      ).rejects.toThrow("synthetic failure");
    }

    await expect(
      firstValueFrom(
        interceptor.intercept(ctx, {
          handle: () => of(true),
        }),
      ),
    ).resolves.toBe(true);
  });

  it("releases capacity after synchronous errors", async () => {
    const interceptor =
      new VideoUploadCapacityInterceptor();

    for (let i = 0; i < 5; i++) {
      expect(() =>
        interceptor.intercept(ctx, {
          handle: () => {
            throw new Error("synthetic failure");
          },
        }),
      ).toThrow("synthetic failure");
    }

    await expect(
      firstValueFrom(
        interceptor.intercept(ctx, {
          handle: () => of(true),
        }),
      ),
    ).resolves.toBe(true);
  });

  it("releases capacity on subscription cancellation", async () => {
    const interceptor =
      new VideoUploadCapacityInterceptor();

    for (let i = 0; i < 5; i++) {
      const pending = new Subject<void>();

      const subscription =
        interceptor.intercept(ctx, {
          handle: () => pending,
        }).subscribe();

      subscription.unsubscribe();
    }

    await expect(
      firstValueFrom(
        interceptor.intercept(ctx, {
          handle: () => of(true),
        }),
      ),
    ).resolves.toBe(true);
  });
});
