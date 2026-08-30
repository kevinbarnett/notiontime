const HOUR = 3_600_000;
const DAY = 86_400_000;

/** Refetch cadence while the tab is visible and focused. */
export const REFRESH_INTERVAL_MS = 60_000;
/** Data older than this is refetched when the tab regains visibility/focus. */
export const STALE_MS = 60_000;

/**
 * How often the relative-time label needs re-rendering, by age of the
 * edited timestamp. Past 7 days the label is a static date - null stops ticking.
 */
export function tickDelayFor(ageMs: number): number | null {
  if (ageMs < HOUR) return 30_000;
  if (ageMs < DAY) return 300_000;
  if (ageMs < 7 * DAY) return HOUR;
  return null;
}

/** 2s, 4s, 8s, 16s, ... capped at 60s. */
export function backoffDelay(attempt: number): number {
  return Math.min(60_000, 2_000 * 2 ** attempt);
}

/** ±10% so many open Notion tabs don't align their refreshes. */
export function withJitter(ms: number, rand: number = Math.random()): number {
  return ms * (0.9 + 0.2 * rand);
}
