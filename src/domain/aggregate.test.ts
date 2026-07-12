import { describe, expect, it } from "vitest";
import {
  buildSnapshots,
  fleetKpis,
  healthDistribution,
  snapshotFor,
  statusBreakdown,
  toSeries,
} from "./aggregate";
import { buildBatteryIndex } from "./indexes";
import type { BatterySnapshot } from "./types";
import { makeEvent } from "./__fixtures__/events";

const events = [
  makeEvent({ hour: 0, battery_id: "BAT-001", status: "idle", metrics: { temperature: 30, state_of_health: 95 } }),
  makeEvent({ hour: 2, battery_id: "BAT-001", status: "charging", metrics: { temperature: 40, state_of_health: 93 } }),
  makeEvent({ hour: 1, battery_id: "BAT-002", status: "discharging", metrics: { temperature: 42, state_of_health: 84 } }),
];

describe("snapshotFor", () => {
  it("returns null for a battery with no events", () => {
    expect(snapshotFor("BAT-999", [])).toBeNull();
  });

  it("takes the latest event as the snapshot and computes the SoH delta", () => {
    const index = buildBatteryIndex(events);
    const snapshot = snapshotFor("BAT-001", index.get("BAT-001") ?? []);
    expect(snapshot?.status).toBe("charging");
    expect(snapshot?.metrics.temperature).toBe(40);
    expect(snapshot?.eventCount).toBe(2);
    expect(snapshot?.avgTemperature).toBe(35);
    expect(snapshot?.sohDelta).toBe(-2); // degrading
  });

  it("resolves same-timestamp ties deterministically via the index ordering", () => {
    const tied = buildBatteryIndex([
      makeEvent({ hour: 1, id: "evt-b", status: "charging" }),
      makeEvent({ hour: 1, id: "evt-a", status: "idle" }),
    ]);
    // index sorts ties by id asc, so evt-b is last and therefore latest
    expect(snapshotFor("BAT-001", tied.get("BAT-001") ?? [])?.status).toBe("charging");
  });
});

describe("fleetKpis", () => {
  const snapshots = buildSnapshots(buildBatteryIndex(events));

  it("averages over battery snapshots, not over raw events", () => {
    const kpis = fleetKpis(snapshots, events.length);
    expect(kpis.batteryCount).toBe(2);
    expect(kpis.eventCount).toBe(3);
    expect(kpis.avgStateOfHealth).toBeCloseTo((93 + 84) / 2);
    expect(kpis.avgTemperature).toBeCloseTo((40 + 42) / 2);
  });

  it("counts status by latest snapshot", () => {
    expect(fleetKpis(snapshots, 3).statusCounts).toEqual({
      charging: 1,
      discharging: 1,
      idle: 0,
    });
  });

  it("flags batteries below the SoH floor or above the temp ceiling", () => {
    // BAT-001: SoH 93 (ok) temp 40 (not >40, ok) -> safe
    // BAT-002: SoH 84 (<85) temp 42 (>40)        -> at risk
    expect(fleetKpis(snapshots, 3).atRiskCount).toBe(1);
  });

  it("returns zeros rather than NaN for an empty fleet", () => {
    const kpis = fleetKpis([], 0);
    expect(kpis.avgStateOfHealth).toBe(0);
    expect(kpis.avgTemperature).toBe(0);
    expect(kpis.batteryCount).toBe(0);
    expect(kpis.statusCounts).toEqual({ charging: 0, discharging: 0, idle: 0 });
  });
});

describe("healthDistribution", () => {
  const snap = (soh: number): BatterySnapshot => ({
    batteryId: `BAT-${soh}`,
    status: "idle",
    metrics: { voltage: 3.7, current: 0, temperature: 30, state_of_charge: 50, state_of_health: soh },
    lastSeen: 0,
    eventCount: 1,
    avgTemperature: 30,
    sohDelta: 0,
  });

  it("bins on [from, to) with a closed final bin", () => {
    const bins = healthDistribution([snap(80), snap(84.9), snap(85), snap(100)], 5, 80, 100);
    expect(bins.map((b) => b.label)).toEqual(["80–85", "85–90", "90–95", "95–100"]);
    expect(bins.map((b) => b.count)).toEqual([2, 1, 0, 1]); // 100 lands in the last bin
  });

  it("clamps out-of-range values into the edge bins", () => {
    const bins = healthDistribution([snap(60), snap(140)], 5, 80, 100);
    expect(bins[0]?.count).toBe(1);
    expect(bins[bins.length - 1]?.count).toBe(1);
  });

  it("returns empty bins, not an empty array, for no snapshots", () => {
    const bins = healthDistribution([], 5, 80, 100);
    expect(bins).toHaveLength(4);
    expect(bins.every((b) => b.count === 0)).toBe(true);
  });
});

describe("statusBreakdown", () => {
  it("always emits all three statuses, including zero counts", () => {
    const out = statusBreakdown(buildSnapshots(buildBatteryIndex(events)));
    expect(out).toEqual([
      { status: "charging", count: 1 },
      { status: "discharging", count: 1 },
      { status: "idle", count: 0 },
    ]);
  });
});

describe("toSeries", () => {
  it("projects a metric into ts/value pairs preserving order", () => {
    const index = buildBatteryIndex(events);
    expect(toSeries(index.get("BAT-001") ?? [], "state_of_health").map((p) => p.value)).toEqual([
      95, 93,
    ]);
  });
});
