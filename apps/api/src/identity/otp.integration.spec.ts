import { afterAll, describe, expect, it } from "vitest";
import { OtpChannel, OtpPurpose } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { OtpService } from "./otp.service";

// Run against an isolated migrated database, as with the existing VOD integration suites.
describe("OTP database lifecycle", () => {
  const prisma = new PrismaService();
  const service = new OtpService(prisma);
  const destinationNormalized = `otp-test-${Date.now()}`;
  const input = { channel: OtpChannel.SMS, purpose: OtpPurpose.PHONE_VERIFICATION, destinationNormalized };
  afterAll(async () => {
    await prisma.otpChallenge.deleteMany({ where: { destinationNormalized } });
    await prisma.$disconnect();
  });
  it("serializes concurrent issuance, enforces cooldown after consumption, and rejects replay", async () => {
    const results = await Promise.allSettled([service.createChallenge(input), service.createChallenge(input)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failure.reason.getStatus()).toBe(429);
    expect(failure.reason.getResponse()).toMatchObject({ code: "OTP_RESEND_COOLDOWN", retryAfter: expect.any(Number) });
    const issued = (results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<OtpService["createChallenge"]>>>).value;
    const verify = { challengeId: issued.challengeId, code: issued.code, purpose: input.purpose, destinationNormalized };
    const consumed = await Promise.all([service.consumeChallenge(verify), service.consumeChallenge(verify)]);
    expect(consumed.filter((r) => r.ok)).toHaveLength(1);
    expect(await service.consumeChallenge(verify)).toMatchObject({ ok: false, reason: "already_used" });
    await expect(service.createChallenge(input)).rejects.toMatchObject({ status: 429 });
    const status = await service.status(issued.challengeId, destinationNormalized);
    expect(status.valid).toBe(false);
    expect(status.resendAvailableAt).toEqual(issued.resendAvailableAt);
    expect(JSON.stringify(status)).not.toContain(issued.code);
  });
  it("limits concurrent wrong guesses and rejects an expired code", async () => {
    await prisma.otpChallenge.updateMany({ where: { destinationNormalized }, data: { createdAt: new Date(Date.now() - 61_000) } });
    const issued = await service.createChallenge(input);
    const verify = { challengeId: issued.challengeId, purpose: input.purpose, destinationNormalized };
    const wrong = issued.code === "000000" ? "111111" : "000000";
    await Promise.all(Array.from({ length: 12 }, () => service.consumeChallenge({ ...verify, code: wrong })));
    const row = await prisma.otpChallenge.findUniqueOrThrow({ where: { id: issued.challengeId } });
    expect(row.attemptCount).toBe(row.maxAttempts);
    expect(await service.consumeChallenge({ ...verify, code: issued.code })).toMatchObject({ ok: false, reason: "max_attempts" });
    await prisma.otpChallenge.update({ where: { id: issued.challengeId }, data: { expiresAt: new Date(Date.now() - 1) } });
    expect(await service.consumeChallenge({ ...verify, code: issued.code })).toMatchObject({ ok: false, reason: "expired" });
    await expect(service.status(issued.challengeId, "another-phone")).rejects.toMatchObject({ status: 400 });
  });
});
