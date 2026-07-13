import type { IndexedEvent, BatteryStatus } from "../../domain/types";
import type { Point } from "../../domain/downsample";
import { lttb } from "../../domain/downsample";
import { byStatus, byTimeRange, applyFilters } from "../../domain/filter";
import { resolveRange, type RangeKey } from "../../domain/timeRange";

/** Max points handed to any chart series. Enforced before Recharts sees data. */
export const CHART_BUDGET = 600;

export interface BatterySeries {
  temperature: Point[];
  voltage: Point[];
  soc: Point[];
  soh: Point[];
  windowCount: number;
}

const project = (events: readonly IndexedEvent[], pick: (e: IndexedEvent) => number): Point[] =>
  lttb(
    events.map((e) => ({ x: e.t, y: pick(e) })),
    CHART_BUDGET,
  );

/** Build the four downsampled chart series for a battery within a time window. */
export function buildSeries(
  events: readonly IndexedEvent[],
  range: RangeKey,
  anchor: number,
): BatterySeries {
  const { startMs, endMs } = resolveRange(range, anchor);
  const windowed = applyFilters(events, [byTimeRange(startMs, endMs)]);
  return {
    temperature: project(windowed, (e) => e.metrics.temperature),
    voltage: project(windowed, (e) => e.metrics.voltage),
    soc: project(windowed, (e) => e.metrics.state_of_charge),
    soh: project(windowed, (e) => e.metrics.state_of_health),
    windowCount: windowed.length,
  };
}

/** Events for the table: filtered by status, sorted DESC by timestamp. */
export function tableEvents(
  events: readonly IndexedEvent[],
  statuses: readonly BatteryStatus[],
): IndexedEvent[] {
  const filtered = applyFilters(events, [byStatus(statuses)]);
  return filtered.sort((a, b) => b.t - a.t || (a.id < b.id ? 1 : -1));
}
