import { BadRequestException } from "@nestjs/common";

const KEY_URN = /^urn:zharfa:vod-key:([0-9a-f]{32})$/i;
const EXT_X_KEY =
  /#EXT-X-KEY:METHOD=AES-128,URI="([^"]+)"(?:,IV=(0x[0-9a-fA-F]+))?/;

export type PlaylistRewriteContext = {
  /** Absolute path prefix for media under Nest delivery, no trailing slash. */
  mediaBasePath: string;
  /** Absolute path for key endpoint including keyId placeholder already resolved. */
  keyUrl: string;
  expectedKeyId: string;
};

/**
 * Rewrites a stored package playlist for a single authorized session.
 * Does not mutate on-disk packages — response-time only.
 */
export function rewriteHlsPlaylist(
  source: string,
  ctx: PlaylistRewriteContext,
): string {
  const expected = ctx.expectedKeyId.toLowerCase();
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      out.push(line);
      continue;
    }

    if (trimmed.startsWith("#EXT-X-KEY:")) {
      const m = trimmed.match(EXT_X_KEY);
      if (!m) {
        throw new BadRequestException("فرمت کلید پلی‌لیست نامعتبر است.");
      }
      const uri = m[1]!;
      const iv = m[2];
      const urn = uri.match(KEY_URN);
      if (!urn) {
        throw new BadRequestException("URI کلید ناشناخته است.");
      }
      const keyId = urn[1]!.toLowerCase();
      if (keyId !== expected) {
        throw new BadRequestException("شناسهٔ کلید با نسخهٔ مجاز هم‌خوان نیست.");
      }
      const ivPart = iv ? `,IV=${iv}` : "";
      out.push(`#EXT-X-KEY:METHOD=AES-128,URI="${ctx.keyUrl}"${ivPart}`);
      continue;
    }

    if (trimmed.startsWith("#")) {
      // Defense-in-depth: reject URI-bearing tags the packager should never emit
      // (#EXT-X-MEDIA / MAP / SESSION-KEY / etc.). Delivery must not pass them through.
      if (/\bURI\s*=/i.test(trimmed) || /:\/\//.test(trimmed)) {
        throw new BadRequestException("تگ HLS با URI غیرمجاز است.");
      }
      out.push(line);
      continue;
    }

    // Media / playlist URI line
    const rel = normalizePlaylistRef(trimmed);
    out.push(`${ctx.mediaBasePath}/${rel}`);
  }

  return out.join("\n");
}

function normalizePlaylistRef(ref: string): string {
  const cleaned = ref.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (
    cleaned.includes("..") ||
    cleaned.startsWith("/") ||
    cleaned.includes("://") ||
    cleaned.includes("?")
  ) {
    throw new BadRequestException("ارجاع پلی‌لیست نامعتبر است.");
  }
  // Master refs: stream_N/index.m3u8
  // Variant refs: seg_NNNN.ts
  if (
    !/^stream_\d+\/index\.m3u8$/.test(cleaned) &&
    !/^seg_\d+\.ts$/.test(cleaned)
  ) {
    throw new BadRequestException("ارجاع رسانه در پلی‌لیست مجاز نیست.");
  }
  return cleaned;
}

/**
 * Resolve a variant-relative segment ref against the variant directory
 * (e.g. stream_0 + seg_00001.ts → stream_0/seg_00001.ts).
 */
export function resolveVariantRelativePath(
  variantDir: string,
  playlistRef: string,
): string {
  const dir = variantDir.replace(/\\/g, "/").replace(/\/+$/, "");
  if (!/^stream_\d+$/.test(dir)) {
    throw new BadRequestException("پوشهٔ واریانت نامعتبر است.");
  }
  const ref = playlistRef.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (ref.includes("..") || ref.includes("/") || !/^seg_\d+\.ts$/.test(ref)) {
    throw new BadRequestException("ارجاع سگمنت نامعتبر است.");
  }
  return `${dir}/${ref}`;
}
