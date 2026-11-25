import {
  describe,
  expect,
  it,
} from "vitest";

import {
  PaymentProvider,
} from "@zharfa/database";

import {
  shouldDeferFailedVerification,
} from "./payment-verification-policy";

import type {
  VerifyPaymentResult,
} from "./payment-gateway.types";

const realProviders = [
  PaymentProvider.ZARINPAL,
  PaymentProvider.AQAYE_PARDAKHT,
];

describe("Payment verification state integrity", () => {
  for (const provider of realProviders) {
    describe(provider, () => {
      it.each([
        "Network timeout",
        "Connection refused",
        "Temporary provider failure",
        "Invalid gateway JSON",
        "Oversized gateway response",
        "Callback reported failure",
        "Contradictory gateway response",
        "Gateway unavailable",
      ])("defers uncertain result: %s", (reason) => {
        expect(
          shouldDeferFailedVerification(
            provider,
            {
              ok: false,
              reason,
            },
          ),
        ).toBe(true);
      });

      it("preserves state when credentials are missing", () => {
        expect(
          shouldDeferFailedVerification(
            provider,
            {
              ok: false,
              reason: "missing credentials",
              integrationStatus:
                "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED",
            },
          ),
        ).toBe(true);
      });

      it("preserves state when gateway is disabled", () => {
        expect(
          shouldDeferFailedVerification(
            provider,
            {
              ok: false,
              reason: "disabled",
              integrationStatus: "DISABLED",
            },
          ),
        ).toBe(true);
      });

      it("does not defer authoritative successful verification", () => {
        const result: VerifyPaymentResult = {
          ok: true,
          refId: "synthetic-ref",
          alreadyVerified: false,
          raw: {},
        };

        expect(
          shouldDeferFailedVerification(
            provider,
            result,
          ),
        ).toBe(false);
      });

      it("preserves successful idempotent verification", () => {
        expect(
          shouldDeferFailedVerification(
            provider,
            {
              ok: true,
              refId: "synthetic-ref",
              alreadyVerified: true,
              raw: {},
            },
          ),
        ).toBe(false);
      });
    });
  }
});
