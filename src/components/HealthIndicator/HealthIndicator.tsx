import { SOH_RISK_THRESHOLD } from "../../domain/types";

export interface HealthIndicatorProps {
  /** State of health, 0–100. */
  value: number;
  showBar?: boolean;
}

export type HealthBand = "good" | "fair" | "poor";

export function healthBand(value: number): HealthBand {
  if (value < SOH_RISK_THRESHOLD) return "poor";
  if (value < 90) return "fair";
  return "good";
}

const BAND_TEXT: Record<HealthBand, string> = {
  good: "healthy",
  fair: "fair",
  poor: "degraded",
};

export function HealthIndicator({ value, showBar = true }: HealthIndicatorProps) {
  const band = healthBand(value);
  // The band is carried by the bar, the colour AND a text label. Colour alone is
  // not a signal — and this is the column the entire page exists to communicate.
  return (
    <span className={`health ${band}`}>
      {showBar && (
        <span className="health-track">
          <span
            className="health-fill"
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        </span>
      )}
      <span className="health-value num">{value.toFixed(1)}%</span>
      <span className="sr-only">{BAND_TEXT[band]}</span>
    </span>
  );
}
