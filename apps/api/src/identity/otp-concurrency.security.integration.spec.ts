import {
  describe,
  expect,
  it,
  afterAll,
} from "vitest";

import {
  PrismaClient,
  OtpChannel,
  OtpPurpose,
} from "@zharfa/database";

import { OtpService } from "./otp.service";

describe("OTP issuance and consumption security", () => {
  const url = process.env.DATABASE_URL ?? "";

  if (
    !/^postgresql:\/\/security_test:[a-f0-9]+@127\.0\.0\.1:\d+\/zharfa_wave_a_test\?schema=public$/.test(url)
  ) {
    it.skip("Requires isolated security database", () => {});
    return;
  }

  const prisma = new PrismaClient();
  const otp = new OtpService(prisma as never);
  const prefix = `otp-security-${Date.now()}`;

  const input = (suffix: string) => ({
    channel: OtpChannel.SMS,
    purpose: OtpPurpose.PHONE_VERIFICATION,
    destinationNormalized: `${prefix}-${suffix}`,
  });

  afterAll(async () => {
    try {
      await prisma.otpChallenge.deleteMany({
        where: {
          destinationNormalized: {
            startsWith: prefix,
          },
        },
      });
    } finally {
      await prisma.$disconnect();
    }
  });

  it("issues only one OTP during concurrent requests", async () => {
    const destination = input("concurrent");

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        otp.createChallenge(destination),
      ),
    );

    expect(
      results.filter((r) => r.status === "fulfilled"),
    ).toHaveLength(1);

    for (const result of results) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({
          status: 429,
        });
      }
    }

    expect(await prisma.otpChallenge.count({
      where: {
        destinationNormalized:
          destination.destinationNormalized,
      },
    })).toBe(1);
  });

  it("does not bypass cooldown after invalidation", async () => {
    const destination = input("invalidated");

    const challenge = await otp.createChallenge(destination);

    await otp.invalidateChallenge(challenge.challengeId);

    await expect(
      otp.createChallenge(destination),
    ).rejects.toMatchObject({
      status: 429,
    });
  });

  it("allows only one successful concurrent consumption", async () => {
    const destination = input("consume");

    const challenge = await otp.createChallenge(destination);

    const consumeInput = {
      challengeId: challenge.challengeId,
      code: challenge.code,
      purpose: destination.purpose,
      destinationNormalized:
        destination.destinationNormalized,
    };

    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        otp.consumeChallenge(consumeInput),
      ),
    );

    expect(
      results.filter((r) => r.ok),
    ).toHaveLength(1);
  });

  it("does not bypass cooldown after successful consumption", async () => {
    const destination = input("consumed");

    const challenge = await otp.createChallenge(destination);

    const result = await otp.consumeChallenge({
      challengeId: challenge.challengeId,
      code: challenge.code,
      purpose: destination.purpose,
      destinationNormalized:
        destination.destinationNormalized,
    });

    expect(result.ok).toBe(true);

    await expect(
      otp.createChallenge(destination),
    ).rejects.toMatchObject({
      status: 429,
    });
  });
});
