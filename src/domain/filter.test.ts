import { describe, expect, it } from "vitest";
import {
  applyFilters,
  byMetricThreshold,
  byStatus,
  byTimeRange,
  every,
  resolveRange,
} from "./filter";
import { HOUR, makeEvent } from "./__fixtures__/events";

const events = [
  makeEvent({ hour: 0, status: "idle", metrics: { temperature: 25 } }),
  makeEvent({ hour: 1, status: "charging", metrics: { temperature: 41 } }),
  makeEvent({ hour: 2, status: "discharging", metrics: { temperature: 35 } }),
  makeEvent({ hour: 3, status: "charging", metrics: { temperature: 44 } }),
];
const at = (hour: number) => makeEvent({ hour }).ts;

describe("byStatus", () => {
  it("matches the selected statuses", () => {
    expect(applyFilters(events, byStatus(["charging"]))).toHaveLength(2);
    expect(applyFilters(events, byStatus(["charging", "idle"]))).toHaveLength(3);
  });

  it("treats an empty selection as no filter, not as match-nothing", () => {
    expect(applyFilters(events, byStatus([]))).toHaveLength(4);
  });
});

describe("byTimeRange", () => {
  it("is inclusive on both boundaries", () => {
    const out = applyFilters(events, byTimeRange({ from: at(1), to: at(2) }));
    expect(out.map((e) => e.ts)).toEqual([at(1), at(2)]);
  });

  it("excludes events one millisecond outside the range", () => {
    const out = applyFilters(events, byTimeRange({ from: at(1) + 1, to: at(2) - 1 }));
    expect(out).toHaveLength(0);
  });

  it("passes everything through for a null range", () => {
    expect(applyFilters(events, byTimeRange(null))).toHaveLength(4);
  });
});

describe("composition", () => {
  it("ands predicates together", () => {
    const predicate = every(
      byStatus(["charging"]),
      byTimeRange({ from: at(0), to: at(1) }),
      byMetricThreshold("temperature", { min: 40 }),
    );
    const out = applyFilters(events, predicate);
    expect(out.map((e) => e.ts)).toEqual([at(1)]);
  });

  it("yields an empty result when predicates conflict", () => {
    const predicate = every(byStatus(["idle"]), byMetricThreshold("temperature", { min: 40 }));
    expect(applyFilters(events, predicate)).toEqual([]);
  });

  it("applies min and max metric bounds inclusively", () => {
    const out = applyFilters(events, byMetricThreshold("temperature", { min: 35, max: 41 }));
    expect(out.map((e) => e.metrics.temperature)).toEqual([41, 35]);
  });
});

describe("resolveRange", () => {
  const dataset = { from: at(0), to: at(3) };

  it("anchors relative windows to the dataset max, not wall-clock", () => {
    expect(resolveRange("24h", dataset)).toEqual({ from: at(3) - 24 * HOUR, to: at(3) });
    expect(resolveRange("7d", dataset)).toEqual({ from: at(3) - 168 * HOUR, to: at(3) });
  });

  it("returns the full dataset range for 'all'", () => {
    expect(resolveRange("all", dataset)).toEqual(dataset);
  });

  it("returns null when there is no dataset", () => {
    expect(resolveRange("24h", null)).toBeNull();
  });
});
