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


  async function seedHistory(
    destination: ReturnType<typeof input>,
    count: number,
    ageMs: number,
  ) {
    await prisma.otpChallenge.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        channel: destination.channel,
        purpose: destination.purpose,
        destinationNormalized:
          destination.destinationNormalized,
        codeHash: otp.hashCode("000000"),
        createdAt: new Date(Date.now() - ageMs - i),
        consumedAt: new Date(Date.now() - ageMs),
        expiresAt: new Date(Date.now() - ageMs + 600000),
      })),
    });
  }

  it("blocks issuance after daily quota is exhausted", async () => {
    const destination = input("daily-limit");

    await seedHistory(destination, 10, 120000);

    await expect(
      otp.createChallenge(destination),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("allows issuance below daily quota", async () => {
    const destination = input("daily-allowed");

    await seedHistory(destination, 9, 120000);

    const result = await otp.createChallenge(destination);

    expect(result.challengeId).toBeTruthy();

    expect(await prisma.otpChallenge.count({
      where: {
        destinationNormalized:
          destination.destinationNormalized,
      },
    })).toBe(10);
  });

  it("excludes challenges older than 24 hours", async () => {
    const destination = input("daily-expired");

    await seedHistory(
      destination,
      10,
      25 * 60 * 60 * 1000,
    );

    await expect(
      otp.createChallenge(destination),
    ).resolves.toMatchObject({
      challengeId: expect.any(String),
    });
  });

  it("enforces quota under concurrent issuance", async () => {
    const destination = input("daily-concurrent");

    await seedHistory(destination, 9, 120000);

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
    })).toBe(10);
  });

  it("isolates quota between different destinations", async () => {
    const limited = input("daily-isolated-a");
    const other = input("daily-isolated-b");

    await seedHistory(limited, 10, 120000);

    await expect(
      otp.createChallenge(limited),
    ).rejects.toMatchObject({ status: 429 });

    await expect(
      otp.createChallenge(other),
    ).resolves.toMatchObject({
      challengeId: expect.any(String),
    });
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
