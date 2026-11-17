import {
  bffDeliveryKeyPrefix,
  bffDeliveryMediaPrefix,
  MediaPathError,
  nestDeliveryKeyPrefix,
  nestDeliveryMediaPrefix,
} from "./media-path";

/**
 * Re-write Nest-absolute playlist URIs to same-origin BFF paths.
 * Fail closed if any URI escapes the expected session delivery tree.
 *
 * Nest already rewrote package-relative refs → `/vod/delivery/...`.
 * Browser must never hit Nest directly with session tokens.
 */

export function rewriteNestPlaylistToBff(
  source: string,
  input: {
    sessionId: string;
    channel: "student" | "review";
  },
): string {
  const nestMedia = nestDeliveryMediaPrefix(input.sessionId, input.channel);
  const nestKeys = nestDeliveryKeyPrefix(input.sessionId, input.channel);
  const bffMedia = bffDeliveryMediaPrefix(input.sessionId, input.channel);
  const bffKeys = bffDeliveryKeyPrefix(input.sessionId, input.channel);

  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      out.push(line);
      continue;
    }

    if (trimmed.startsWith("#EXT-X-KEY:")) {
      out.push(rewriteKeyLine(trimmed, nestKeys, bffKeys));
      continue;
    }

    if (trimmed.startsWith("#")) {
      if (/\bURI\s*=/i.test(trimmed) || /:\/\//.test(trimmed)) {
        throw new MediaPathError("invalid_path");
      }
      out.push(line);
      continue;
    }

    out.push(rewriteMediaUri(trimmed, nestMedia, bffMedia));
  }

  return out.join("\n");
}

function rewriteKeyLine(
  line: string,
  nestKeys: string,
  bffKeys: string,
): string {
  const m = line.match(
    /#EXT-X-KEY:METHOD=AES-128,URI="([^"]+)"(?:,IV=(0x[0-9a-fA-F]+))?/,
  );
  if (!m) throw new MediaPathError("invalid_path");
  const uri = m[1]!;
  const iv = m[2];
  if (!uri.startsWith(`${nestKeys}/`)) {
    throw new MediaPathError("invalid_path");
  }
  const keyId = uri.slice(nestKeys.length + 1);
  if (!/^[a-f0-9]{32}$/i.test(keyId) || keyId.includes("..")) {
    throw new MediaPathError("invalid_path");
  }
  const ivPart = iv ? `,IV=${iv}` : "";
  return `#EXT-X-KEY:METHOD=AES-128,URI="${bffKeys}/${keyId.toLowerCase()}"${ivPart}`;
}

function rewriteMediaUri(
  uri: string,
  nestMedia: string,
  bffMedia: string,
): string {
  if (uri.includes("://") || uri.includes("..") || uri.includes("?")) {
    throw new MediaPathError("invalid_path");
  }
  if (!uri.startsWith(`${nestMedia}/`)) {
    throw new MediaPathError("invalid_path");
  }
  const rest = uri.slice(nestMedia.length + 1);
  if (
    rest !== "master.m3u8" &&
    !/^stream_\d+\/index\.m3u8$/.test(rest) &&
    !/^stream_\d+\/seg_\d+\.ts$/.test(rest)
  ) {
    throw new MediaPathError("invalid_path");
  }
  return `${bffMedia}/${rest}`;
}
