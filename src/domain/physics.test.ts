import { describe, it, expect } from "vitest";
import { pearson, linearRegression } from "./stats";
import {
  runPhysicsChecks,
  integritySummary,
  pearson as pearsonFromPhysics,
} from "./physics";
import { coherentCell, incoherentCell } from "./__fixtures__/cells";

describe("pearson", () => {
  it("returns +1 for a perfect positive linear relationship", () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 10);
  });
  it("returns -1 for a perfect negative linear relationship", () => {
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1, 10);
  });
  it("matches a hand-computed value", () => {
    expect(pearson([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8, 10);
  });
  it("returns 0 (never NaN) when a series has zero variance", () => {
    expect(pearson([5, 5, 5], [1, 2, 3])).toBe(0);
    expect(pearson([1, 2, 3], [5, 5, 5])).toBe(0);
    expect(Number.isNaN(pearson([5, 5, 5], [1, 2, 3]))).toBe(false);
  });
  it("returns 0 for empty input", () => {
    expect(pearson([], [])).toBe(0);
  });
});

describe("linearRegression", () => {
  it("recovers a known slope and intercept with R² = 1", () => {
    const xs = [0, 1, 2, 3, 4];
    const ys = xs.map((x) => 3 * x + 7);
    const fit = linearRegression(xs, ys);
    expect(fit.slope).toBeCloseTo(3, 10);
    expect(fit.intercept).toBeCloseTo(7, 10);
    expect(fit.rSquared).toBeCloseTo(1, 10);
  });
  it("returns a flat line with R² 0 when x has zero variance", () => {
    const fit = linearRegression([2, 2, 2], [1, 2, 3]);
    expect(fit.slope).toBe(0);
    expect(fit.rSquared).toBe(0);
  });
});

describe("runPhysicsChecks", () => {
  it("passes every check on a synthetic coherent cell", () => {
    const checks = runPhysicsChecks(coherentCell());
    const byId = Object.fromEntries(checks.map((c) => [c.id, c.verdict]));
    expect(byId["voltage-soc"]).toBe("coherent");
    expect(byId["thermal-current"]).toBe("coherent");
    expect(byId["soh-ageing"]).toBe("coherent");
    expect(byId["current-status"]).toBe("coherent");
    expect(byId["charge-monotonicity"]).toBe("coherent");
  });

  it("flags the right failures on a synthetic incoherent cell", () => {
    const checks = runPhysicsChecks(incoherentCell());
    const byId = Object.fromEntries(checks.map((c) => [c.id, c.verdict]));
    expect(byId["voltage-soc"]).toBe("implausible");
    expect(byId["current-status"]).not.toBe("coherent");
    expect(byId["charge-monotonicity"]).toBe("implausible");
    // SoH is flat noise -> inconclusive (no ageing signal), never "coherent"
    expect(byId["soh-ageing"]).not.toBe("coherent");
  });

  it("populates law, expectation, observed and consequence for every check", () => {
    for (const c of runPhysicsChecks(coherentCell())) {
      expect(c.law.length).toBeGreaterThan(0);
      expect(c.expectation.length).toBeGreaterThan(0);
      expect(c.observed).toMatch(/r = |steps/);
      expect(c.consequence.length).toBeGreaterThan(0);
    }
  });

  it("does not divide by zero on a constant-channel cell", () => {
    const flat = coherentCell("BAT-FLAT", 10).map((e) => ({
      ...e,
      metrics: { ...e.metrics, voltage: 3.7 },
    }));
    const checks = runPhysicsChecks(flat);
    for (const c of checks) expect(c.observed).not.toMatch(/NaN/);
  });
});

describe("pearson re-exported from physics", () => {
  it("is the same correlation primitive as stats.pearson", () => {
    expect(pearsonFromPhysics([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 10);
    expect(pearsonFromPhysics([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1, 10);
    expect(pearsonFromPhysics([5, 5, 5], [1, 2, 3])).toBe(0);
  });
});

describe("integritySummary", () => {
  it("reports coherent count, total and trustworthy=true when all checks pass", () => {
    const s = integritySummary(runPhysicsChecks(coherentCell()));
    expect(s.total).toBe(5);
    expect(s.coherent).toBe(5);
    expect(s.trustworthy).toBe(true);
  });

  it("reports trustworthy=false when any check fails", () => {
    const s = integritySummary(runPhysicsChecks(incoherentCell()));
    expect(s.trustworthy).toBe(false);
    expect(s.coherent).toBeLessThan(s.total);
  });

  it("is not trustworthy on an empty check list", () => {
    expect(integritySummary([])).toEqual({ coherent: 0, total: 0, trustworthy: false });
  });
});
