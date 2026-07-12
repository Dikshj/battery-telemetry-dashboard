import { describe, expect, it } from "vitest";
import { TelemetryParseError, indexTimestamps, validateSample } from "./parse";

const valid = {
  id: "evt-000001",
  battery_id: "BAT-001",
  timestamp: "2025-01-01T00:00:00.000Z",
  metrics: {
    voltage: 3.7,
    current: 1.2,
    temperature: 30,
    state_of_charge: 50,
    state_of_health: 95,
  },
  status: "charging",
};

describe("validateSample", () => {
  it("accepts a well-formed payload", () => {
    expect(validateSample([valid, valid])).toHaveLength(2);
  });

  it("accepts an empty array", () => {
    expect(validateSample([])).toEqual([]);
  });

  it("rejects a non-array payload with a readable message", () => {
    expect(() => validateSample({ events: [] })).toThrow(TelemetryParseError);
    expect(() => validateSample({ events: [] })).toThrow(/array/i);
  });

  it("names the offending record index and field path", () => {
    const bad = { ...valid, metrics: { ...valid.metrics, voltage: "3.7" } };
    expect(() => validateSample([valid, bad])).toThrow(/Record 1/);
    expect(() => validateSample([valid, bad])).toThrow(/metrics\.voltage/);
  });

  it("rejects an unknown status", () => {
    expect(() => validateSample([{ ...valid, status: "exploding" }])).toThrow(/status/);
  });

  it("rejects an unparseable timestamp", () => {
    expect(() => validateSample([{ ...valid, timestamp: "yesterday" }])).toThrow(/timestamp/);
  });

  it("only validates the first 100 records — record 101 may be garbage", () => {
    const payload = [...Array.from({ length: 100 }, () => valid), { nonsense: true }];
    expect(() => validateSample(payload)).not.toThrow();
  });
});

describe("indexTimestamps", () => {
  it("attaches epoch-ms timestamps", () => {
    const [event] = indexTimestamps(validateSample([valid]));
    expect(event?.ts).toBe(Date.parse(valid.timestamp));
  });
});
