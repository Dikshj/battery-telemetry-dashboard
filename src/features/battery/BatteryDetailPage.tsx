import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useData } from "../../state/dataContext";
import { useFilters } from "../../state/filters";
import { applyFilters, byStatus, byTimeRange, every, resolveRange } from "../../domain/filter";
import { snapshotFor, toSeries } from "../../domain/aggregate";
import { countCycles, thermalStress, fitDegradation } from "../../domain/analytics";
import { CHART_POINT_BUDGET, lttb } from "../../domain/downsample";
import { STATUSES, TEMP_RISK_THRESHOLD } from "../../domain/types";
import type { BatteryStatus, IndexedEvent } from "../../domain/types";
import { MetricCard } from "../../components/MetricCard/MetricCard";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import { TrendChart } from "../../components/TrendChart/TrendChart";
import { TimeRangePicker } from "../../components/TimeRangePicker/TimeRangePicker";
import { EmptyState } from "../../components/EmptyState/EmptyState";
import { ErrorState } from "../../components/ErrorState/ErrorState";
import { VirtualizedTable } from "../../components/VirtualizedTable/VirtualizedTable";
import { eventColumns } from "./eventTable";

const byTs = (point: { ts: number }) => point.ts;
const byValue = (point: { value: number }) => point.value;

/** Stable identity — see the note in FleetOverviewPage. */
const NO_EVENTS: readonly IndexedEvent[] = [];

export function BatteryDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { state, retry } = useData();
  const range = useFilters((s) => s.range);
  const setRange = useFilters((s) => s.setRange);
  const statuses = useFilters((s) => s.eventStatuses);
  const setStatuses = useFilters((s) => s.setEventStatuses);

  const events = state.data?.index.get(id) ?? NO_EVENTS;
  const datasetRange = state.data?.range ?? null;

  const resolved = useMemo(() => resolveRange(range, datasetRange), [range, datasetRange]);

  // One filter pass, memoized on the exact tuple that can change it.
  const inRange = useMemo(
    () => applyFilters(events, byTimeRange(resolved)),
    [events, resolved],
  );

  const snapshot = useMemo(() => snapshotFor(id, events), [id, events]);

  // Battery-domain metrics over the full history (lifetime, not the visible window).
  const analytics = useMemo(
    () => ({
      cycles: countCycles(events),
      thermal: thermalStress(events),
      degradation: fitDegradation(events),
    }),
    [events],
  );

  // Downsample happens HERE, before Recharts ever sees a point.
  const series = useMemo(() => {
    const build = (metric: Parameters<typeof toSeries>[1]) =>
      lttb(toSeries(inRange, metric), CHART_POINT_BUDGET, byTs, byValue);
    return {
      voltage: build("voltage"),
      temperature: build("temperature"),
      soc: build("state_of_charge"),
      soh: build("state_of_health"),
    };
  }, [inRange]);

  const tableRows = useMemo(
    () =>
      applyFilters(inRange, every(byStatus(statuses)))
        .slice()
        .sort((a, b) => (b.ts === a.ts ? b.id.localeCompare(a.id) : b.ts - a.ts)),
    [inRange, statuses],
  );

  if (state.status === "error") {
    return <ErrorState description={state.error.message} onRetry={retry} />;
  }

  if (state.status === "ready" && snapshot === null) {
    return (
      <EmptyState
        title={`No battery with the ID “${id}”`}
        description="This dataset has no readings under that ID. Check the ID, or pick a battery from the fleet."
        action={
          <Link className="btn" to="/" style={{ textDecoration: "none", display: "inline-block" }}>
            Back to fleet
          </Link>
        }
      />
    );
  }

  const loading = state.status === "loading";

  return (
    <>
      <div className="detail-head">
        <Link className="backlink" to="/">
          ← Fleet
        </Link>
        <h1>{id}</h1>
        {snapshot !== null && <StatusBadge status={snapshot.status} />}
        <div className="spacer" />
        <TimeRangePicker
          value={range}
          onChange={setRange}
          {...(datasetRange !== null ? { anchor: datasetRange.to } : {})}
        />
      </div>

      <div className="grid-kpi">
        <MetricCard
          label="State of health"
          value={snapshot?.metrics.state_of_health ?? 0}
          unit="%"
          delta={snapshot?.sohDelta ?? 0}
          precision={2}
          loading={loading}
        />
        <MetricCard
          label="State of charge"
          value={snapshot?.metrics.state_of_charge ?? 0}
          unit="%"
          loading={loading}
        />
        <MetricCard
          label="Temperature"
          value={snapshot?.metrics.temperature ?? 0}
          unit="°C"
          loading={loading}
        />
        <MetricCard
          label="Voltage"
          value={snapshot?.metrics.voltage ?? 0}
          unit="V"
          precision={2}
          loading={loading}
        />
        <MetricCard
          label="Current"
          value={snapshot?.metrics.current ?? 0}
          unit="A"
          precision={2}
          loading={loading}
        />
        <MetricCard
          label="Readings in range"
          value={inRange.length}
          precision={0}
          loading={loading}
        />
        <MetricCard
          label="Equivalent full cycles"
          value={analytics.cycles.efc}
          precision={1}
          loading={loading}
          note={
            analytics.cycles.isUpperBound
              ? "upper bound — SoC is noisy under charge"
              : "Σ|ΔSoC| / 200"
          }
          {...(analytics.cycles.isUpperBound ? { emphasis: "warn" as const } : {})}
        />
        <MetricCard
          label="Thermal load"
          value={analytics.thermal.accelerationFactor}
          unit="× baseline"
          precision={2}
          loading={loading}
          note={`${(analytics.thermal.shareAboveCeiling * 100).toFixed(0)}% over 40°C · peak ${analytics.thermal.peak.toFixed(1)}°C · rule of thumb`}
          {...(analytics.thermal.shareAboveCeiling > 0 ? { emphasis: "warn" as const } : {})}
        />
        <MetricCard
          label="Degradation"
          value={
            analytics.degradation.significant
              ? analytics.degradation.slopePerMonth
              : "No measurable trend"
          }
          loading={loading}
          note={
            analytics.degradation.significant
              ? `R² ${analytics.degradation.rSquared.toFixed(2)} (significant)`
              : `R² ${analytics.degradation.rSquared.toFixed(2)} — SoH is not time-correlated here; a trend line would be an artefact`
          }
          {...(analytics.degradation.significant ? { unit: "%/mo", precision: 2 } : {})}
        />
      </div>

      <div className="grid-charts" style={{ marginTop: 12 }}>
        <TrendChart
          title="Temperature"
          points={series.temperature}
          unit="°C"
          color="var(--amber)"
          threshold={TEMP_RISK_THRESHOLD}
          loading={loading}
        />
        <TrendChart
          title="Voltage"
          points={series.voltage}
          unit="V"
          precision={2}
          domain={[3.2, 4.2]}
          loading={loading}
        />
        <TrendChart
          title="State of charge"
          points={series.soc}
          unit="%"
          color="var(--green)"
          domain={[0, 100]}
          loading={loading}
        />
        <TrendChart
          title="State of health"
          points={series.soh}
          unit="%"
          color="var(--red)"
          precision={2}
          loading={loading}
        />
      </div>

      <section className="panel" style={{ marginTop: 12 }}>
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Events</h2>
          <div className="spacer" />
          <label className="sr-only" htmlFor="status-filter">
            Filter events by status
          </label>
          <select
            id="status-filter"
            className="select"
            value={statuses[0] ?? ""}
            onChange={(event) => {
              const next = event.target.value;
              setStatuses(next === "" ? [] : [next as BatteryStatus]);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <span className="hint" aria-live="polite">
            {loading ? "loading…" : `${tableRows.length} events`}
          </span>
        </div>

        {loading ? (
          <div className="skeleton" style={{ height: 420 }} />
        ) : (
          <VirtualizedTable<IndexedEvent>
            rows={tableRows}
            columns={eventColumns()}
            rowKey={(event) => event.id}
            height={440}
            caption={`All readings for ${id}, newest first.`}
            emptyTitle="No events match these filters"
            emptyDescription="Try a wider time range or clear the status filter."
          />
        )}
      </section>
    </>
  );
}
