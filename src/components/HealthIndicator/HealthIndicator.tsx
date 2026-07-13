export interface HealthIndicatorProps {
  /** State of health, 0–100. */
  value: number;
  /** Domain floor for the bar fill (SoH is documented 80–100). */
  min?: number;
  max?: number;
}

function band(value: number): { key: "good" | "fair" | "poor"; label: string } {
  if (value >= 90) return { key: "good", label: "Healthy" };
  if (value >= 85) return { key: "fair", label: "Fair" };
  return { key: "poor", label: "Degraded" };
}

/**
 * SoH as number + band label + bar. The band label is text (not colour alone)
 * and is announced to screen readers alongside the value.
 */
export function HealthIndicator({ value, min = 80, max = 100 }: HealthIndicatorProps) {
  const { key, label } = band(value);
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="health">
      <div className="head">
        <span className="num">
          {value.toFixed(1)}
          <span className="unit muted"> %</span>
        </span>
        <span className={`band band-${key}`}>{label}</span>
      </div>
      <div
        className="bar"
        role="meter"
        aria-valuenow={Number(value.toFixed(1))}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-label={`State of health ${value.toFixed(1)} percent, ${label}`}
      >
        <span className={`fill-${key}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
