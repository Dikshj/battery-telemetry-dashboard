import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "../../state/dataContext";
import { useFilters } from "../../state/filters";
import { useDebounced } from "../../state/useDebounced";
import { fleetKpis } from "../../domain/aggregate";
import { isAtRisk } from "../../domain/types";
import type { BatterySnapshot } from "../../domain/types";
import { MetricCard } from "../../components/MetricCard/MetricCard";
import { ErrorState } from "../../components/ErrorState/ErrorState";
import { VirtualizedTable } from "../../components/VirtualizedTable/VirtualizedTable";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import { HealthIndicator } from "../../components/HealthIndicator/HealthIndicator";
import { HealthDistributionChart } from "./HealthDistributionChart";
import { StatusBreakdownChart } from "./StatusBreakdownChart";
import { fleetColumns, sortSnapshots } from "./fleetTable";

/** Stable identity. `?? []` would allocate a fresh array every render and silently
 *  invalidate every useMemo below it — which is the exact bug memoization exists to avoid. */
const NO_SNAPSHOTS: readonly BatterySnapshot[] = [];

export function FleetOverviewPage() {
  const { state, retry } = useData();
  const navigate = useNavigate();
  const search = useFilters((s) => s.search);
  const setSearch = useFilters((s) => s.setSearch);
  const sortBy = useFilters((s) => s.fleetSort);
  const sortDirection = useFilters((s) => s.fleetSortDirection);
  const toggleSort = useFilters((s) => s.toggleFleetSort);

  const debouncedSearch = useDebounced(search, 200);

  const snapshots = state.data?.snapshots ?? NO_SNAPSHOTS;
  const totalEvents = state.data?.events.length ?? 0;

  const kpis = useMemo(() => fleetKpis(snapshots, totalEvents), [snapshots, totalEvents]);

  const rows = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const matched =
      query === ""
        ? snapshots
        : snapshots.filter((s) => s.batteryId.toLowerCase().includes(query));
    return sortSnapshots(matched, sortBy, sortDirection);
  }, [snapshots, debouncedSearch, sortBy, sortDirection]);

  if (state.status === "error") {
    return (
      <ErrorState
        description={`${state.error.message} Check that telemetry.json is served from the site root.`}
        onRetry={retry}
      />
    );
  }

  const loading = state.status === "loading";

  return (
    <>
      <div className="grid-kpi">
        <MetricCard label="Batteries" value={kpis.batteryCount} precision={0} loading={loading} />
        <MetricCard
          label="Avg state of health"
          value={kpis.avgStateOfHealth}
          unit="%"
          loading={loading}
        />
        <MetricCard label="Avg temperature" value={kpis.avgTemperature} unit="°C" loading={loading} />
        <MetricCard label="Charging" value={kpis.statusCounts.charging} precision={0} loading={loading} />
        <MetricCard
          label="Discharging"
          value={kpis.statusCounts.discharging}
          precision={0}
          loading={loading}
        />
        <MetricCard label="Idle" value={kpis.statusCounts.idle} precision={0} loading={loading} />
        <MetricCard label="Flagged" value={kpis.atRiskCount} precision={0} loading={loading} />
      </div>

      <div className="grid-2">
        <HealthDistributionChart snapshots={snapshots} loading={loading} />
        <StatusBreakdownChart snapshots={snapshots} loading={loading} />
      </div>

      <section className="panel" style={{ marginTop: 12 }}>
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Fleet</h2>
          <div className="spacer" />
          <label className="sr-only" htmlFor="battery-search">
            Search by battery ID
          </label>
          <input
            id="battery-search"
            className="search"
            type="search"
            placeholder="Search battery ID…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <span className="hint" aria-live="polite">
            {loading ? "loading…" : `${rows.length} of ${snapshots.length}`}
          </span>
        </div>

        {loading ? (
          <div className="skeleton" style={{ height: 420 }} />
        ) : (
          <VirtualizedTable<BatterySnapshot>
            rows={rows}
            columns={fleetColumns({
              badge: (s) => <StatusBadge status={s.status} />,
              health: (s) => <HealthIndicator value={s.metrics.state_of_health} />,
            })}
            rowKey={(s) => s.batteryId}
            rowClassName={(s) => (isAtRisk(s) ? "flagged" : undefined)}
            onRowClick={(s) => navigate(`/battery/${s.batteryId}`)}
            sortBy={sortBy}
            sortDirection={sortDirection}
            onSort={toggleSort}
            height={440}
            caption="Latest snapshot for every battery in the fleet. Flagged rows are degraded or running hot."
            emptyTitle="No battery matches that ID"
            emptyDescription="Clear the search to see the whole fleet."
          />
        )}
      </section>
    </>
  );
}
