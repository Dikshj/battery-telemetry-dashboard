import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { DataGate } from "../DataGate";
import type { DataBundle } from "../../state/dataContext";
import { useFilters, type FleetSortKey } from "../../state/filters";
import { useDebouncedValue } from "../../state/hooks";
import { fleetKpis, healthHistogram } from "../../domain/aggregate";
import { MetricCard } from "../../components/MetricCard/MetricCard";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import { VirtualizedTable, type Column } from "../../components/VirtualizedTable/VirtualizedTable";
import { NeedsAttention } from "./NeedsAttention";
import { DataIntegrityPanel } from "./DataIntegrityPanel";
import { SohHistogram, StatusBreakdownChart } from "./FleetCharts";
import { buildFleetRows, sortFleetRows, filterBySearch, needsAttention, type FleetRow } from "./selectors";
import { fmt1, fmtRelative, riskClass } from "../../lib/format";

function FleetTable({ rows, anchor }: { rows: FleetRow[]; anchor: number }) {
  const navigate = useNavigate();
  const { sortKey, sortDir, toggleSort } = useFilters();

  const columns: Column<FleetRow>[] = [
    { key: "batteryId", header: "Battery", sortable: true, render: (r) => <strong>{r.batteryId}</strong> },
    { key: "status", header: "Status", sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "soh",
      header: "SoH",
      sortable: true,
      align: "right",
      render: (r) =>
        r.soh < 85 ? (
          <span className="inline-flag">
            <span aria-hidden="true">⚠</span> {fmt1(r.soh)}%
          </span>
        ) : (
          <span>{fmt1(r.soh)}%</span>
        ),
    },
    { key: "soc", header: "SoC", sortable: true, align: "right", render: (r) => `${fmt1(r.soc)}%` },
    {
      key: "temperature",
      header: "Temp",
      sortable: true,
      align: "right",
      render: (r) =>
        r.temperature > 40 ? (
          <span className="inline-flag">
            <span aria-hidden="true">⚠</span> {fmt1(r.temperature)}°C
          </span>
        ) : (
          <span>{fmt1(r.temperature)}°C</span>
        ),
    },
    { key: "voltage", header: "Voltage", sortable: true, align: "right", render: (r) => `${r.voltage.toFixed(2)} V` },
    { key: "eventCount", header: "Events", sortable: true, align: "right", render: (r) => r.eventCount },
    { key: "lastSeen", header: "Last seen", sortable: true, align: "right", render: (r) => fmtRelative(r.lastSeen, anchor) },
    {
      key: "risk",
      header: "Risk",
      sortable: true,
      align: "right",
      render: (r) => (
        <span className={`badge ${riskClass(r.risk)}`} style={{ minWidth: 34, justifyContent: "center" }}>
          {r.risk}
        </span>
      ),
    },
  ];

  return (
    <VirtualizedTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.batteryId}
      ariaLabel="Fleet batteries"
      sortKey={sortKey}
      sortDir={sortDir}
      onSort={(key) => toggleSort(key as FleetSortKey)}
      onRowClick={(r) => navigate(`/battery/${r.batteryId}`)}
      rowClassName={(r) => (r.flagged ? "flagged" : "")}
      emptyTitle="No batteries match your search"
      emptyMessage="Clear the search box to see the whole fleet."
      height={460}
    />
  );
}

function FleetContent({ data }: { data: DataBundle }) {
  const { search, setSearch, sortKey, sortDir } = useFilters();
  const debouncedSearch = useDebouncedValue(search, 200);

  const rows = useMemo(() => buildFleetRows(data), [data]);
  const kpis = useMemo(() => fleetKpis(data.snapshots), [data.snapshots]);
  const histogram = useMemo(
    () => healthHistogram(data.snapshots, (s) => s.soh, 80, 100, 4),
    [data.snapshots],
  );
  const attention = useMemo(() => needsAttention(rows, 5), [rows]);
  const visibleRows = useMemo(
    () => sortFleetRows(filterBySearch(rows, debouncedSearch), sortKey, sortDir),
    [rows, debouncedSearch, sortKey, sortDir],
  );

  return (
    <>
      <section className="section">
        <h2>Needs attention</h2>
        <p className="section-note">
          Top 5 batteries by risk score — the operator’s first question is which to look at first.
        </p>
        <div className="card">
          <NeedsAttention rows={attention} />
        </div>
      </section>

      <section className="section">
        <h2>Data integrity</h2>
        <DataIntegrityPanel checks={data.physics} />
      </section>

      <section className="section">
        <h2>Fleet KPIs</h2>
        <div className="grid grid-kpi">
          <MetricCard label="Batteries" value={kpis.batteryCount} />
          <MetricCard label="Avg SoH" value={fmt1(kpis.avgSoh)} unit="%" />
          <MetricCard label="Avg Temp" value={fmt1(kpis.avgTemp)} unit="°C" tone={kpis.avgTemp > 40 ? "danger" : "default"} />
          <MetricCard label="Charging" value={kpis.statusCounts.charging} />
          <MetricCard label="Discharging" value={kpis.statusCounts.discharging} />
          <MetricCard label="Idle" value={kpis.statusCounts.idle} hint="≈0% in this data" />
          <MetricCard label="Flagged" value={kpis.flaggedCount} tone={kpis.flaggedCount > 0 ? "warn" : "default"} hint="SoH < 85 or temp > 40" />
        </div>
      </section>

      <section className="section">
        <div className="grid grid-charts">
          <SohHistogram bins={histogram} />
          <StatusBreakdownChart counts={kpis.statusCounts} />
        </div>
      </section>

      <section className="section">
        <h2>Fleet</h2>
        <div className="toolbar">
          <input
            className="search-input"
            type="search"
            placeholder="Search by battery ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search batteries by ID"
          />
          <span className="muted">
            {visibleRows.length} of {rows.length} batteries
          </span>
        </div>
        <FleetTable rows={visibleRows} anchor={data.maxTimestamp} />
      </section>
    </>
  );
}

export function FleetOverviewPage() {
  return (
    <DataGate>{(data) => <FleetContent data={data} />}</DataGate>
  );
}
