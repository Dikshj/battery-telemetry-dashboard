import { describe, it, expect } from "vitest";
import {
  buildSnapshots,
  fleetKpis,
  statusBreakdown,
  healthHistogram,
} from "./aggregate";
import { buildBatteryIndex } from "./indexes";
import { makeEvent, toPlain } from "./__fixtures__/cells";

const base = Date.UTC(2024, 0, 1);
const HOUR = 3600_000;

function fixtureIndex() {
  const events = toPlain([
    // BAT-001: latest is hot + degraded (flagged)
    makeEvent("BAT-001", base, { state_of_health: 90, temperature: 30 }, "charging"),
    makeEvent("BAT-001", base + HOUR, { state_of_health: 82, temperature: 43 }, "discharging"),
    // BAT-002: healthy
    makeEvent("BAT-002", base, { state_of_health: 95, temperature: 28 }, "charging"),
    makeEvent("BAT-002", base + HOUR, { state_of_health: 96, temperature: 29 }, "charging"),
  ]);
  return buildBatteryIndex(events);
}

describe("buildSnapshots", () => {
  it("takes the latest reading per battery and flags with reasons", () => {
    const snaps = buildSnapshots(fixtureIndex());
    expect(snaps.map((s) => s.batteryId)).toEqual(["BAT-001", "BAT-002"]);
    const bat1 = snaps[0];
    expect(bat1?.soh).toBe(82);
    expect(bat1?.flagged).toBe(true);
    expect(bat1?.flagReasons.length).toBe(2); // low SoH + over temperature
    expect(snaps[1]?.flagged).toBe(false);
  });
});

describe("fleetKpis", () => {
  it("computes averages and counts on a fixture", () => {
    const kpis = fleetKpis(buildSnapshots(fixtureIndex()));
    expect(kpis.batteryCount).toBe(2);
    expect(kpis.avgSoh).toBeCloseTo((82 + 96) / 2, 10);
    expect(kpis.flaggedCount).toBe(1);
  });

  it("returns 0 (never NaN) for an empty fleet", () => {
    const kpis = fleetKpis([]);
    expect(kpis.batteryCount).toBe(0);
    expect(kpis.avgSoh).toBe(0);
    expect(kpis.avgTemp).toBe(0);
    expect(Number.isNaN(kpis.avgSoh)).toBe(false);
    expect(kpis.statusCounts).toEqual({ charging: 0, discharging: 0, idle: 0 });
  });
});

describe("statusBreakdown", () => {
  it("always emits all three statuses including zero counts", () => {
    const breakdown = statusBreakdown(buildSnapshots(fixtureIndex()));
    expect(Object.keys(breakdown).sort()).toEqual(["charging", "discharging", "idle"]);
    expect(breakdown.idle).toBe(0); // present, not omitted
    expect(breakdown.discharging).toBe(1);
    expect(breakdown.charging).toBe(1);
  });
});

describe("healthHistogram", () => {
  const mkSnap = (soh: number) =>
    buildSnapshots(buildBatteryIndex(toPlain([makeEvent(`B-${soh}`, base, { state_of_health: soh })])));

  it("places a perfect 100 in the LAST bin, not off the end", () => {
    const snaps = mkSnap(100);
    const bins = healthHistogram(snaps, (s) => s.soh, 80, 100, 4); // 80-85,85-90,90-95,95-100
    expect(bins).toHaveLength(4);
    expect(bins[3]?.count).toBe(1);
    const total = bins.reduce((a, b) => a + b.count, 0);
    expect(total).toBe(1); // nothing fell off
  });

  it("bins a value at a bin edge into the upper bin", () => {
    const bins = healthHistogram(mkSnap(85), (s) => s.soh, 80, 100, 4);
    expect(bins[1]?.count).toBe(1); // 85 lands in [85,90)
  });
});
