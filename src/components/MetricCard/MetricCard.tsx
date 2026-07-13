export interface MetricCardProps {
  label: string;
  value: number | string;
  unit?: string;
  /** Signed change vs. a prior period. Rendered with direction + accessible text. */
  delta?: number;
  deltaLabel?: string;
  /** Some metrics are better when they fall (temperature). */
  invertDelta?: boolean;
  precision?: number;
  loading?: boolean;
  /** Optional caveat line under the value (e.g. "upper bound", "rule of thumb"). */
  note?: string;
  /** Emphasise the value when a metric carries a caveat worth noticing. */
  emphasis?: "warn";
}

export function MetricCard({
  label,
  value,
  unit,
  delta,
  deltaLabel = "vs. first reading",
  invertDelta = false,
  precision = 1,
  loading = false,
  note,
  emphasis,
}: MetricCardProps) {
  if (loading) {
    return (
      <div className="metric" aria-busy="true">
        <div className="skeleton" style={{ width: "40%", height: 11 }} />
        <div className="skeleton" style={{ width: "65%", height: 26, marginTop: 10 }} />
        <span className="sr-only">Loading {label}</span>
      </div>
    );
  }

  const display = typeof value === "number" ? value.toFixed(precision) : value;
  const improving = delta === undefined ? null : invertDelta ? delta < 0 : delta > 0;
  const tone = delta === undefined || delta === 0 ? "flat" : improving === true ? "up" : "down";
  const arrow = delta === undefined || delta === 0 ? "—" : delta > 0 ? "▲" : "▼";

  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className={`metric-value num${emphasis === "warn" ? " warn" : ""}`}>
        {display}
        {unit !== undefined && <span className="metric-unit">{unit}</span>}
      </div>
      {delta !== undefined && (
        <div className={`metric-delta ${tone}`}>
          <span aria-hidden="true">{arrow} </span>
          <span className="num">{Math.abs(delta).toFixed(precision)}</span>
          {unit ?? ""} {deltaLabel}
        </div>
      )}
      {note !== undefined && <div className="metric-note">{note}</div>}
    </div>
  );
}
