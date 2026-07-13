import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DataGate } from "../DataGate";
import type { DataBundle } from "../../state/dataContext";
import { useFilters } from "../../state/filters";
import { STATUSES, type IndexedEvent } from "../../domain/types";
import { countCycles, thermalStress, fitDegradation } from "../../domain/analytics";
import { linearRegression } from "../../domain/stats";
import { MetricCard } from "../../components/MetricCard/MetricCard";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import { HealthIndicator } from "../../components/HealthIndicator/HealthIndicator";
import { TrendChart } from "../../components/TrendChart/TrendChart";
import { TimeRangePicker } from "../../components/TimeRangePicker/TimeRangePicker";
import { EmptyState } from "../../components/EmptyState/EmptyState";
import { VirtualizedTable, type Column } from "../../components/VirtualizedTable/VirtualizedTable";
import { buildSeries, tableEvents } from "./selectors";
import { fmt1, fmt2, fmtDateTime } from "../../lib/format";

function DegradationCard({ events }: { events: readonly IndexedEvent[] }) {
  const fit = useMemo(() => fitDegradation(events), [events]);
  if (!fit.significant) {
    return (
      <div className="card metric-card">
        <span className="label">Degradation</span>
        <span className="value" style={{ fontSize: 17 }}>
          No measurable trend
        </span>
        <span className="hint">
          R² = {fit.rSquared.toFixed(2)} — below the significance floor, so no trend line is drawn.
          SoH reads as noise here (see Data Integrity).
        </span>
      </div>
    );
  }
  const tone = fit.slopePerMonth < -1 ? "danger" : "default";
  return (
    <div className={`card metric-card tone-${tone}`}>
      <span className="label">Degradation</span>
      <span className="value">
        {fmt2(fit.slopePerMonth)}
        <span className="unit">%/mo</span>
      </span>
      <span className="hint">R² = {fit.rSquared.toFixed(2)} (significant)</span>
    </div>
  );
}

function EventTable({ events }: { events: IndexedEvent[] }) {
  const { eventStatusFilter, toggleEventStatus } = useFilters();
  const rows = useMemo(() => tableEvents(events, eventStatusFilter), [events, eventStatusFilter]);

  const columns: Column<IndexedEvent>[] = [
    { key: "timestamp", header: "Timestamp", render: (e) => fmtDateTime(e.t) },
    { key: "status", header: "Status", render: (e) => <StatusBadge status={e.status} /> },
    { key: "voltage", header: "Voltage", align: "right", render: (e) => `${e.metrics.voltage.toFixed(2)} V` },
    { key: "current", header: "Current", align: "right", render: (e) => `${fmt2(e.metrics.current)} A` },
    { key: "temperature", header: "Temp", align: "right", render: (e) => `${fmt1(e.metrics.temperature)} °C` },
    { key: "soc", header: "SoC", align: "right", render: (e) => `${fmt1(e.metrics.state_of_charge)} %` },
    { key: "soh", header: "SoH", align: "right", render: (e) => `${fmt1(e.metrics.state_of_health)} %` },
  ];

  return (
    <>
      <div className="toolbar">
        <span className="muted">Filter:</span>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={`badge status-${status}`}
            aria-pressed={eventStatusFilter.includes(status)}
            style={{
              cursor: "pointer",
              border: eventStatusFilter.includes(status) ? "1px solid currentColor" : "1px solid transparent",
              opacity: eventStatusFilter.length === 0 || eventStatusFilter.includes(status) ? 1 : 0.45,
            }}
            onClick={() => toggleEventStatus(status)}
          >
            {status}
          </button>
        ))}
        <span className="muted">{rows.length} events</span>
      </div>
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(e) => e.id}
        ariaLabel="Battery events"
        emptyTitle="No events match this status filter"
        emptyMessage="Clear the status filter to see all readings."
        height={420}
      />
    </>
  );
}

function DetailContent({ data, batteryId }: { data: DataBundle; batteryId: string }) {
  const navigate = useNavigate();
  const { detailRange, setDetailRange } = useFilters();
  const events = data.index.get(batteryId);

  const analytics = useMemo(() => {
    if (!events) return null;
    return {
      cycles: countCycles(events),
      thermal: thermalStress(events),
    };
  }, [events]);

  const series = useMemo(
    () => (events ? buildSeries(events, detailRange, data.maxTimestamp) : null),
    [events, detailRange, data.maxTimestamp],
  );

  // Draw a SoH regression line ONLY when the fit is significant. On this dataset
  // SoH is time-independent noise, so this is always null and no line is drawn —
  // rendering noise as a confident slope would lie about remaining life.
  const sohTrend = useMemo(() => {
    if (!events) return null;
    const fit = fitDegradation(events);
    if (!fit.significant) return null;
    const lr = linearRegression(
      events.map((e) => e.t),
      events.map((e) => e.metrics.state_of_health),
    );
    return { slope: lr.slope, intercept: lr.intercept };
  }, [events]);

  if (!events || events.length === 0 || !analytics || !series) {
    return (
      <EmptyState
        title={`Battery “${batteryId}” not found`}
        message="No telemetry exists for this ID in the current dataset."
        icon="🔌"
        action={
          <button type="button" className="btn" onClick={() => navigate("/")}>
            Back to fleet
          </button>
        }
      />
    );
  }

  const latest = events[events.length - 1];
  if (latest === undefined) return null;
  const m = latest.metrics;

  return (
    <>
      <Link to="/" className="back-link">
        ← Fleet overview
      </Link>
      <div className="app-header">
        <div>
          <h1>{batteryId}</h1>
          <span className="subtitle">
            Latest reading {fmtDateTime(latest.t)} · {events.length} events
          </span>
        </div>
        <StatusBadge status={latest.status} />
      </div>

      <section className="section">
        <div className="grid grid-kpi">
          <div className="card">
            <span className="label" style={{ fontSize: 12, color: "var(--text-muted)" }}>
              STATE OF HEALTH
            </span>
            <HealthIndicator value={m.state_of_health} />
          </div>
          <MetricCard label="State of Charge" value={fmt1(m.state_of_charge)} unit="%" />
          <MetricCard label="Temperature" value={fmt1(m.temperature)} unit="°C" tone={m.temperature > 40 ? "danger" : "default"} />
          <MetricCard label="Voltage" value={fmt2(m.voltage)} unit="V" />
          <MetricCard label="Current" value={fmt2(m.current)} unit="A" />
          <MetricCard
            label="Equivalent full cycles"
            value={fmt1(analytics.cycles.efc)}
            tone={analytics.cycles.isUpperBound ? "warn" : "default"}
            hint={analytics.cycles.isUpperBound ? "upper bound — SoC noisy under charge" : "Σ|ΔSoC| / 200"}
          />
          <MetricCard
            label="Thermal load"
            value={`×${fmt2(analytics.thermal.accelerationFactor)}`}
            tone={analytics.thermal.shareAboveCeiling > 0 ? "warn" : "default"}
            hint={`${(100 * analytics.thermal.shareAboveCeiling).toFixed(0)}% over 40°C · peak ${fmt1(analytics.thermal.peak)}°C · rule of thumb`}
          />
          <DegradationCard events={events} />
        </div>
      </section>

      <section className="section">
        <div className="toolbar" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Trends</h2>
          <TimeRangePicker value={detailRange} onChange={setDetailRange} />
        </div>
        {series.windowCount === 0 ? (
          <div className="card">
            <EmptyState
              title="No readings in this window"
              message="This dataset is historical and the recent window is sparse — widen the range."
              icon="📭"
            />
          </div>
        ) : (
          <div className="grid grid-charts">
            <TrendChart title="Temperature" data={series.temperature} unit="°C" color="var(--danger)" yDomain={[20, 45]} />
            <TrendChart title="Voltage" data={series.voltage} unit="V" color="var(--accent)" yDomain={[3.2, 4.2]} />
            <TrendChart title="State of Charge" data={series.soc} unit="%" color="var(--ok)" yDomain={[0, 100]} />
            <TrendChart title="State of Health" data={series.soh} unit="%" color="var(--warn)" yDomain={[80, 100]} trendLine={sohTrend} />
          </div>
        )}
      </section>

      <section className="section">
        <h2>Event log</h2>
        <EventTable events={events} />
      </section>
    </>
  );
}

export function BatteryDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <DataGate>{(data) => <DetailContent data={data} batteryId={id ?? ""} />}</DataGate>;
}
