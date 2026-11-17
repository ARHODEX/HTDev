/** Fraction of authoritative duration required for completion (Phase 8.3). */
export const PLAYBACK_COMPLETION_THRESHOLD = 0.9;

/**
 * Allow seeking slightly past duration (player clock / rounding).
 * Positions beyond duration + tolerance are rejected.
 */
export const PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS = 2;

/** Ignore sub-second noise; positions must be finite and >= 0. */
export const PLAYBACK_POSITION_MIN_SECONDS = 0;
