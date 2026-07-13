import type { DataBundle } from "../../state/dataContext";
import type { BatterySnapshot } from "../../domain/aggregate";
import type { IndexedEvent } from "../../domain/types";
import { assessRisk } from "../../domain/analytics";
import type { FleetSortKey, SortDir } from "../../state/filters";

/** Stable module-level empty array — never a fresh `[]` feeding a memo. */
const NO_EVENTS: readonly IndexedEvent[] = [];

export interface FleetRow extends BatterySnapshot {
  risk: number;
  riskReasons: string[];
}

/** Join each snapshot with its transparent risk score. Computed once per bundle. */
export function buildFleetRows(bundle: DataBundle): FleetRow[] {
  return bundle.snapshots.map((snapshot) => {
    const events = bundle.index.get(snapshot.batteryId) ?? NO_EVENTS;
    const risk = assessRisk(snapshot.batteryId, events);
    return { ...snapshot, risk: risk.score, riskReasons: risk.reasons };
  });
}

function compareBy(row: FleetRow, key: FleetSortKey): number | string {
  switch (key) {
    case "batteryId":
      return row.batteryId;
    case "soh":
      return row.soh;
    case "soc":
      return row.soc;
    case "temperature":
      return row.temperature;
    case "voltage":
      return row.voltage;
    case "status":
      return row.status;
    case "eventCount":
      return row.eventCount;
    case "lastSeen":
      return row.lastSeen;
    case "risk":
      return row.risk;
  }
}

/**
 * Total, stable sort: compare on the key, then ALWAYS break ties on batteryId so
 * identical values render in identical order on every run.
 */
export function sortFleetRows(rows: readonly FleetRow[], key: FleetSortKey, dir: SortDir): FleetRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = compareBy(a, key);
    const bv = compareBy(b, key);
    let cmp: number;
    if (typeof av === "string" && typeof bv === "string") cmp = av < bv ? -1 : av > bv ? 1 : 0;
    else cmp = Number(av) - Number(bv);
    if (cmp !== 0) return sign * cmp;
    // deterministic tie-break, independent of sort direction
    return a.batteryId < b.batteryId ? -1 : a.batteryId > b.batteryId ? 1 : 0;
  });
}

export function filterBySearch(rows: readonly FleetRow[], search: string): FleetRow[] {
  const q = search.trim().toLowerCase();
  if (q === "") return rows.slice();
  return rows.filter((r) => r.batteryId.toLowerCase().includes(q));
}

/** Top-N by risk score (descending), tie-broken by batteryId. */
export function needsAttention(rows: readonly FleetRow[], n: number): FleetRow[] {
  return sortFleetRows(rows, "risk", "desc").slice(0, n);
}
