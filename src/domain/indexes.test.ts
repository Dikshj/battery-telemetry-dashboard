import { describe, expect, it } from "vitest";
import { buildBatteryIndex, datasetTimeRange } from "./indexes";
import { makeEvent } from "./__fixtures__/events";

describe("buildBatteryIndex", () => {
  it("groups by battery id", () => {
    const index = buildBatteryIndex([
      makeEvent({ hour: 0, battery_id: "BAT-001" }),
      makeEvent({ hour: 1, battery_id: "BAT-002" }),
      makeEvent({ hour: 2, battery_id: "BAT-001" }),
    ]);
    expect([...index.keys()].sort()).toEqual(["BAT-001", "BAT-002"]);
    expect(index.get("BAT-001")).toHaveLength(2);
    expect(index.get("BAT-002")).toHaveLength(1);
  });

  it("sorts each group ascending by timestamp regardless of input order", () => {
    const index = buildBatteryIndex([
      makeEvent({ hour: 5 }),
      makeEvent({ hour: 1 }),
      makeEvent({ hour: 3 }),
    ]);
    expect(index.get("BAT-001")?.map((e) => e.ts)).toEqual(
      [...(index.get("BAT-001") ?? [])].map((e) => e.ts).sort((a, b) => a - b),
    );
  });

  it("breaks timestamp ties deterministically by id", () => {
    const a = makeEvent({ hour: 1, id: "evt-b" });
    const b = makeEvent({ hour: 1, id: "evt-a" });
    expect(buildBatteryIndex([a, b]).get("BAT-001")?.map((e) => e.id)).toEqual([
      "evt-a",
      "evt-b",
    ]);
  });

  it("returns an empty map for empty input", () => {
    expect(buildBatteryIndex([]).size).toBe(0);
  });
});

describe("datasetTimeRange", () => {
  it("returns null for empty input", () => {
    expect(datasetTimeRange([])).toBeNull();
  });

  it("finds min and max across unsorted events", () => {
    const range = datasetTimeRange([
      makeEvent({ hour: 5 }),
      makeEvent({ hour: 0 }),
      makeEvent({ hour: 9 }),
    ]);
    expect(range?.from).toBe(makeEvent({ hour: 0 }).ts);
    expect(range?.to).toBe(makeEvent({ hour: 9 }).ts);
  });
});
