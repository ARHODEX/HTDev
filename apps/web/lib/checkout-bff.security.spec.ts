import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  cookies: vi.fn(),
  origin: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("./csrf", () => ({
  assertSameOrigin: mocks.origin,
}));

vi.mock("./auth-constants", () => ({
  apiBaseUrl: () => "https://api.example.invalid",
  SESSION_COOKIE_NAME: "synthetic-session",
}));

import {
  POST,
} from "../app/api/commerce/checkout/start/route";

import {
  readCheckoutUpstream,
} from "./checkout-upstream";

const token = "A".repeat(43);

const checkout = {
  courseSlug: "synthetic-course",
  provider: "ZARINPAL",
};

function request(
  body = JSON.stringify(checkout),
  headers: Record<string, string> = {},
) {
  return new Request(
    "https://dxcode.ir/api/commerce/checkout/start",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body,
    },
  );
}

function json(
  data: unknown,
  status = 200,
) {
  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        "content-type": "application/json",
      },
    },
  );
}

const success = {
  orderId: "synthetic-order",
  redirectUrl:
    "https://sandbox.zarinpal.com/pg/StartPay/test",
  status: "AWAITING_GATEWAY",
};

describe("Checkout BFF security", () => {
  beforeEach(() => {
    mocks.origin.mockReset();
    mocks.origin.mockReturnValue(null);

    mocks.cookies.mockReset();
    mocks.cookies.mockResolvedValue({
      get: () => ({ value: token }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("enforces same-origin before reading credentials", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mocks.origin.mockReturnValue(
      json({ message: "Forbidden" }, 403),
    );

    const result = await POST(request());

    expect(result.status).toBe(403);

    expect(result.headers.get("cache-control"))
      .toBe("no-store");

    expect(mocks.cookies)
      .not.toHaveBeenCalled();

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it("rejects unauthenticated checkout", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mocks.cookies.mockResolvedValue({
      get: () => undefined,
    });

    const result = await POST(request());

    expect(result.status).toBe(401);

    expect(fetchMock)
      .not.toHaveBeenCalled();

    expect(result.headers.get("cache-control"))
      .toBe("no-store");
  });

  it.each([
    "null",
    "[]",
    "123",
    "{invalid",
    "{}",
    '{"courseSlug":""}',
    '{"courseSlug":123}',
    '{"courseSlug":"test","amountToman":1}',
    '{"courseSlug":"test","provider":[]}',
    '{"courseSlug":"test","couponCode":{}}',
  ])("rejects invalid checkout body %#", async (body) => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    const result = await POST(request(body));

    expect(result.status).toBe(400);

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it("rejects oversized streamed requests", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    const result = await POST(
      request(
        JSON.stringify({
          courseSlug: "A".repeat(9000),
        }),
      ),
    );

    expect(result.status).toBe(413);

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it("rejects oversized declared requests", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    const result = await POST(
      request("{}", {
        "content-length": "8193",
      }),
    );

    expect(result.status).toBe(413);

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it("preserves legitimate checkout success", async () => {
    const fetchMock = vi.fn(
      async () => json(success, 201),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await POST(request());

    expect(result.status).toBe(201);

    expect(await result.json())
      .toEqual(success);

    expect(result.headers.get("cache-control"))
      .toBe("no-store");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.invalid/commerce/checkout/start",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: expect.any(AbortSignal),
        headers: expect.objectContaining({
          Authorization: `Bearer ${token}`,
        }),
      }),
    );
  });

  it("preserves structured duplicate checkout conflicts", async () => {
    const conflict = {
      statusCode: 409,
      code: "CHECKOUT_ALREADY_EXISTS",
      orderId: "existing-order",
      orderStatus: "AWAITING_GATEWAY",
      message: "Synthetic conflict",
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(conflict, 409)),
    );

    const result = await POST(request());

    expect(result.status).toBe(409);

    expect(await result.json())
      .toEqual(conflict);

    expect(result.headers.get("cache-control"))
      .toBe("no-store");
  });

  it("handles upstream timeout without automatic retry", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValue(
        new Error("Synthetic timeout"),
      );

    vi.stubGlobal("fetch", fetchMock);

    const result = await POST(request());

    expect(result.status).toBe(503);

    expect(await result.json())
      .toMatchObject({
        code: "CHECKOUT_OUTCOME_UNKNOWN",
      });

    expect(fetchMock)
      .toHaveBeenCalledTimes(1);
  });

  it("does not expose raw upstream errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          message: "synthetic-private-secret",
          orderId: "pending-order",
        }, 500),
      ),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);

    const data = await result.json();

    expect(data.orderId)
      .toBe("pending-order");

    expect(JSON.stringify(data))
      .not.toContain("synthetic-private-secret");
  });

  it("rejects incomplete success responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({})),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);
  });

  it("rejects malformed upstream JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response("{invalid", {
          headers: {
            "content-type": "application/json",
          },
        }),
      ),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);
  });

  it("rejects HTML proxy responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response("<html>Proxy error</html>", {
          status: 502,
          headers: {
            "content-type": "text/html",
          },
        }),
      ),
    );

    const result = await POST(request());

    expect(result.status).toBe(503);
  });
});

describe("Checkout upstream response limits", () => {
  it("rejects oversized declared responses", async () => {
    const response = new Response("{}", {
      headers: {
        "content-type": "application/json",
        "content-length": "65537",
      },
    });

    await expect(
      readCheckoutUpstream(response),
    ).rejects.toThrow(
      "UPSTREAM_RESPONSE_TOO_LARGE",
    );
  });

  it("rejects oversized streamed responses", async () => {
    await expect(
      readCheckoutUpstream(
        new Response(
          new Uint8Array(65537),
          {
            headers: {
              "content-type": "application/json",
            },
          },
        ),
      ),
    ).rejects.toThrow(
      "UPSTREAM_RESPONSE_TOO_LARGE",
    );
  });

  it("disposes oversized active streams", async () => {
    const cancel = vi.fn();

    const stream =
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new Uint8Array(65537),
          );
        },
        cancel,
      });

    await expect(
      readCheckoutUpstream(
        new Response(stream, {
          headers: {
            "content-type": "application/json",
          },
        }),
      ),
    ).rejects.toThrow();

    expect(cancel)
      .toHaveBeenCalledTimes(1);
  });

  it.each([null, [], 123, "success"])(
    "rejects invalid JSON response shape %#",
    async (value) => {
      await expect(
        readCheckoutUpstream(json(value)),
      ).rejects.toThrow(
        "INVALID_UPSTREAM_RESPONSE",
      );
    },
  );
});
