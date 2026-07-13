import type { BatteryStatus, IndexedEvent } from "./types";
import { STATUSES } from "./types";
import { mean } from "./stats";

export const FLAG_SOH = 85; // flag a battery whose latest SoH is below this
export const FLAG_TEMP = 40; // flag a battery whose latest temperature exceeds this

export interface BatterySnapshot {
  batteryId: string;
  latest: IndexedEvent;
  eventCount: number;
  lastSeen: number; // epoch ms of the latest reading
  soh: number;
  soc: number;
  temperature: number;
  voltage: number;
  current: number;
  status: BatteryStatus;
  flagged: boolean;
  flagReasons: string[]; // human-readable, never colour-only
}

/**
 * Latest-reading snapshot per battery. Input is a per-battery index whose groups
 * are already sorted ascending, so the latest event is the last element.
 */
export function buildSnapshots(index: Map<string, IndexedEvent[]>): BatterySnapshot[] {
  const snapshots: BatterySnapshot[] = [];
  for (const [batteryId, events] of index) {
    const latest = events[events.length - 1];
    if (latest === undefined) continue;

    const flagReasons: string[] = [];
    if (latest.metrics.state_of_health < FLAG_SOH)
      flagReasons.push(`SoH ${latest.metrics.state_of_health.toFixed(1)}% below ${FLAG_SOH}%`);
    if (latest.metrics.temperature > FLAG_TEMP)
      flagReasons.push(`temperature ${latest.metrics.temperature.toFixed(1)}°C over ${FLAG_TEMP}°C`);

    snapshots.push({
      batteryId,
      latest,
      eventCount: events.length,
      lastSeen: latest.t,
      soh: latest.metrics.state_of_health,
      soc: latest.metrics.state_of_charge,
      temperature: latest.metrics.temperature,
      voltage: latest.metrics.voltage,
      current: latest.metrics.current,
      status: latest.status,
      flagged: flagReasons.length > 0,
      flagReasons,
    });
  }
  // Stable default order: battery id ascending.
  snapshots.sort((a, b) => (a.batteryId < b.batteryId ? -1 : a.batteryId > b.batteryId ? 1 : 0));
  return snapshots;
}

export interface FleetKpis {
  batteryCount: number;
  avgSoh: number;
  avgTemp: number;
  statusCounts: Record<BatteryStatus, number>;
  flaggedCount: number;
}

/** Fleet-level KPIs over latest snapshots. Empty fleet returns 0s, never NaN. */
export function fleetKpis(snapshots: readonly BatterySnapshot[]): FleetKpis {
  return {
    batteryCount: snapshots.length,
    avgSoh: mean(snapshots.map((s) => s.soh)),
    avgTemp: mean(snapshots.map((s) => s.temperature)),
    statusCounts: statusBreakdown(snapshots),
    flaggedCount: snapshots.filter((s) => s.flagged).length,
  };
}

/**
 * Count of batteries by latest status. ALWAYS emits all three statuses, including
 * zero counts — a category that silently disappears (idle is ~0% here) reads as
 * a broken chart, not as "there are no idle batteries".
 */
export function statusBreakdown(
  snapshots: readonly BatterySnapshot[],
): Record<BatteryStatus, number> {
  const counts: Record<BatteryStatus, number> = { charging: 0, discharging: 0, idle: 0 };
  for (const s of snapshots) counts[s.status] += 1;
  return counts;
}

export interface HistogramBin {
  min: number;
  max: number;
  label: string;
  count: number;
}

/**
 * Histogram of a value across snapshots over [rangeMin, rangeMax] with `binCount`
 * equal-width bins. The final bin is inclusive of `rangeMax`, so a perfect SoH of
 * 100 lands in the last bin rather than falling off the end.
 */
export function healthHistogram(
  snapshots: readonly BatterySnapshot[],
  select: (s: BatterySnapshot) => number,
  rangeMin: number,
  rangeMax: number,
  binCount: number,
): HistogramBin[] {
  const width = (rangeMax - rangeMin) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const min = rangeMin + i * width;
    const max = rangeMin + (i + 1) * width;
    return { min, max, label: `${Math.round(min)}–${Math.round(max)}`, count: 0 };
  });
  for (const s of snapshots) {
    const value = select(s);
    let idx = Math.floor((value - rangeMin) / width);
    if (idx >= binCount) idx = binCount - 1; // rangeMax lands in the last bin
    if (idx < 0) idx = 0;
    const bin = bins[idx];
    if (bin) bin.count += 1;
  }
  return bins;
}

export { STATUSES };
