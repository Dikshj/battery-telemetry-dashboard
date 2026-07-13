import { describe, it, expect } from "vitest";
import { countCycles, thermalStress, fitDegradation, assessRisk } from "./analytics";
import { makeEvent, incoherentCell } from "./__fixtures__/cells";

const MS_PER_MONTH = 30 * 24 * 60 * 60 * 1000;
const HOUR = 3600_000;

describe("countCycles", () => {
  it("computes EFC on a known SoC path (0→100→0 = 1 full cycle)", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = [
      makeEvent("B", base, { state_of_charge: 0 }, "charging"),
      makeEvent("B", base + HOUR, { state_of_charge: 100 }, "charging"),
      makeEvent("B", base + 2 * HOUR, { state_of_charge: 0 }, "discharging"),
    ];
    const { efc, isUpperBound } = countCycles(events);
    expect(efc).toBeCloseTo(1, 10); // (100 + 100) / 200
    expect(isUpperBound).toBe(false);
  });

  it("flags isUpperBound when SoC regresses during charging", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = [
      makeEvent("B", base, { state_of_charge: 50 }, "charging"),
      makeEvent("B", base + HOUR, { state_of_charge: 20 }, "charging"), // fell while charging
      makeEvent("B", base + 2 * HOUR, { state_of_charge: 80 }, "charging"),
    ];
    expect(countCycles(events).isUpperBound).toBe(true);
  });
});

describe("thermalStress", () => {
  it("acceleration factor is exactly 1.0 at 25°C", () => {
    const e = [makeEvent("B", 0, { temperature: 25 })];
    expect(thermalStress(e).accelerationFactor).toBeCloseTo(1.0, 10);
  });
  it("acceleration factor is exactly 2.0 at 35°C", () => {
    const e = [makeEvent("B", 0, { temperature: 35 })];
    expect(thermalStress(e).accelerationFactor).toBeCloseTo(2.0, 10);
  });
  it("reports share above ceiling, peak and mean", () => {
    const e = [
      makeEvent("B", 0, { temperature: 30 }),
      makeEvent("B", 1, { temperature: 42 }),
      makeEvent("B", 2, { temperature: 44 }),
    ];
    const t = thermalStress(e);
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
  it("recovers a planted slope with R² ≈ 1 and significant true", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = Array.from({ length: 12 }, (_, i) =>
      makeEvent("B", base + i * MS_PER_MONTH, { state_of_health: 100 - 1.5 * i }),
    );
    const fit = fitDegradation(events);
    expect(fit.slopePerMonth).toBeCloseTo(-1.5, 6);
    expect(fit.rSquared).toBeCloseTo(1, 6);
    expect(fit.significant).toBe(true);
  });

  it("returns significant false on pure noise", () => {
    const fit = fitDegradation(incoherentCell());
    expect(fit.rSquared).toBeLessThan(0.3);
    expect(fit.significant).toBe(false);
  });
});

describe("assessRisk", () => {
  it("scores a hot, degraded battery high with populated reasons", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = Array.from({ length: 10 }, (_, i) =>
      makeEvent("B", base + i * HOUR, { state_of_health: 81, temperature: 44 }),
    );
    const risk = assessRisk("B", events);
    expect(risk.batteryId).toBe("B");
    expect(risk.score).toBeGreaterThan(40);
    expect(risk.reasons.length).toBeGreaterThan(0);
    expect(risk.reasons.some((r) => r.includes("SoH"))).toBe(true);
  });

  it("scores a cool, healthy battery low", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = Array.from({ length: 10 }, (_, i) =>
      makeEvent("B", base + i * HOUR, { state_of_health: 99, temperature: 25 }),
    );
    expect(assessRisk("B", events).score).toBeLessThan(15);
  });

  it("returns a zero score with no reasons for an empty history", () => {
    const risk = assessRisk("B", []);
    expect(risk.score).toBe(0);
    expect(risk.reasons).toEqual([]);
  });
});

describe("fitDegradation.sampleSize", () => {
  it("reports the number of readings the fit was computed over", () => {
    const base = Date.UTC(2024, 0, 1);
    const events = Array.from({ length: 7 }, (_, i) =>
      makeEvent("B", base + i * MS_PER_MONTH, { state_of_health: 95 - i }),
    );
    expect(fitDegradation(events).sampleSize).toBe(7);
    expect(fitDegradation([]).sampleSize).toBe(0);
  });
});
