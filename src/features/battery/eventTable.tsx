import type { ColumnDef } from "../../components/VirtualizedTable/VirtualizedTable";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import type { IndexedEvent } from "../../domain/types";

const fmt = (ts: number) => new Date(ts).toISOString().replace("T", " ").slice(0, 19);

export function eventColumns(): ColumnDef<IndexedEvent>[] {
  return [
    {
      id: "timestamp",
      header: "Timestamp",
      width: "200px",
      cell: (e) => <span className="num">{fmt(e.ts)}</span>,
    },
    { id: "status", header: "Status", width: "140px", cell: (e) => <StatusBadge status={e.status} /> },
    {
      id: "voltage",
      header: "Voltage",
      numeric: true,
      cell: (e) => `${e.metrics.voltage.toFixed(3)} V`,
    },
    {
      id: "current",
      header: "Current",
      numeric: true,
      cell: (e) => `${e.metrics.current.toFixed(2)} A`,
    },
    {
      id: "temperature",
      header: "Temp",
      numeric: true,
      cell: (e) => `${e.metrics.temperature.toFixed(1)} °C`,
    },
    {
      id: "soc",
      header: "SoC",
      numeric: true,
      cell: (e) => `${e.metrics.state_of_charge.toFixed(1)} %`,
    },
    {
      id: "soh",
      header: "SoH",
      numeric: true,
      cell: (e) => `${e.metrics.state_of_health.toFixed(2)} %`,
    },
    { id: "id", header: "Event", width: "130px", cell: (e) => <span className="num">{e.id}</span> },
  ];
}
