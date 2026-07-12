import type { BatteryStatus, IndexedEvent, MetricKey, TimeRange } from "./types";

export type EventPredicate = (event: IndexedEvent) => boolean;

/** Time range is inclusive on both ends: a picker set to "the whole dataset"
 *  must not silently drop the newest reading. */
export function byTimeRange(range: TimeRange | null): EventPredicate {
  if (range === null) return () => true;
  return (event) => event.ts >= range.from && event.ts <= range.to;
}

/** An empty selection means "no filter", not "match nothing" — otherwise clearing
 *  the last checkbox blanks the table, which reads as a bug to the user. */
export function byStatus(statuses: readonly BatteryStatus[]): EventPredicate {
  if (statuses.length === 0) return () => true;
  const allowed = new Set(statuses);
  return (event) => allowed.has(event.status);
}

export function byMetricThreshold(
  metric: MetricKey,
  bounds: { min?: number; max?: number },
): EventPredicate {
  return (event) => {
    const value = event.metrics[metric];
    if (bounds.min !== undefined && value < bounds.min) return false;
    if (bounds.max !== undefined && value > bounds.max) return false;
    return true;
  };
}

export function every(...predicates: readonly EventPredicate[]): EventPredicate {
  return (event) => predicates.every((predicate) => predicate(event));
}

export function applyFilters(
  events: readonly IndexedEvent[],
  predicate: EventPredicate,
): IndexedEvent[] {
  return events.filter(predicate);
}

/** Relative windows are anchored to the dataset's newest timestamp, not Date.now().
 *  The data is historical; anchoring to wall-clock renders four empty charts. */
export type RelativeRange = "all" | "7d" | "24h";
const WINDOW_MS: Record<Exclude<RelativeRange, "all">, number> = {
  "7d": 7 * 24 * 3600 * 1000,
  "24h": 24 * 3600 * 1000,
};

export function resolveRange(
  relative: RelativeRange,
  dataset: TimeRange | null,
): TimeRange | null {
  if (dataset === null || relative === "all") return dataset;
  return { from: dataset.to - WINDOW_MS[relative], to: dataset.to };
}
