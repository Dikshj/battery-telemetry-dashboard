import { describe, it, expect } from "vitest";
import { parseTelemetry, TelemetryParseError, SAMPLE_SIZE } from "./parse";
import type { TelemetryEvent } from "./types";

const valid = (id: number): TelemetryEvent => ({
  id: `evt-${String(id).padStart(6, "0")}`,
  battery_id: "BAT-001",
  timestamp: "2024-01-01T00:00:00Z",
  metrics: { voltage: 3.7, current: 5, temperature: 30, state_of_charge: 50, state_of_health: 90 },
  status: "charging",
});

describe("parseTelemetry", () => {
  it("accepts a valid sample and returns the array", () => {
    const data = Array.from({ length: 10 }, (_, i) => valid(i));
    expect(parseTelemetry(data)).toHaveLength(10);
  });

  it("throws naming the record index and field path on a malformed record", () => {
    const data: unknown[] = Array.from({ length: 10 }, (_, i) => valid(i));
    data[3] = { ...valid(3), metrics: { ...valid(3).metrics, voltage: "oops" } };
    expect(() => parseTelemetry(data)).toThrow(TelemetryParseError);
    expect(() => parseTelemetry(data)).toThrow(/record 3/);
    expect(() => parseTelemetry(data)).toThrow(/voltage/);
  });

  it("throws when the payload is not an array", () => {
    expect(() => parseTelemetry({ not: "an array" })).toThrow(/array/);
  });

  it("deliberately does NOT validate record 101 (sample validation stops at 100)", () => {
    const data: unknown[] = Array.from({ length: 102 }, (_, i) => valid(i));
    // record index 101 is malformed but beyond the sample window -> tolerated
    data[SAMPLE_SIZE + 1] = { totally: "wrong shape" };
    expect(() => parseTelemetry(data)).not.toThrow();
    expect(parseTelemetry(data)).toHaveLength(102);
  });
});
