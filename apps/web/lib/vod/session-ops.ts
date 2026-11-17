import {
  VOD_RENEWAL_MIN_REMAINING_MS,
  VOD_RENEWAL_REMAINING_FRACTION,
} from "./constants";
import type { VodCredentialEntry } from "./credential-crypto";
import type {
  NestCreateSessionResponse,
  NestValidateResponse,
} from "./nest-client";
import { safeCreateResponse, safeValidateResponse } from "./nest-client";

/**
 * Whether BFF should call Nest renew based on Nest-provided expiresAt
 * and credential issuedAt (never a hardcoded absolute TTL).
 */
export function shouldRenewCredential(
  entry: VodCredentialEntry,
  now = Date.now(),
): boolean {
  const expires = new Date(entry.expiresAt).getTime();
  const issued = new Date(entry.issuedAt).getTime();
  if (!Number.isFinite(expires) || !Number.isFinite(issued)) return true;
  if (expires <= now) return true;
  const lifetime = Math.max(1, expires - issued);
  const remaining = expires - now;
  const threshold = Math.max(
    VOD_RENEWAL_MIN_REMAINING_MS,
    lifetime * VOD_RENEWAL_REMAINING_FRACTION,
  );
  return remaining <= threshold;
}

export function buildCredentialFromCreate(
  userId: string,
  raw: NestCreateSessionResponse,
  issuedAt = new Date().toISOString(),
): VodCredentialEntry {
  return {
    v: 1,
    userId,
    sessionId: raw.sessionId,
    sessionToken: raw.sessionToken,
    courseId: raw.courseId,
    lessonId: raw.lessonId,
    videoAssetId: raw.videoAssetId,
    accessMode: raw.accessMode,
    expiresAt: raw.expiresAt,
    issuedAt,
  };
}

export function applyCreateSuccess(
  userId: string,
  created: NestCreateSessionResponse,
): {
  entry: VodCredentialEntry;
  response: ReturnType<typeof safeCreateResponse>;
} {
  return {
    entry: buildCredentialFromCreate(userId, created),
    response: safeCreateResponse(created),
  };
}

export function applyRenewSuccess(
  userId: string,
  renewed: NestCreateSessionResponse & { renewed?: boolean },
): {
  entry: VodCredentialEntry;
  response: ReturnType<typeof safeCreateResponse> & {
    renewed: true;
    previousSessionId: string;
  };
} {
  const entry = buildCredentialFromCreate(userId, renewed);
  return {
    entry,
    response: {
      ...safeCreateResponse(renewed),
      renewed: true,
      // In-place rotate keeps the same sessionId.
      previousSessionId: renewed.sessionId,
    },
  };
}

export function applyValidateSuccess(raw: NestValidateResponse) {
  return safeValidateResponse(raw);
}

/** Assert request body ids look like cuid/uuid-ish opaque ids (not URLs). */
export function looksLikeOpaqueId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length < 8 || value.length > 64) return false;
  if (/[:/\s]/.test(value)) return false;
  return true;
}
