import type { ReactNode } from "react";
import type { ColumnDef, SortDirection } from "../../components/VirtualizedTable/VirtualizedTable";
import { SOH_RISK_THRESHOLD, TEMP_RISK_THRESHOLD } from "../../domain/types";
import type { BatterySnapshot } from "../../domain/types";

const fmtTime = (ts: number) => new Date(ts).toISOString().slice(0, 16).replace("T", " ");

/** Why a row is flagged, spelled out — colour is never the only carrier. */
function RiskFlag({ snapshot }: { snapshot: BatterySnapshot }) {
  const hot = snapshot.metrics.temperature > TEMP_RISK_THRESHOLD;
  const degraded = snapshot.metrics.state_of_health < SOH_RISK_THRESHOLD;
  if (!hot && !degraded) return null;
  const reason = [degraded ? "degraded" : null, hot ? "over temperature" : null]
    .filter(Boolean)
    .join(" and ");
  return (
    <span className={`risk ${hot && degraded ? "critical" : ""}`} title={reason}>
      <span aria-hidden="true">⚠ </span>
      {reason}
    </span>
  );
}

export function fleetColumns(render: {
  badge: (snapshot: BatterySnapshot) => ReactNode;
  health: (snapshot: BatterySnapshot) => ReactNode;
}): ColumnDef<BatterySnapshot>[] {
  return [
    {
      id: "batteryId",
      header: "Battery",
      sortable: true,
      width: "120px",
      cell: (s) => <span className="num">{s.batteryId}</span>,
    },
    { id: "status", header: "Status", sortable: true, width: "130px", cell: render.badge },
    { id: "soh", header: "State of health", sortable: true, width: "170px", cell: render.health },
    {
      id: "soc",
      header: "Charge",
      sortable: true,
      numeric: true,
      width: "90px",
      cell: (s) => `${s.metrics.state_of_charge.toFixed(1)}%`,
    },
    {
      id: "temp",
      header: "Temp",
      sortable: true,
      numeric: true,
      width: "90px",
      cell: (s) => `${s.metrics.temperature.toFixed(1)}°`,
    },
    {
      id: "voltage",
      header: "Voltage",
      sortable: true,
      numeric: true,
      width: "90px",
      cell: (s) => `${s.metrics.voltage.toFixed(2)}V`,
    },
    {
      id: "events",
      header: "Events",
      sortable: true,
      numeric: true,
      width: "80px",
      cell: (s) => s.eventCount,
    },
    {
      id: "lastSeen",
      header: "Last seen",
      sortable: true,
      width: "160px",
      cell: (s) => <span className="num">{fmtTime(s.lastSeen)}</span>,
    },
    { id: "flag", header: "", width: "180px", cell: (s) => <RiskFlag snapshot={s} /> },
  ];
}

const ACCESSORS: Record<string, (s: BatterySnapshot) => number | string> = {
  batteryId: (s) => s.batteryId,
  status: (s) => s.status,
  soh: (s) => s.metrics.state_of_health,
  soc: (s) => s.metrics.state_of_charge,
  temp: (s) => s.metrics.temperature,
  voltage: (s) => s.metrics.voltage,
  events: (s) => s.eventCount,
  lastSeen: (s) => s.lastSeen,
};

/** Sort is total and stable: battery ID always breaks the tie, so identical data
 *  always renders in an identical order. */
export function sortSnapshots(
  snapshots: readonly BatterySnapshot[],
  columnId: string,
  direction: SortDirection,
): BatterySnapshot[] {
  const accessor = ACCESSORS[columnId] ?? ACCESSORS["batteryId"];
  if (accessor === undefined) return [...snapshots];
  const sign = direction === "asc" ? 1 : -1;

  return [...snapshots].sort((a, b) => {
    const left = accessor(a);
    const right = accessor(b);
    const primary =
      typeof left === "string" && typeof right === "string"
        ? left.localeCompare(right)
        : Number(left) - Number(right);
    if (primary !== 0) return primary * sign;
    return a.batteryId.localeCompare(b.batteryId);
  });
}
