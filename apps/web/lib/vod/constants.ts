/** Legacy multi-entry cookie name — cleared on BFF mutations; not a credential store. */
export const VOD_CREDENTIAL_COOKIE = "zharfa_vod_cred";

/** Path used when expiring the legacy cookie. */
export const VOD_CREDENTIAL_COOKIE_PATH = "/api/vod";

/**
 * Renew when remaining lifetime is at or below this fraction of the
 * original issued→expires window (derived from Nest expiresAt, not hardcoded TTL).
 */
export const VOD_RENEWAL_REMAINING_FRACTION = 0.25;

/** Absolute floor for renewal remaining time (ms). */
export const VOD_RENEWAL_MIN_REMAINING_MS = 30_000;
