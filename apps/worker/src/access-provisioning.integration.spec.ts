import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { PrismaClient, claimLicenseProvisioning, PROVISIONING_REVIEW } from "@zharfa/database";
import { processAccessProvisioning } from "./access-provisioning.js";

const db = new PrismaClient();
const prefix = `provision_${Date.now()}`;
const users: string[] = [];
async function fixture() {
  const name = `${prefix}_${users.length}`;
  const user = await db.user.create({ data: { username: name, usernameNormalized: name, email: `${name}@example.test`, displayName: "Test" } });
  users.push(user.id);
  const course = await db.course.create({ data: { slug: name, title: "Test", offerKind: "PAID", publicationStatus: "PUBLISHED" } });
  await db.spotPlayerCourseMapping.create({ data: { courseId: course.id, spotPlayerCourseId: "controlled", enabled: true } });
  await db.spotPlayerSetting.upsert({ where: { id: "default" }, create: { id: "default", technicalEnabled: true }, update: { technicalEnabled: true } });
  const order = await db.order.create({ data: { userId: user.id, courseId: course.id, status: "PAID", listPriceToman: 50000, amountToman: 50000 } });
  const license = await db.spotPlayerLicense.create({ data: { userId: user.id, courseId: course.id, orderId: order.id, accessSource: "PAID_ORDER", status: "QUEUED", idempotencyKey: name } });
  vi.stubEnv("SPOTPLAYER_API_KEY", "controlled-key"); vi.stubEnv("SPOTPLAYER_MOCK_HOOKS", "false");
  return { order, license, job: { licenseId: license.id, idempotencyKey: name, correlationId: 'c8065701-a1af-4b5a-889d-86f7b085406b' } };
}
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
afterAll(async () => {
  await db.activityLog.deleteMany({where:{action:"application.error",entityId:'c8065701-a1af-4b5a-889d-86f7b085406b'}});
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.course.deleteMany({ where: { slug: { startsWith: prefix } } });
  await db.$disconnect();
});
describe("durable provisioning claim (real PostgreSQL, controlled provider)", () => {
  it("allows one external issuance across simultaneous worker executions", async () => {
    const f = await fixture();
    const fetchMock = vi.fn(async () => Response.json({ _id: "provider-id", key: "controlled-license" }));
    vi.stubGlobal("fetch", fetchMock);
    await Promise.all([processAccessProvisioning(db, f.job), processAccessProvisioning(db, f.job)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((await db.spotPlayerLicense.findUniqueOrThrow({ where: { id: f.license.id } })).status).toBe("SUCCEEDED");
  });
  it("holds timeouts and crash windows across worker restart without issuing again", async () => {
    const f = await fixture();
    const fetchMock = vi.fn().mockRejectedValue(new Error("controlled timeout"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await processAccessProvisioning(db, f.job)).toMatchObject({ outcome: "reconciliation_required" });
    const incident = await db.activityLog.findFirstOrThrow({where:{action:"application.error",entityId:f.job.correlationId},orderBy:{createdAt:"desc"}});
    expect(incident.metadata).toMatchObject({service:"worker",requestId:f.job.correlationId,resourceId:f.license.id});
    expect(JSON.stringify(incident.metadata)).not.toMatch(/controlled-key|controlled-license/);
    await processAccessProvisioning(db, f.job);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((await db.spotPlayerLicense.findUniqueOrThrow({ where: { id: f.license.id } })).lastError).toBe(PROVISIONING_REVIEW);
    const crashed = await fixture();
    expect(await claimLicenseProvisioning(db, crashed.license.id)).toBe(true);
    await processAccessProvisioning(db, crashed.job);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("preserves late provider identifiers without restoring refunded access", async () => {
    const f = await fixture();
    vi.stubGlobal("fetch", vi.fn(async () => {
      await db.order.update({ where: { id: f.order.id }, data: { status: "REFUNDED" } });
      return Response.json({ _id: "late-provider-id", key: "late-license" });
    }));
    expect(await processAccessProvisioning(db, f.job)).toMatchObject({ outcome: "access_revoked" });
    const saved = await db.spotPlayerLicense.findUniqueOrThrow({ where: { id: f.license.id } });
    expect(saved.status).toBe("FAILED"); expect(saved.spotPlayerLicenseId).toBe("late-provider-id");
  });
});
