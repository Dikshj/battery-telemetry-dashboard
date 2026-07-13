import type { BatteryStatus, IndexedEvent, MetricKey } from "./types";

export type EventFilter = (event: IndexedEvent) => boolean;

/** Keep events whose status is in the allowed set. Empty set keeps everything. */
export function byStatus(statuses: readonly BatteryStatus[]): EventFilter {
  if (statuses.length === 0) return () => true;
  const allowed = new Set<BatteryStatus>(statuses);
  return (event) => allowed.has(event.status);
}

/** Keep events within [startMs, endMs] — both boundaries inclusive. */
export function byTimeRange(startMs: number, endMs: number): EventFilter {
  return (event) => event.t >= startMs && event.t <= endMs;
}

/** Keep events whose metric lies within [min, max], inclusive. */
export function byMetricRange(metric: MetricKey, min: number, max: number): EventFilter {
  return (event) => {
    const value = event.metrics[metric];
    return value >= min && value <= max;
  };
}

/** AND-compose filters. With no filters, keeps everything. */
export function composeFilters(...filters: readonly EventFilter[]): EventFilter {
  return (event) => filters.every((f) => f(event));
}

export function applyFilters(
  events: readonly IndexedEvent[],
  filters: readonly EventFilter[],
): IndexedEvent[] {
  if (filters.length === 0) return events.slice();
  const predicate = composeFilters(...filters);
  return events.filter(predicate);
}
