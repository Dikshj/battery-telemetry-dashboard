import { describe, it, expect } from "vitest";
import { byStatus, byTimeRange, byMetricRange, applyFilters } from "./filter";
import { makeEvent } from "./__fixtures__/cells";

const base = Date.UTC(2024, 0, 1);
const HOUR = 3600_000;

const events = [
  makeEvent("B", base, { temperature: 25 }, "charging"),
  makeEvent("B", base + HOUR, { temperature: 42 }, "discharging"),
  makeEvent("B", base + 2 * HOUR, { temperature: 30 }, "idle"),
];

describe("filters", () => {
  it("filters by status", () => {
    const out = applyFilters(events, [byStatus(["charging"])]);
    expect(out).toHaveLength(1);
    expect(out[0]?.status).toBe("charging");
  });

  it("byStatus with empty list keeps everything", () => {
    expect(applyFilters(events, [byStatus([])])).toHaveLength(3);
  });

  it("filters by time range with INCLUSIVE boundaries", () => {
    const out = applyFilters(events, [byTimeRange(base, base + HOUR)]);
    expect(out).toHaveLength(2); // both endpoints included
    expect(out.map((e) => e.t)).toEqual([base, base + HOUR]);
  });

  it("filters by metric range inclusively", () => {
    const out = applyFilters(events, [byMetricRange("temperature", 30, 42)]);
    expect(out.map((e) => e.metrics.temperature).sort((a, b) => a - b)).toEqual([30, 42]);
  });

  it("composes multiple filters with AND", () => {
    const out = applyFilters(events, [
      byTimeRange(base, base + 2 * HOUR),
      byMetricRange("temperature", 0, 35),
    ]);
    expect(out.map((e) => e.metrics.temperature)).toEqual([25, 30]);
  });

  it("returns an empty array when filters exclude everything", () => {
    expect(applyFilters(events, [byMetricRange("temperature", 100, 200)])).toEqual([]);
  });

  it("returns a copy when no filters are supplied", () => {
    const out = applyFilters(events, []);
    expect(out).toHaveLength(3);
    expect(out).not.toBe(events);
  });
});
