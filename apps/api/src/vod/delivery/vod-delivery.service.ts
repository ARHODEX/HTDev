import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { ContentKeyAuthzService } from "../key-authz/content-key-authz.service";
import { VodOpsTelemetryService } from "../ops/vod-ops-telemetry.service";
import {
  OBJECT_STORAGE,
} from "../storage/object-storage.module";
import type { ObjectStorageAdapter } from "../storage/object-storage.types";
import type { EntitlementActor } from "../entitlement/vod-entitlement.service";
import {
  buildKeyObjectKey,
  unwrapContentKeyBytes,
} from "./content-key-material";
import {
  assertSafeHlsRelativePath,
  buildPackageObjectKey,
  contentTypeForHlsPath,
} from "./delivery-path";
import { rewriteHlsPlaylist } from "./playlist-rewrite";
import {
  VodDeliveryAuthzService,
  type DeliveryChannel,
} from "./vod-delivery-authz.service";

export type MediaDeliveryResult = {
  body: Buffer;
  contentType: string;
  cacheControl: string;
};

export type KeyDeliveryResult = {
  /** Exactly 16 raw AES-128 bytes — never JSON. */
  body: Buffer;
  contentType: "application/octet-stream";
  cacheControl: string;
};

const NO_STORE =
  "private, no-store, no-cache, must-revalidate, max-age=0";

@Injectable()
export class VodDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deliveryAuthz: VodDeliveryAuthzService,
    private readonly keyAuthz: ContentKeyAuthzService,
    @Inject(OBJECT_STORAGE)
    private readonly storage: ObjectStorageAdapter,
    @Optional()
    @Inject(VodOpsTelemetryService)
    private readonly vodOps?: VodOpsTelemetryService,
  ) {}

  async deliverPlaylistOrSegment(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    relativePath: string;
    channel: DeliveryChannel;
  }): Promise<MediaDeliveryResult> {
    const ctx = await this.deliveryAuthz.authorize({
      actor: input.actor,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
      channel: input.channel,
    });

    const rel = assertSafeHlsRelativePath(input.relativePath);
    const objectKey = buildPackageObjectKey({
      courseId: ctx.courseId,
      assetId: ctx.videoAssetId,
      version: ctx.versionNumber,
      relativePath: rel,
    });

    let bytes: Buffer;
    try {
      bytes = await this.storage.get("package", objectKey);
    } catch {
      throw new NotFoundException("رسانه یافت نشد.");
    }

    if (rel.endsWith(".m3u8")) {
      if (!ctx.keyId) {
        throw new ForbiddenException("کلید محتوا برای این نسخه موجود نیست.");
      }
      const mediaBasePath = this.mediaBaseForPlaylist(
        ctx.sessionId,
        rel,
        input.channel,
      );
      const keyUrl = this.keyUrlForSession(
        ctx.sessionId,
        ctx.keyId,
        input.channel,
      );
      const rewritten = rewriteHlsPlaylist(bytes.toString("utf8"), {
        mediaBasePath,
        keyUrl,
        expectedKeyId: ctx.keyId,
      });
      return {
        body: Buffer.from(rewritten, "utf8"),
        contentType: contentTypeForHlsPath(rel),
        cacheControl: NO_STORE,
      };
    }

    return {
      body: bytes,
      contentType: contentTypeForHlsPath(rel),
      cacheControl: NO_STORE,
    };
  }

  async deliverContentKey(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    keyId: string;
    channel: DeliveryChannel;
  }): Promise<KeyDeliveryResult> {
    const t0 = Date.now();
    try {
      const result = await this.deliverContentKeyInner(input);
      this.vodOps?.emit({
        category: "delivery",
        eventName: "delivery.key",
        outcome: "SUCCESS",
        sessionId: input.sessionId,
        latencyMs: Date.now() - t0,
        httpStatus: 200,
        meta: { channel: input.channel },
        bumpCounter: true,
      });
      return result;
    } catch (err) {
      const denied =
        err instanceof ForbiddenException ||
        err instanceof UnauthorizedException ||
        err instanceof NotFoundException;
      this.vodOps?.emit({
        category: "delivery",
        eventName: "delivery.key",
        outcome: denied ? "DENIED" : "FAILURE",
        sessionId: input.sessionId,
        latencyMs: Date.now() - t0,
        errorCategory: denied ? "forbidden" : "key_delivery_failed",
        message: err instanceof Error ? err.message : "key delivery failed",
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async deliverContentKeyInner(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    keyId: string;
    channel: DeliveryChannel;
  }): Promise<KeyDeliveryResult> {
    // Full key authz (session + entitlement + key/version consistency).
    await this.keyAuthz.authorize({
      userId: input.actor.userId,
      role: input.actor.role,
      keyId: input.keyId,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
    });

    // Channel + scope revalidation (student vs review delivery policy).
    const ctx = await this.deliveryAuthz.authorize({
      actor: input.actor,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
      channel: input.channel,
    });

    const keyId = input.keyId.replace(/[^a-f0-9]/gi, "").toLowerCase();
    if (!ctx.keyId || ctx.keyId.toLowerCase() !== keyId) {
      throw new ForbiddenException("شناسهٔ کلید با نسخهٔ مجاز هم‌خوان نیست.");
    }

    const row = await this.prisma.videoContentKey.findUnique({
      where: { keyId },
    });
    if (!row || row.revokedAt) {
      throw new ForbiddenException("کلید لغو شده است.");
    }
    if (row.videoAssetId !== ctx.videoAssetId) {
      throw new ForbiddenException("عدم تطابق کلید و دارایی.");
    }
    if (row.versionId && row.versionId !== ctx.assetVersionId) {
      throw new ForbiddenException("عدم تطابق کلید و نسخه.");
    }

    const keyBytes = await this.loadRawKeyBytes({
      assetId: ctx.videoAssetId,
      version: ctx.versionNumber,
      keyId,
      wrappedKey: row.wrappedKey,
    });

    if (keyBytes.length !== 16) {
      throw new ServiceUnavailableException("کلید محتوا نامعتبر است.");
    }

    return {
      body: keyBytes,
      contentType: "application/octet-stream",
      cacheControl: NO_STORE,
    };
  }

  private async loadRawKeyBytes(input: {
    assetId: string;
    version: number;
    keyId: string;
    wrappedKey: string;
  }): Promise<Buffer> {
    const objectKey = buildKeyObjectKey({
      assetId: input.assetId,
      version: input.version,
      keyId: input.keyId,
    });
    try {
      const fromStore = await this.storage.get("key", objectKey);
      if (fromStore.length === 16) return fromStore;
    } catch {
      // Fall through to unwrap — never log key material.
    }
    const unwrapped = unwrapContentKeyBytes(input.wrappedKey);
    if (!unwrapped) {
      throw new ServiceUnavailableException("کلید محتوا در دسترس نیست.");
    }
    return unwrapped;
  }

  private deliveryMediaPrefix(
    sessionId: string,
    channel: DeliveryChannel,
  ): string {
    return channel === "review"
      ? `/vod/delivery/review/sessions/${sessionId}/media`
      : `/vod/delivery/sessions/${sessionId}/media`;
  }

  private mediaBaseForPlaylist(
    sessionId: string,
    rel: string,
    channel: DeliveryChannel,
  ): string {
    const base = this.deliveryMediaPrefix(sessionId, channel);
    const m = rel.match(/^(stream_\d+)\/index\.m3u8$/);
    if (m) return `${base}/${m[1]}`;
    return base;
  }

  private keyUrlForSession(
    sessionId: string,
    keyId: string,
    channel: DeliveryChannel,
  ): string {
    const prefix =
      channel === "review"
        ? `/vod/delivery/review/sessions/${sessionId}/keys`
        : `/vod/delivery/sessions/${sessionId}/keys`;
    return `${prefix}/${keyId}`;
  }
}
