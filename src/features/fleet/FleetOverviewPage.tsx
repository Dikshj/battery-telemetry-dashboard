import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "../../state/dataContext";
import { useFilters } from "../../state/filters";
import { useDebounced } from "../../state/useDebounced";
import { fleetKpis } from "../../domain/aggregate";
import { assessRisk } from "../../domain/analytics";
import { integritySummary } from "../../domain/physics";
import { isAtRisk, SOH_RISK_THRESHOLD, TEMP_RISK_THRESHOLD } from "../../domain/types";
import type { BatterySnapshot, IndexedEvent } from "../../domain/types";
import type { PhysicsCheck } from "../../domain/physics";
import { MetricCard } from "../../components/MetricCard/MetricCard";
import { ErrorState } from "../../components/ErrorState/ErrorState";
import { VirtualizedTable } from "../../components/VirtualizedTable/VirtualizedTable";
import { StatusBadge } from "../../components/StatusBadge/StatusBadge";
import { HealthIndicator } from "../../components/HealthIndicator/HealthIndicator";
import { HealthDistributionChart } from "./HealthDistributionChart";
import { StatusBreakdownChart } from "./StatusBreakdownChart";
import { NeedsAttention } from "./NeedsAttention";
import type { AttentionItem } from "./NeedsAttention";
import { DataIntegrityPanel } from "./DataIntegrityPanel";
import { fleetColumns, sortSnapshots } from "./fleetTable";
import type { FleetView } from "../../state/filters";

/** Stable identity. `?? []` would allocate a fresh array every render and silently
 *  invalidate every useMemo below it — which is the exact bug memoization exists to avoid. */
const NO_SNAPSHOTS: readonly BatterySnapshot[] = [];
const NO_EVENTS: readonly IndexedEvent[] = [];
const NO_CHECKS: readonly PhysicsCheck[] = [];
const NO_ATTENTION: readonly AttentionItem[] = [];

function flagReasonFor(s: BatterySnapshot): string | undefined {
  const low = s.metrics.state_of_health < SOH_RISK_THRESHOLD;
  const hot = s.metrics.temperature > TEMP_RISK_THRESHOLD;
  if (low && hot) return "degraded and over temperature";
  if (low) return `SoH ${s.metrics.state_of_health.toFixed(1)}% below service floor`;
  if (hot) return `temperature ${s.metrics.temperature.toFixed(1)}°C over ${TEMP_RISK_THRESHOLD}°C`;
  return undefined;
}

const VIEW_LABEL: Record<Exclude<FleetView, "all">, string> = {
  flagged: "Flagged only",
  charging: "Charging",
  discharging: "Discharging",
  idle: "Idle",
};

export function FleetOverviewPage() {
  const { state, retry } = useData();
  const navigate = useNavigate();
  const search = useFilters((s) => s.search);
  const setSearch = useFilters((s) => s.setSearch);
  const sortBy = useFilters((s) => s.fleetSort);
  const sortDirection = useFilters((s) => s.fleetSortDirection);
  const toggleSort = useFilters((s) => s.toggleFleetSort);
  const fleetView = useFilters((s) => s.fleetView);
  const setFleetView = useFilters((s) => s.setFleetView);

  const debouncedSearch = useDebounced(search, 200);
  const searchRef = useRef<HTMLInputElement>(null);
  const integrityRef = useRef<HTMLElement>(null);

  const snapshots = state.data?.snapshots ?? NO_SNAPSHOTS;
  const totalEvents = state.data?.events.length ?? 0;
  const index = state.data?.index;
  const physics = state.data?.physics ?? NO_CHECKS;

  const kpis = useMemo(() => fleetKpis(snapshots, totalEvents), [snapshots, totalEvents]);
  const integrity = useMemo(() => integritySummary(physics), [physics]);

  // Press "/" anywhere (outside a field) to jump to the battery search — the
  // muscle-memory shortcut every data tool has.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey) return;
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
      if (typing) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const scrollToIntegrity = () => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    integrityRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  // Transparent risk ranking: top 5 batteries by weighted-sum score, each with
  // its reasons spelled out. Computed over the per-battery index once per dataset.
  const attention = useMemo<readonly AttentionItem[]>(() => {
    if (index === undefined) return NO_ATTENTION;
    return snapshots
      .map((s) => {
        const risk = assessRisk(s.batteryId, index.get(s.batteryId) ?? NO_EVENTS);
        const flagReason = flagReasonFor(s);
        return {
          batteryId: s.batteryId,
          score: risk.score,
          reasons: risk.reasons,
          ...(flagReason !== undefined ? { flagReason } : {}),
        };
      })
      .sort((a, b) => (b.score === a.score ? a.batteryId.localeCompare(b.batteryId) : b.score - a.score))
      .slice(0, 5);
  }, [snapshots, index]);

  const rows = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    let matched = query === "" ? snapshots : snapshots.filter((s) => s.batteryId.toLowerCase().includes(query));
    if (fleetView === "flagged") matched = matched.filter(isAtRisk);
    else if (fleetView !== "all") matched = matched.filter((s) => s.status === fleetView);
    return sortSnapshots(matched, sortBy, sortDirection);
  }, [snapshots, debouncedSearch, sortBy, sortDirection, fleetView]);

  if (state.status === "error") {
    return (
      <ErrorState
        description={`${state.error.message} Check that telemetry.json is served from the site root.`}
        onRetry={retry}
      />
    );
  }

  const loading = state.status === "loading";
  const fmt = (n: number, d = 1) => n.toFixed(d);

  return (
    <>
      {/* Pulse bar — the whole fleet in one glance, integrity front and centre. */}
      <div className="pulse">
        <div className="pulse-main">
          {loading ? (
            <span className="hint">Loading fleet…</span>
          ) : (
            <>
              <span className="pulse-stat">{kpis.batteryCount} batteries</span>
              <span className="pulse-sep">·</span>
              <span className={`pulse-stat ${kpis.atRiskCount > 0 ? "warnfg" : ""}`}>
                {kpis.atRiskCount} flagged
              </span>
              <span className="pulse-sep">·</span>
              <span className="pulse-stat">avg SoH {fmt(kpis.avgStateOfHealth)}%</span>
              <span className="pulse-sep">·</span>
              <span className="pulse-stat">avg temp {fmt(kpis.avgTemperature)}°C</span>
            </>
          )}
        </div>
        {!loading && (
          <button
            type="button"
            className={`integrity-chip ${integrity.trustworthy ? "ok" : "bad"}`}
            onClick={scrollToIntegrity}
          >
            <span aria-hidden="true">◆</span> Data integrity {integrity.coherent}/{integrity.total}
          </button>
        )}
      </div>

      {!loading && !integrity.trustworthy && (
        <div className="banner-warn" role="status">
          <span aria-hidden="true">⚠</span>
          <span>
            Telemetry fails the physics gate ({integrity.coherent}/{integrity.total} coherent). Degradation
            trends are withheld fleet-wide until the feed is coherent.
          </span>
          <button type="button" className="linklike" onClick={scrollToIntegrity}>
            See why
          </button>
        </div>
      )}

      <section className="panel">
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Needs attention</h2>
        </div>
        <p className="hint" style={{ marginTop: 0 }}>
          Top 5 batteries by risk score — the operator’s first question is which to look at first.
        </p>
        <NeedsAttention items={attention} loading={loading} />
      </section>

      <section className="panel" style={{ marginTop: 12, marginBottom: 12 }} ref={integrityRef}>
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Data integrity</h2>
        </div>
        <DataIntegrityPanel checks={physics} loading={loading} />
      </section>

      <div className="grid-kpi">
        <MetricCard label="Batteries" value={kpis.batteryCount} precision={0} loading={loading} />
        <MetricCard label="Avg state of health" value={kpis.avgStateOfHealth} unit="%" loading={loading} />
        <MetricCard label="Avg temperature" value={kpis.avgTemperature} unit="°C" loading={loading} />
        <button type="button" className="metric-btn" aria-pressed={fleetView === "charging"} onClick={() => setFleetView("charging")}>
          <MetricCard label="Charging" value={kpis.statusCounts.charging} precision={0} loading={loading} />
        </button>
        <button type="button" className="metric-btn" aria-pressed={fleetView === "discharging"} onClick={() => setFleetView("discharging")}>
          <MetricCard label="Discharging" value={kpis.statusCounts.discharging} precision={0} loading={loading} />
        </button>
        <button type="button" className="metric-btn" aria-pressed={fleetView === "idle"} onClick={() => setFleetView("idle")}>
          <MetricCard label="Idle" value={kpis.statusCounts.idle} precision={0} loading={loading} />
        </button>
        <button type="button" className="metric-btn" aria-pressed={fleetView === "flagged"} onClick={() => setFleetView("flagged")}>
          <MetricCard label="Flagged" value={kpis.atRiskCount} precision={0} loading={loading} />
        </button>
      </div>

      <div className="grid-2">
        <HealthDistributionChart snapshots={snapshots} loading={loading} />
        <StatusBreakdownChart snapshots={snapshots} loading={loading} />
      </div>

      <section className="panel" style={{ marginTop: 12 }}>
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Fleet</h2>
          {fleetView !== "all" && (
            <button type="button" className="chip-active" onClick={() => setFleetView("all")}>
              {VIEW_LABEL[fleetView]}
              <span aria-hidden="true"> ✕</span>
              <span className="sr-only">clear filter</span>
            </button>
          )}
          <div className="spacer" />
          <label className="sr-only" htmlFor="battery-search">
            Search by battery ID
          </label>
          <input
            id="battery-search"
            ref={searchRef}
            className="search"
            type="search"
            placeholder="Search battery ID  ( / )"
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
            emptyTitle={fleetView === "all" ? "No battery matches that ID" : "No battery in this view"}
            emptyDescription={
              fleetView === "all"
                ? "Clear the search to see the whole fleet."
                : "Clear the filter or search to see the whole fleet."
            }
          />
        )}
      </section>
    </>
  );
}
