import {
  describe,
  expect,
  it,
} from "vitest";

import {
  normalizePaymentCallback,
  mergePaymentCallback,
} from "./payment-callback-policy";

describe("Payment callback input security", () => {
  it("preserves legitimate ZarinPal callbacks", () => {
    expect(
      normalizePaymentCallback({
        Authority: "A00000123",
        Status: "OK",
        orderId: "order_1",
      }),
    ).toEqual({
      Authority: "A00000123",
      Status: "OK",
      orderId: "order_1",
    });
  });

  it("preserves legitimate Aqaye callbacks", () => {
    expect(
      normalizePaymentCallback({
        transid: "TX-123",
        status: "1",
        tracking_number: "998877",
        cardnumber: "6037-****-1234",
      }),
    ).toMatchObject({
      transid: "TX-123",
      status: "1",
    });
  });

  it.each([
    null,
    undefined,
    [],
    {},
    123,
    "callback",
    { Authority: [] },
    { Authority: ["one", "two"] },
    { Authority: { nested: true } },
    { Authority: "../transaction" },
    { Authority: "abc?value=1" },
    { Authority: "A".repeat(257) },
    { Authority: "valid", Status: ["OK"] },
    { Authority: "valid", web: ["https://dxcode.ir"] },
    { Authority: "valid", web: "a\nb" },
    { Authority: "valid", orderId: "../order" },
    { Authority: "valid", orderId: "A".repeat(129) },
  ])("rejects malformed callback %#", (input) => {
    expect(() =>
      normalizePaymentCallback(input),
    ).toThrow();
  });

  it("rejects contradictory authority aliases", () => {
    expect(() =>
      normalizePaymentCallback({
        Authority: "one",
        transid: "two",
      }),
    ).toThrow("CONFLICTING_CALLBACK_FIELDS");
  });

  it("rejects contradictory status aliases", () => {
    expect(() =>
      normalizePaymentCallback({
        Authority: "valid",
        Status: "OK",
        status: "NOK",
      }),
    ).toThrow("CONFLICTING_CALLBACK_FIELDS");
  });

  it("accepts identical aliases", () => {
    expect(
      normalizePaymentCallback({
        Authority: "valid",
        authority: "valid",
      }),
    ).toMatchObject({
      Authority: "valid",
      authority: "valid",
    });
  });

  it("discards unsupported callback fields", () => {
    expect(
      normalizePaymentCallback({
        Authority: "valid",
        arbitrary: "synthetic",
      }),
    ).toEqual({
      Authority: "valid",
    });
  });

  it("rejects excessive callback fields", () => {
    const data = Object.fromEntries(
      Array.from(
        { length: 40 },
        (_, i) => [`field${i}`, "test"],
      ),
    );

    expect(() =>
      normalizePaymentCallback({
        Authority: "valid",
        ...data,
      }),
    ).toThrow("TOO_MANY_CALLBACK_FIELDS");
  });

  it("rejects conflicting query and body fields", () => {
    expect(() =>
      mergePaymentCallback(
        { transid: "first" },
        { transid: "second" },
      ),
    ).toThrow("CONFLICTING_CALLBACK_INPUT");
  });

  it("accepts matching query and body fields", () => {
    expect(
      mergePaymentCallback(
        { transid: "valid" },
        {
          transid: "valid",
          status: "1",
        },
      ),
    ).toEqual({
      transid: "valid",
      status: "1",
    });
  });
});
