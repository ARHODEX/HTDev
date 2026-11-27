import { licenseOrderIsPaid, saveProvisionedLicense, REFUND_LICENSE_REVIEW, claimLicenseProvisioning, PROVISIONING_REVIEW, recordOperationalIncident } from "@zharfa/database";
/**
 * BullMQ AccessProvisioning processor.
 * Mirrors apps/api SpotPlayerService.processProvisioning rules:
 * - Never invent license keys
 * - SUCCEEDED only when SpotPlayer returns _id + key
 * - Idempotent skip when already SUCCEEDED with key
 * Official API: https://spotplayer.ir/help/api
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import {
  GatewayCredentialsStatus,
  PrismaClient,
  SpotPlayerLicenseStatus,
} from "@zharfa/database";

const DEFAULT_ENDPOINT = "https://panel.spotplayer.ir/license/edit/";

function deriveKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.SPOTPLAYER_CRYPTO_SECRET?.trim() ||
    "local-dev-only-spotplayer-crypto";
  return createHash("sha256").update(secret).digest();
}

function decryptSecret(payload: string): string | null {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(":");
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveKey(),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

function resolveApiKey(encrypted: string | null | undefined): string | null {
  const fromEnv = process.env.SPOTPLAYER_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  if (encrypted) return decryptSecret(encrypted);
  return null;
}

export type AccessProvisioningJobData = {
  correlationId?: string;
  licenseId: string;
  idempotencyKey: string;
};

export async function processAccessProvisioning(
  prisma: PrismaClient,
  data: AccessProvisioningJobData,
): Promise<{ outcome: string; reason?: string }> {
  const license = await prisma.spotPlayerLicense.findUnique({
    where: { id: data.licenseId },
    include: { user: true, course: true },
  });
  if (!license) {
    throw new Error(`License ${data.licenseId} not found`);
  }

  if (!(await licenseOrderIsPaid(prisma, license))) {
    await prisma.spotPlayerLicense.update({ where: { id: license.id }, data: { status: SpotPlayerLicenseStatus.FAILED, lastError: REFUND_LICENSE_REVIEW } });
    return { outcome: "access_revoked" };
  }

  if (
    license.status === SpotPlayerLicenseStatus.SUCCEEDED &&
    license.licenseKey?.trim()
  ) {
    return { outcome: "already_succeeded" };
  }

  if (license.accessSource === "FREE_COURSE") {
    return { outcome: "legacy_free_review_required" };
  }
  let setting = await prisma.spotPlayerSetting.findUnique({
    where: { id: "default" },
  });
  if (!setting) {
    setting = await prisma.spotPlayerSetting.create({
      data: {
        id: "default",
        technicalEnabled: true,
        testMode: true,
        credentialsStatus: process.env.SPOTPLAYER_API_KEY?.trim()
          ? GatewayCredentialsStatus.PRESENT
          : GatewayCredentialsStatus.MISSING,
        licenseEndpoint: DEFAULT_ENDPOINT,
      },
    });
  }

  if (!(await claimLicenseProvisioning(prisma, license.id))) return { outcome: "reconciliation_required" };
  let dispatched = false;

  const fail = async (reason: string, raw?: unknown) => {
    if (dispatched) {
      await saveProvisionedLicense(prisma, license.id, { lastError: PROVISIONING_REVIEW });
      await recordOperationalIncident(prisma, { requestId: data.correlationId, service: "worker", operation: "spotplayer.create", code: "PROVISIONING_OUTCOME_UNKNOWN", resourceId: license.id });
      return { outcome: "reconciliation_required", reason: PROVISIONING_REVIEW };
    }
    await saveProvisionedLicense(prisma, license.id, {
        status: SpotPlayerLicenseStatus.FAILED,
        lastError: reason,
        lastAttemptAt: new Date(),
        ...(raw !== undefined ? { providerPayload: raw as object } : {}),
    });
    return { outcome: "failed", reason };
  };

  if (!setting.technicalEnabled) {
    return fail("SpotPlayer technicalEnabled=false (DISABLED).");
  }

  const mapping = await prisma.spotPlayerCourseMapping.findUnique({
    where: { courseId: license.courseId },
  });
  if (!mapping?.enabled || !mapping.spotPlayerCourseId.trim()) {
    return fail("Course has no enabled SpotPlayer course mapping.");
  }

  const watermark =
    license.user.phone?.trim() ||
    license.user.email?.trim() ||
    license.user.username;

  // Mock hook must run before credential gate — unique key per (user, course) job.
  if (process.env.SPOTPLAYER_MOCK_HOOKS === "true") {
    if (process.env.SPOTPLAYER_MOCK_FAIL === "true") {
      return fail("Mock SpotPlayer forced failure.", { mock: true });
    }
    const id = `mock_lic_worker_${license.id}_${Date.now()}`;
    const licenseKey = `mock-key-${id}`;
    const saved = await saveProvisionedLicense(prisma, license.id, {
        status: SpotPlayerLicenseStatus.SUCCEEDED,
        spotPlayerLicenseId: id,
        licenseKey,
        licenseUrl: `/${id}/mock/`,
        provisionedAt: new Date(),
        lastError: null,
        providerPayload: {
          _id: id,
          key: licenseKey,
          mock: true,
          course: mapping.spotPlayerCourseId,
          userId: license.userId,
        },
    });
    return { outcome: saved.status === SpotPlayerLicenseStatus.SUCCEEDED ? "succeeded" : "access_revoked" };
  }

  const apiKey = resolveApiKey(setting.apiKeyEncrypted);
  if (!apiKey) {
    return fail(
      "SpotPlayer credentials missing (IMPLEMENTED_BUT_CREDENTIALS_REQUIRED).",
    );
  }

  const endpoint =
    process.env.SPOTPLAYER_LICENSE_ENDPOINT?.trim() ||
    setting.licenseEndpoint?.trim() ||
    DEFAULT_ENDPOINT;

  const body = {
    test: setting.testMode,
    course: [mapping.spotPlayerCourseId.trim()],
    name: license.user.displayName || license.user.username,
    watermark: { texts: [{ text: watermark }] },
    payload: license.orderId ?? license.idempotencyKey,
  };

  let raw: unknown;
  try {
    dispatched = true;
    const res = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: {
        "Content-Type": "application/json",
        $API: apiKey,
        $LEVEL: "-1",
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    try {
      raw = JSON.parse(text) as unknown;
    } catch {
      raw = text;
    }
    if (!res.ok) {
      const msg =
        typeof raw === "object" &&
        raw &&
        "ex" in raw &&
        typeof (raw as { ex?: { msg?: string } }).ex?.msg === "string"
          ? (raw as { ex: { msg: string } }).ex.msg
          : `SpotPlayer HTTP ${res.status}`;
      return fail(msg, raw);
    }
  } catch (err) {
    return fail(err instanceof Error ? err.message : "network error");
  }

  if (
    typeof raw !== "object" ||
    raw === null ||
    !("_id" in raw) ||
    !("key" in raw)
  ) {
    return fail(
      "SpotPlayer response missing _id/key — refusing to invent a license.",
      raw,
    );
  }

  const licenseId = String((raw as { _id: unknown })._id ?? "");
  const licenseKey = String((raw as { key: unknown }).key ?? "");
  const licenseUrl = String((raw as { url?: unknown }).url ?? "");
  if (!licenseId || !licenseKey) {
    return fail(
      "SpotPlayer returned empty _id/key — refusing to invent a license.",
      raw,
    );
  }

  const saved = await saveProvisionedLicense(prisma, license.id, {
      status: SpotPlayerLicenseStatus.SUCCEEDED,
      spotPlayerLicenseId: licenseId,
      licenseKey,
      licenseUrl: licenseUrl || null,
      provisionedAt: new Date(),
      lastError: null,
      providerPayload: raw as object,
  });

  return { outcome: saved.status === SpotPlayerLicenseStatus.SUCCEEDED ? "succeeded" : "access_revoked" };
}

/** Exported for completeness; encryption lives primarily in API admin path. */
export function encryptSecretForTests(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}
