import "reflect-metadata";
import { ApplicationExceptionFilter } from "../errors/application-exception.filter";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { SecurityEventsService } from "../security/security-events.service";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";
import { SessionService } from "./session.service";
import { OtpService } from "./otp.service";
import { RateLimitStubGuard } from "./rate-limit.stub";
import { MESSAGING_PROVIDER } from "./messaging/messaging.types";

describe("identity HTTP lifecycle (controlled messaging, real database/session)", () => {
  const prisma = new PrismaService();
  const phone = `099${String(Date.now()).slice(-8)}`;
  const username = `auth_${Date.now()}`;
  let app: INestApplication;
  let deliveredCode = "";
  const send = vi.fn(async ({ code }: { code: string }) => { deliveredCode = code; });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [IdentityController],
      providers: [IdentityService, SessionService, OtpService, RateLimitStubGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: MESSAGING_PROVIDER, useValue: { sendVerificationCode: send } },
        { provide: SecurityEventsService, useValue: { record: vi.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalFilters(new ApplicationExceptionFilter(prisma));
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  afterAll(async () => {
    await prisma.otpChallenge.deleteMany({ where: { destinationNormalized: phone } });
    await prisma.user.deleteMany({ where: { username } });
    await app?.close();
    await prisma.$disconnect();
  });
  it("validates phone, returns server timings without OTP, creates a session, and rejects replay", async () => {
    const http = app.getHttpServer();
    const invalid = await request(http).post("/identity/otp/request").send({ phone: "not a valid phone" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.requestId).toBeTruthy();
    const issued = await request(http).post("/identity/otp/request").send({ phone });
    expect(issued.status).toBe(200);
    expect(issued.body).toMatchObject({ expiresAt: expect.any(String), resendAvailableAt: expect.any(String), serverTime: expect.any(String) });
    expect(JSON.stringify(issued.body)).not.toContain(deliveredCode);
    const payload = { phone, challengeId: issued.body.challengeId, username, email: `${username}@example.test` };
    const wrong = await request(http).post("/identity/otp/verify").send({ ...payload, code: deliveredCode === "000000" ? "111111" : "000000" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe("OTP_INVALID_CODE");
    const verified = await request(http).post("/identity/otp/verify").send({ ...payload, code: deliveredCode });
    expect(verified.status).toBe(200);
    expect(verified.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    const token = verified.headers["x-session-token"]!;
    const sessions = app.get(SessionService);
    expect((await sessions.findValidSession(token))?.user.username).toBe(username);
    const replay = await request(http).post("/identity/otp/verify").send({ ...payload, code: deliveredCode });
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe("OTP_SESSION_INVALID");
    const retry = await request(http).post("/identity/otp/request").send({ phone });
    expect(retry.status).toBe(429);
    expect(retry.headers["retry-after"]).toBeTruthy();
    await sessions.revokeByRawToken(token);
    expect(await sessions.findValidSession(token)).toBeNull();
  });
  it("does not reveal account registration status before OTP verification", async () => {
    const response = await request(app.getHttpServer()).post("/identity/otp/verify").send({ phone: "09120000001", challengeId: "unknown", code: "123456" });
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("OTP_SESSION_INVALID");
  });
  it("distinguishes a failed account read after OTP consumption from a failed session write", async () => {
    await prisma.otpChallenge.updateMany({ where: { destinationNormalized: phone }, data: { createdAt: new Date(Date.now() - 120_000) } });
    const http = app.getHttpServer();
    const issued = await request(http).post("/identity/otp/request").send({phone});
    expect(issued.status).toBe(200);
    const accountStore = app.get(IdentityService) as unknown as { resolveVerifiedAccount: () => Promise<unknown> };
    const read = vi.spyOn(accountStore, "resolveVerifiedAccount").mockRejectedValueOnce(new Error("controlled account lookup failure"));
    try {
      const failed = await request(http).post("/identity/otp/verify").send({
        phone, challengeId: issued.body.challengeId, code: deliveredCode,
      });
      expect(failed.status).toBe(503);
      expect(failed.body).toMatchObject({code: "OTP_ACCOUNT_UNAVAILABLE", requestId: expect.any(String)});
      expect(failed.headers["set-cookie"]).toBeUndefined();
      expect((await prisma.otpChallenge.findUniqueOrThrow({where: {id: issued.body.challengeId}})).consumedAt).not.toBeNull();
    } finally { read.mockRestore(); }
  });
  it("keeps OTP consumed when session creation fails and provides safe new-code recovery", async () => {
    await prisma.otpChallenge.updateMany({ where: { destinationNormalized: phone }, data: { createdAt: new Date(Date.now() - 120_000) } });
    const issued = await request(app.getHttpServer()).post("/identity/otp/request").send({ phone });
    expect(issued.status).toBe(200);
    const create = vi.spyOn(app.get(SessionService), "createSession").mockRejectedValueOnce(new Error("database secret must not escape"));
    const payload = { phone, challengeId: issued.body.challengeId, code: deliveredCode };
    const failed = await request(app.getHttpServer()).post("/identity/otp/verify").send(payload);
    expect(failed.status).toBe(503);
    expect(failed.body.code).toBe("OTP_SESSION_FAILED");
    expect(JSON.stringify(failed.body)).not.toContain("secret");
    await vi.waitFor(async () => {
      const event = await prisma.activityLog.findFirst({ where: { entityId: failed.body.requestId, action: "application.error" } });
      expect(event).not.toBeNull();
      expect(JSON.stringify(event)).not.toContain("database secret");
    });
    await prisma.activityLog.deleteMany({ where: { entityId: failed.body.requestId, action: "application.error" } });
    const challenge = await prisma.otpChallenge.findUniqueOrThrow({ where: { id: issued.body.challengeId } });
    expect(challenge.consumedAt).not.toBeNull();
    create.mockRestore();
    const replay = await request(app.getHttpServer()).post("/identity/otp/verify").send(payload);
    expect(replay.status).toBe(401);
    await prisma.otpChallenge.updateMany({ where: { destinationNormalized: phone }, data: { createdAt: new Date(Date.now() - 120_000) } });
    const recovery = await request(app.getHttpServer()).post("/identity/otp/request").send({ phone });
    expect(recovery.status).toBe(200);
  });
});
