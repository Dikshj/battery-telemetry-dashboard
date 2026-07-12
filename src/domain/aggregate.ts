import type { BatteryIndex } from "./indexes";
import type {
  BatterySnapshot,
  BatteryStatus,
  FleetKpis,
  IndexedEvent,
  MetricKey,
} from "./types";
import { STATUSES, isAtRisk } from "./types";

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;

/** Events must be ascending by ts (buildBatteryIndex guarantees this). */
export function snapshotFor(
  batteryId: string,
  events: readonly IndexedEvent[],
): BatterySnapshot | null {
  const latest = events[events.length - 1];
  const earliest = events[0];
  if (latest === undefined || earliest === undefined) return null;

  return {
    batteryId,
    status: latest.status,
    metrics: latest.metrics,
    lastSeen: latest.ts,
    eventCount: events.length,
    avgTemperature: mean(events.map((e) => e.metrics.temperature)),
    sohDelta: latest.metrics.state_of_health - earliest.metrics.state_of_health,
  };
}

export function buildSnapshots(index: BatteryIndex): BatterySnapshot[] {
  const snapshots: BatterySnapshot[] = [];
  for (const [batteryId, events] of index) {
    const snapshot = snapshotFor(batteryId, events);
    if (snapshot !== null) snapshots.push(snapshot);
  }
  return snapshots.sort((a, b) => a.batteryId.localeCompare(b.batteryId));
}

const emptyStatusCounts = (): Record<BatteryStatus, number> => ({
  charging: 0,
  discharging: 0,
  idle: 0,
});

/** Fleet KPIs are averages over the *latest snapshot per battery*, not over all
 *  events. Averaging raw events would weight chatty batteries more heavily and
 *  give you a fleet health number that moves when nothing about the fleet changed. */
export function fleetKpis(
  snapshots: readonly BatterySnapshot[],
  totalEvents: number,
): FleetKpis {
  const statusCounts = emptyStatusCounts();
  for (const snapshot of snapshots) statusCounts[snapshot.status]++;

  return {
    batteryCount: snapshots.length,
    eventCount: totalEvents,
    avgStateOfHealth: mean(snapshots.map((s) => s.metrics.state_of_health)),
    avgTemperature: mean(snapshots.map((s) => s.metrics.temperature)),
    statusCounts,
    atRiskCount: snapshots.filter(isAtRisk).length,
  };
}

export interface HistogramBin {
  label: string;
  from: number;
  to: number;
  count: number;
}

/** SoH histogram. Bins are [from, to), except the final bin which is closed so
 *  a perfect 100 doesn't fall off the end. */
export function healthDistribution(
  snapshots: readonly BatterySnapshot[],
  binSize = 5,
  min = 80,
  max = 100,
): HistogramBin[] {
  const binCount = Math.max(1, Math.ceil((max - min) / binSize));
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const from = min + i * binSize;
    const to = from + binSize;
    return { label: `${from}–${to}`, from, to, count: 0 };
  });

  for (const snapshot of snapshots) {
    const soh = snapshot.metrics.state_of_health;
    const raw = Math.floor((soh - min) / binSize);
    const i = Math.min(Math.max(raw, 0), binCount - 1);
    const bin = bins[i];
    if (bin !== undefined) bin.count++;
  }
  return bins;
}

export function statusBreakdown(
  snapshots: readonly BatterySnapshot[],
): { status: BatteryStatus; count: number }[] {
  const counts = emptyStatusCounts();
  for (const snapshot of snapshots) counts[snapshot.status]++;
  return STATUSES.map((status) => ({ status, count: counts[status] }));
}

export interface SeriesPoint {
  ts: number;
  value: number;
}

export function toSeries(
  events: readonly IndexedEvent[],
  metric: MetricKey,
): SeriesPoint[] {
  return events.map((event) => ({ ts: event.ts, value: event.metrics[metric] }));
}
