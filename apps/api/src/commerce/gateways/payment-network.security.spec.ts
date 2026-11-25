import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  readPaymentResponse,
  isValidGatewayIdentifier,
  PAYMENT_MAX_RESPONSE_BYTES,
  PAYMENT_TIMEOUT_MS,
} from "./payment-response";

import {
  aqayeCreateTransaction,
  aqayeVerifyTransaction,
  AQAYE_CREATE_URL,
  AQAYE_VERIFY_URL,
} from "./aqayepardakht.client";

import {
  ZarinPalAdapter,
} from "./zarinpal.adapter";

function json(
  body: unknown,
  status = 200,
): Response {
  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        "content-type": "application/json",
      },
    },
  );
}

const verifyParams = {
  pin: "synthetic-test-pin",
  amount: 10000,
  transid: "synthetic-transaction",
};

const createParams = {
  pin: "synthetic-test-pin",
  amount: 10000,
  callback: "https://dxcode.ir/payment/callback",
};

describe("Payment gateway response security", () => {
  it("accepts a bounded JSON object", async () => {
    await expect(
      readPaymentResponse(
        json({ status: "success" }),
      ),
    ).resolves.toEqual({
      status: "success",
    });
  });

  it.each([
    null,
    [],
    123,
    "success",
    true,
  ])("rejects invalid response shape %#", async (value) => {
    await expect(
      readPaymentResponse(json(value)),
    ).rejects.toThrow(
      "INVALID_GATEWAY_RESPONSE",
    );
  });

  it("rejects malformed gateway JSON", async () => {
    await expect(
      readPaymentResponse(
        new Response("<html>Gateway failure</html>"),
      ),
    ).rejects.toThrow(
      "INVALID_GATEWAY_JSON",
    );
  });

  it("rejects oversized declared responses", async () => {
    const response = new Response("{}", {
      headers: {
        "content-length": String(
          PAYMENT_MAX_RESPONSE_BYTES + 1,
        ),
      },
    });

    await expect(
      readPaymentResponse(response),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it("rejects oversized streamed responses", async () => {
    const response = new Response(
      new Uint8Array(
        PAYMENT_MAX_RESPONSE_BYTES + 1,
      ),
    );

    await expect(
      readPaymentResponse(response),
    ).rejects.toThrow(
      "PROVIDER_RESPONSE_TOO_LARGE",
    );
  });

  it.each([
    "",
    null,
    123,
    {},
    [],
    "../transaction",
    "transaction/path",
    "transaction?query",
    "transaction#fragment",
    "transaction with space",
    "A".repeat(257),
  ])("rejects invalid gateway identifier %#", (value) => {
    expect(
      isValidGatewayIdentifier(value),
    ).toBe(false);
  });

  it("accepts ordinary gateway identifiers", () => {
    expect(
      isValidGatewayIdentifier(
        "A0000000000-test_123",
      ),
    ).toBe(true);
  });
});

describe("AqayePardakht network security", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("preserves legitimate payment creation", async () => {
    const mock = vi.fn(async () =>
      json({
        status: "success",
        transid: "valid-transaction",
      }),
    );

    vi.stubGlobal("fetch", mock);

    const result =
      await aqayeCreateTransaction(
        createParams,
      );

    expect(result.ok).toBe(true);

    expect(mock).toHaveBeenCalledWith(
      AQAYE_CREATE_URL,
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("applies the gateway request deadline", async () => {
    const timeout = vi.spyOn(
      AbortSignal,
      "timeout",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          status: "success",
          code: "1",
        }),
      ),
    );

    await aqayeVerifyTransaction(
      verifyParams,
    );

    expect(timeout).toHaveBeenCalledWith(
      PAYMENT_TIMEOUT_MS,
    );
  });

  it("rejects payment creation on unsuccessful HTTP status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          status: "success",
          transid: "valid-transaction",
        }, 503),
      ),
    );

    const result =
      await aqayeCreateTransaction(
        createParams,
      );

    expect(result.ok).toBe(false);
  });

  it("rejects invalid transaction identifiers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          status: "success",
          transid: "../unexpected",
        }),
      ),
    );

    const result =
      await aqayeCreateTransaction(
        createParams,
      );

    expect(result.ok).toBe(false);
  });

  it.each(["1", "2"])(
    "preserves legitimate verification code %s",
    async (code) => {
      const mock = vi.fn(async () =>
        json({
          status: "success",
          code,
        }),
      );

      vi.stubGlobal("fetch", mock);

      const result =
        await aqayeVerifyTransaction(
          verifyParams,
        );

      expect(result.ok).toBe(true);

      expect(mock).toHaveBeenCalledWith(
        AQAYE_VERIFY_URL,
        expect.objectContaining({
          redirect: "error",
          signal: expect.any(AbortSignal),
        }),
      );
    },
  );

  it.each(["1", "2"])(
    "rejects successful code on HTTP failure %s",
    async (code) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          json({
            status: "success",
            code,
          }, 500),
        ),
      );

      const result =
        await aqayeVerifyTransaction(
          verifyParams,
        );

      expect(result.ok).toBe(false);
    },
  );

  it.each(["1", "2"])(
    "rejects contradictory failure status %s",
    async (code) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          json({
            status: "error",
            code,
          }),
        ),
      );

      const result =
        await aqayeVerifyTransaction(
          verifyParams,
        );

      expect(result.ok).toBe(false);
    },
  );

  it("preserves legacy successful responses without status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({ code: "2" }),
      ),
    );

    const result =
      await aqayeVerifyTransaction(
        verifyParams,
      );

    expect(result.ok).toBe(true);
  });
});

describe("ZarinPal verification network security", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function adapter() {
    vi.stubEnv(
      "ZARINPAL_MERCHANT_ID",
      "synthetic-test-merchant",
    );

    vi.stubEnv(
      "ZARINPAL_SANDBOX",
      "true",
    );

    vi.stubEnv(
      "ZARINPAL_TECHNICAL_ENABLED",
      "true",
    );

    return new ZarinPalAdapter();
  }

  function input(): Parameters<
    ZarinPalAdapter["verifyPayment"]
  >[0] {
    return {
      amountToman: 10000,
      authority: "synthetic-authority",
      callbackStatus: "OK",
    } as Parameters<
      ZarinPalAdapter["verifyPayment"]
    >[0];
  }

  it.each([100, 101])(
    "preserves valid verification code %s",
    async (code) => {
      const mock = vi.fn(async () =>
        json({
          data: {
            code,
            ref_id: 123456,
          },
        }),
      );

      vi.stubGlobal("fetch", mock);

      const result =
        await adapter().verifyPayment(
          input(),
        );

      expect(result.ok).toBe(true);

      expect(mock).toHaveBeenCalledWith(
        "https://sandbox.zarinpal.com/pg/v4/payment/verify.json",
        expect.objectContaining({
          redirect: "error",
          cache: "no-store",
          signal: expect.any(AbortSignal),
        }),
      );
    },
  );

  it.each([100, 101])(
    "rejects success code on HTTP failure %s",
    async (code) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          json({
            data: {
              code,
              ref_id: 123456,
            },
          }, 503),
        ),
      );

      const result =
        await adapter().verifyPayment(
          input(),
        );

      expect(result.ok).toBe(false);
    },
  );

  it("rejects malformed provider responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response("invalid-json"),
      ),
    );

    const result =
      await adapter().verifyPayment(
        input(),
      );

    expect(result.ok).toBe(false);
  });

  it("rejects oversized provider responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          new Uint8Array(
            PAYMENT_MAX_RESPONSE_BYTES + 1,
          ),
        ),
      ),
    );

    const result =
      await adapter().verifyPayment(
        input(),
      );

    expect(result.ok).toBe(false);
  });
});
