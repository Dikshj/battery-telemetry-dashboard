import { describe, it, expect } from "vitest";
import { buildBatteryIndex, compareEvents, toIndexed } from "./indexes";
import type { TelemetryEvent } from "./types";

const ev = (id: string, battery: string, iso: string): TelemetryEvent => ({
  id,
  battery_id: battery,
  timestamp: iso,
  metrics: { voltage: 3.7, current: 1, temperature: 30, state_of_charge: 50, state_of_health: 90 },
  status: "idle",
});

describe("buildBatteryIndex", () => {
  it("groups by battery and sorts each group ascending by timestamp", () => {
    const events = [
      ev("evt-000003", "BAT-002", "2024-01-01T03:00:00Z"),
      ev("evt-000001", "BAT-001", "2024-01-01T02:00:00Z"),
      ev("evt-000002", "BAT-001", "2024-01-01T01:00:00Z"),
    ];
    const index = buildBatteryIndex(events);
    expect([...index.keys()].sort()).toEqual(["BAT-001", "BAT-002"]);
    const bat1 = index.get("BAT-001");
    expect(bat1?.map((e) => e.id)).toEqual(["evt-000002", "evt-000001"]); // sorted ascending
  });

  it("accepts unsorted input", () => {
    const events = [
      ev("evt-b", "BAT-001", "2024-01-05T00:00:00Z"),
      ev("evt-a", "BAT-001", "2024-01-01T00:00:00Z"),
    ];
    const bat1 = buildBatteryIndex(events).get("BAT-001");
    expect(bat1?.map((e) => e.id)).toEqual(["evt-a", "evt-b"]);
  });

  it("breaks timestamp ties deterministically by id", () => {
    const iso = "2024-01-01T00:00:00Z";
    const events = [
      ev("evt-z", "BAT-001", iso),
      ev("evt-a", "BAT-001", iso),
      ev("evt-m", "BAT-001", iso),
    ];
    const bat1 = buildBatteryIndex(events).get("BAT-001");
    expect(bat1?.map((e) => e.id)).toEqual(["evt-a", "evt-m", "evt-z"]);
  });
});

describe("compareEvents", () => {
  it("orders by timestamp then id, and is a total order", () => {
    const [a, b] = toIndexed([
      ev("evt-a", "B", "2024-01-01T00:00:00Z"),
      ev("evt-b", "B", "2024-01-01T00:00:00Z"),
    ]);
    if (a && b) {
      expect(compareEvents(a, b)).toBeLessThan(0);
      expect(compareEvents(b, a)).toBeGreaterThan(0);
      expect(compareEvents(a, a)).toBe(0);
    }
  });
});
