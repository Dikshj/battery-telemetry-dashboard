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
      <div className="metric-value num">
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
    </div>
  );
}
