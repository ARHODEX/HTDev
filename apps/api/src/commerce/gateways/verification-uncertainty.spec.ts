import { afterEach, describe, expect, it, vi } from "vitest";
import { AqayePardakhtAdapter } from "./aqayepardakht.adapter";
import { ZarinPalAdapter } from "./zarinpal.adapter";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("negative verification never proves a new charge is safe", () => {
  it("keeps a negative ZarinPal verification unresolved", async () => {
    vi.stubEnv("ZARINPAL_MERCHANT_ID", "controlled-test-merchant");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: { code: -51 } })));
    expect(await new ZarinPalAdapter().verifyPayment({ amountToman: 50000, authority: "test-authority" })).toMatchObject({ ok: false, outcomeUnknown: true });
  });
  it("keeps a negative AqayePardakht verification unresolved", async () => {
    vi.stubEnv("AQAYE_PARDAKHT_PIN", "sandbox");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "error", code: "0" })));
    expect(await new AqayePardakhtAdapter().verifyPayment({ amountToman: 50000, authority: "test-authority", sandbox: true })).toMatchObject({ ok: false, outcomeUnknown: true });
  });
});
