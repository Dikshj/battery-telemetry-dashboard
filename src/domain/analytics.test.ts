import { describe, it, expect } from "vitest";
import { countCycles, thermalStress, fitDegradation, assessRisk } from "./analytics";
import { makeEvent, incoherentCell } from "./__fixtures__/events";

const MONTH_HOURS = 30 * 24; // one month of `hour` units in the fixture

describe("countCycles", () => {
  it("computes EFC on a known SoC path (0→100→0 = 1 full cycle)", () => {
    const events = [
      makeEvent({ hour: 0, status: "charging", metrics: { state_of_charge: 0 } }),
      makeEvent({ hour: 1, status: "charging", metrics: { state_of_charge: 100 } }),
      makeEvent({ hour: 2, status: "discharging", metrics: { state_of_charge: 0 } }),
    ];
    const { efc, isUpperBound } = countCycles(events);
    expect(efc).toBeCloseTo(1, 10);
    expect(isUpperBound).toBe(false);
  });

  it("flags isUpperBound when SoC regresses during charging", () => {
    const events = [
      makeEvent({ hour: 0, status: "charging", metrics: { state_of_charge: 50 } }),
      makeEvent({ hour: 1, status: "charging", metrics: { state_of_charge: 20 } }),
      makeEvent({ hour: 2, status: "charging", metrics: { state_of_charge: 80 } }),
    ];
    expect(countCycles(events).isUpperBound).toBe(true);
  });
});

describe("thermalStress", () => {
  it("acceleration factor is exactly 1.0 at 25°C", () => {
    expect(thermalStress([makeEvent({ metrics: { temperature: 25 } })]).accelerationFactor).toBeCloseTo(1, 10);
  });
  it("acceleration factor is exactly 2.0 at 35°C", () => {
    expect(thermalStress([makeEvent({ metrics: { temperature: 35 } })]).accelerationFactor).toBeCloseTo(2, 10);
  });
  it("reports share above ceiling, peak and mean", () => {
    const t = thermalStress([
      makeEvent({ hour: 0, metrics: { temperature: 30 } }),
      makeEvent({ hour: 1, metrics: { temperature: 42 } }),
      makeEvent({ hour: 2, metrics: { temperature: 44 } }),
    ]);
    expect(t.shareAboveCeiling).toBeCloseTo(2 / 3, 10);
    expect(t.peak).toBe(44);
    expect(t.meanTemp).toBeCloseTo((30 + 42 + 44) / 3, 10);
  });
  it("returns neutral values on empty input (no NaN)", () => {
    const t = thermalStress([]);
    expect(t.accelerationFactor).toBe(1);
    expect(t.peak).toBe(0);
  });
});

describe("fitDegradation", () => {
  it("recovers a planted slope with R² ≈ 1, significant true, correct sampleSize", () => {
    const events = Array.from({ length: 12 }, (_, i) =>
      makeEvent({ hour: i * MONTH_HOURS, metrics: { state_of_health: 100 - 1.5 * i } }),
    );
    const fit = fitDegradation(events);
    expect(fit.slopePerMonth).toBeCloseTo(-1.5, 4);
    expect(fit.rSquared).toBeCloseTo(1, 6);
    expect(fit.significant).toBe(true);
    expect(fit.sampleSize).toBe(12);
  });

  it("returns significant false on pure noise", () => {
    const fit = fitDegradation(incoherentCell());
    expect(fit.rSquared).toBeLessThan(0.3);
    expect(fit.significant).toBe(false);
  });
});

describe("assessRisk", () => {
  it("scores a hot, degraded battery high with populated reasons", () => {
    const events = Array.from({ length: 10 }, (_, i) =>
      makeEvent({ hour: i, metrics: { state_of_health: 81, temperature: 44 } }),
    );
    const risk = assessRisk("BAT-001", events);
    expect(risk.batteryId).toBe("BAT-001");
    expect(risk.score).toBeGreaterThan(40);
    expect(risk.reasons.some((r) => r.includes("SoH"))).toBe(true);
  });

  it("scores a cool, healthy battery low", () => {
    const events = Array.from({ length: 10 }, (_, i) =>
      makeEvent({ hour: i, metrics: { state_of_health: 99, temperature: 25 } }),
    );
    expect(assessRisk("BAT-001", events).score).toBeLessThan(15);
  });

  it("returns a zero score with no reasons for an empty history", () => {
    const risk = assessRisk("BAT-001", []);
    expect(risk.score).toBe(0);
    expect(risk.reasons).toEqual([]);
  });
});
