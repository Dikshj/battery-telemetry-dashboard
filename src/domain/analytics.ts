import type { IndexedEvent } from "./types";
import { clamp, linearRegression, mean } from "./stats";

const MS_PER_MONTH = 30 * 24 * 60 * 60 * 1000;
const THERMAL_CEILING = 40; // °C — above this counts as thermal stress
const R2_SIGNIFICANCE_FLOOR = 0.3; // below this, a degradation fit explains nothing
const MONOTONICITY_TOLERANCE = 0.05; // >5% of charging steps falling => ΔSoC is noisy

export interface CycleCount {
  /** Equivalent Full Cycles: Σ|ΔSoC| / 200. One EFC = a full 0→100→0 round trip. */
  efc: number;
  /** True when SoC is not monotonic under charge, so EFC over-counts noise as usage. */
  isUpperBound: boolean;
}

/**
 * Equivalent Full Cycles. If SoC does not rise monotonically under charge, the
 * per-step |ΔSoC| picks up noise as if it were real charge transfer, inflating
 * the count — so we flag it as an upper bound and the UI must say so.
 */
export function countCycles(events: readonly IndexedEvent[]): CycleCount {
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  let sumAbsDelta = 0;
  let chargeSteps = 0;
  let chargeFalling = 0;
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const prev = sorted[i - 1];
    if (curr === undefined || prev === undefined) continue;
    const delta = curr.metrics.state_of_charge - prev.metrics.state_of_charge;
    sumAbsDelta += Math.abs(delta);
    if (curr.status === "charging") {
      chargeSteps++;
      if (delta < 0) chargeFalling++;
    }
  }
  const isUpperBound = chargeSteps > 0 && chargeFalling / chargeSteps > MONOTONICITY_TOLERANCE;
  return { efc: sumAbsDelta / 200, isUpperBound };
}

export interface ThermalStress {
  shareAboveCeiling: number; // fraction of readings above 40°C, 0–1
  peak: number; // °C
  meanTemp: number; // °C
  /**
   * Arrhenius-style acceleration factor, mean(2^((T-25)/10)): degradation roughly
   * doubles per +10°C. A RULE OF THUMB, not a validated ageing model — a real one
   * is cell-chemistry specific.
   */
  accelerationFactor: number;
}

export function thermalStress(events: readonly IndexedEvent[]): ThermalStress {
  if (events.length === 0) {
    return { shareAboveCeiling: 0, peak: 0, meanTemp: 0, accelerationFactor: 1 };
  }
  const temps = events.map((e) => e.metrics.temperature);
  const above = temps.filter((t) => t > THERMAL_CEILING).length;
  return {
    shareAboveCeiling: above / temps.length,
    peak: Math.max(...temps),
    meanTemp: mean(temps),
    accelerationFactor: mean(temps.map((t) => 2 ** ((t - 25) / 10))),
  };
}

export interface DegradationFit {
  slopePerMonth: number; // %SoH per month (negative = degrading)
  rSquared: number;
  significant: boolean; // true only when the fit explains enough variance to trust
  sampleSize: number; // number of readings the fit was computed over
}

/**
 * OLS fit of SoH against time. Returns the slope AND the R² AND a significance
 * flag. If the fit explains nothing (R² below the floor), `significant` is false
 * and the UI must say "no measurable trend" and NOT draw a trend line — rendering
 * noise as a confident slope lies to a fleet operator about remaining life.
 */
export function fitDegradation(events: readonly IndexedEvent[]): DegradationFit {
  const fit = linearRegression(
    events.map((e) => e.ts),
    events.map((e) => e.metrics.state_of_health),
  );
  return {
    slopePerMonth: fit.slope * MS_PER_MONTH,
    rSquared: fit.rSquared,
    significant: events.length >= 3 && fit.rSquared >= R2_SIGNIFICANCE_FLOOR,
    sampleSize: events.length,
  };
}

export interface RiskAssessment {
  batteryId: string;
  score: number; // 0–100
  reasons: string[]; // transparent: an operator can see why it is on the list
}

/**
 * Transparent weighted-sum risk score — NOT a learned model. Every contributing
 * factor and its weight is visible so an operator can see exactly why a battery
 * is flagged. Weights sum to 1; each sub-score is clamped to [0, 1].
 */
export function assessRisk(
  batteryId: string,
  events: readonly IndexedEvent[],
): RiskAssessment {
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  const latest = sorted[sorted.length - 1];
  if (latest === undefined) return { batteryId, score: 0, reasons: [] };

  const thermal = thermalStress(sorted);
  const degradation = fitDegradation(sorted);

  const soh = latest.metrics.state_of_health;
  const temp = latest.metrics.temperature;

  const sohScore = clamp((90 - soh) / 10, 0, 1); // 80% → 1.0, ≥90% → 0
  const tempNowScore = clamp((temp - 38) / 7, 0, 1); // 45°C → 1.0, ≤38°C → 0
  const thermalScore = clamp(thermal.shareAboveCeiling / 0.3, 0, 1); // ≥30% over ceiling → 1
  const accelScore = clamp((thermal.accelerationFactor - 1) / 2, 0, 1); // accel 3 → 1
  const degradationScore =
    degradation.significant && degradation.slopePerMonth < 0
      ? clamp(-degradation.slopePerMonth / 2, 0, 1) // -2%/mo → 1
      : 0;

  const score = Math.round(
    100 *
      (0.35 * sohScore +
        0.2 * tempNowScore +
        0.2 * thermalScore +
        0.1 * accelScore +
        0.15 * degradationScore),
  );

  const reasons: string[] = [];
  if (sohScore > 0)
    reasons.push(`latest SoH ${soh.toFixed(1)}% (weight 0.35, contribution ${(35 * sohScore).toFixed(0)})`);
  if (tempNowScore > 0)
    reasons.push(`latest temperature ${temp.toFixed(1)}°C (weight 0.20, contribution ${(20 * tempNowScore).toFixed(0)})`);
  if (thermalScore > 0)
    reasons.push(
      `${(100 * thermal.shareAboveCeiling).toFixed(0)}% of readings over ${THERMAL_CEILING}°C (weight 0.20, contribution ${(20 * thermalScore).toFixed(0)})`,
    );
  if (accelScore > 0)
    reasons.push(
      `thermal acceleration ×${thermal.accelerationFactor.toFixed(2)} (weight 0.10, contribution ${(10 * accelScore).toFixed(0)})`,
    );
  if (degradationScore > 0)
    reasons.push(
      `degradation ${degradation.slopePerMonth.toFixed(2)}%/mo, R²=${degradation.rSquared.toFixed(2)} (weight 0.15, contribution ${(15 * degradationScore).toFixed(0)})`,
    );
  else if (!degradation.significant)
    reasons.push("no significant degradation trend (excluded from score)");

  return { batteryId, score, reasons };
}
