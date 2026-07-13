export type MetricTone = "default" | "warn" | "danger";

export interface MetricCardProps {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  tone?: MetricTone;
  loading?: boolean;
}

export function MetricCard({ label, value, unit, hint, tone = "default", loading = false }: MetricCardProps) {
  if (loading) {
    return (
      <div className="card metric-card" aria-busy="true">
        <div className="skeleton" style={{ height: 12, width: "55%" }} />
        <div className="skeleton" style={{ height: 24, width: "40%", marginTop: 6 }} />
      </div>
    );
  }
  return (
    <div className={`card metric-card tone-${tone}`}>
      <span className="label">{label}</span>
      <span className="value">
        {value}
        {unit ? <span className="unit">{unit}</span> : null}
      </span>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}
