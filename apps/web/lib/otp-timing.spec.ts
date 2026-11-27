import { describe, expect, it } from "vitest";
import { otpCountdown, otpSeconds } from "./otp-timing";

describe("server-derived OTP countdown", () => {
  const serverTime = "2026-11-27T12:00:00Z";
  const deadline = "2026-11-27T12:01:00Z";
  it("uses elapsed time rather than the device wall clock", () => {
    expect(otpSeconds(deadline, serverTime, 0)).toBe(60);
    expect(otpSeconds(deadline, serverTime, 15_100)).toBe(45);
  });
  it("catches up after a background pause without extending validity", () => {
    expect(otpSeconds(deadline, serverTime, 90_000)).toBe(0);
  });
  it("accepts a refreshed server reference", () => {
    expect(otpSeconds(deadline, "2026-11-27T12:00:45Z", 0)).toBe(15);
  });
  it("renders Persian minutes and seconds", () => {
    expect(otpCountdown(89)).toBe("۰۱:۲۹");
    expect(otpCountdown(0)).toBe("۰۰:۰۰");
  });
});
