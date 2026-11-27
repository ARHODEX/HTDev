import { PaymentProvider } from "@zharfa/database";

import type {
  VerifyPaymentResult,
} from "./payment-gateway.types";

export function shouldDeferFailedVerification(
  provider: PaymentProvider,
  result: VerifyPaymentResult,
): boolean {
  if (result.ok) {
    return false;
  }

  /*
   * A negative result from the current real gateway
   * adapters does not reliably distinguish a terminal
   * payment rejection from a transient network,
   * configuration or provider response failure.
   *
   * Preserve the transaction for reconciliation.
   * Never grant access without successful verification.
   */
  return (
    provider === PaymentProvider.ZARINPAL ||
    provider === PaymentProvider.AQAYE_PARDAKHT
  );
}
