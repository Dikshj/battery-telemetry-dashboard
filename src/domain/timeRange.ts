// Pure time-window resolution. React-free and unit-tested.

export type RangeKey = "24h" | "7d" | "all";

export interface ResolvedRange {
  startMs: number;
  endMs: number;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Resolve a relative window against an EXPLICIT anchor — the dataset's newest
 * timestamp, never `Date.now()`. The data is historical: a wall-clock-relative
 * "last 24h" over a months-old file renders four empty charts and looks broken.
 * The anchor is passed in so this stays pure and testable.
 */
export function resolveRange(range: RangeKey, anchorMs: number): ResolvedRange {
  switch (range) {
    case "24h":
      return { startMs: anchorMs - DAY, endMs: anchorMs };
    case "7d":
      return { startMs: anchorMs - 7 * DAY, endMs: anchorMs };
    case "all":
      return { startMs: Number.NEGATIVE_INFINITY, endMs: Number.POSITIVE_INFINITY };
  }
}

export const RANGE_LABELS: Record<RangeKey, string> = {
  "24h": "24h",
  "7d": "7d",
  all: "All",
};
