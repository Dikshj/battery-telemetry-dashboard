import { buildBatteryIndex } from "../domain/indexes";
import { buildSnapshots, toSeries } from "../domain/aggregate";
import { indexTimestamps } from "../domain/parse";
import type { BatteryStatus, TelemetryEvent } from "../domain/types";

const STATUSES: BatteryStatus[] = ["charging", "discharging", "idle"];
const START = Date.parse("2025-02-01T00:00:00.000Z");

let seed = 7;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

/** Deterministic mock fleet so stories don't flicker between reloads. */
export function mockEvents(batteries = 12, perBattery = 400): TelemetryEvent[] {
  const events: TelemetryEvent[] = [];
  for (let b = 0; b < batteries; b++) {
    const id = `BAT-${String(b + 1).padStart(3, "0")}`;
    let soh = 82 + rnd() * 17;
    let soc = 30 + rnd() * 50;
    let temp = 26 + rnd() * 14;
    let status: BatteryStatus = STATUSES[Math.floor(rnd() * 3)] ?? "idle";

    for (let i = 0; i < perBattery; i++) {
      if (rnd() < 0.06) status = STATUSES[Math.floor(rnd() * 3)] ?? "idle";
      soc = Math.min(100, Math.max(0, soc + (status === "charging" ? 1 : -1) + (rnd() - 0.5)));
      temp = Math.min(45, Math.max(20, temp + (rnd() - 0.5)));
      soh = Math.max(80, soh - rnd() * 0.01);
      events.push({
        id: `evt-${b}-${i}`,
        battery_id: id,
        timestamp: new Date(START + i * 15 * 60 * 1000).toISOString(),
        metrics: {
          voltage: +(3.2 + (soc / 100) * 1).toFixed(3),
          current: +(status === "charging" ? 5 + rnd() * 8 : -(5 + rnd() * 8)).toFixed(2),
          temperature: +temp.toFixed(2),
          state_of_charge: +soc.toFixed(2),
          state_of_health: +soh.toFixed(2),
        },
        status,
      });
    }
  }
  return events;
}

export const mockIndexed = indexTimestamps(mockEvents());
export const mockIndex = buildBatteryIndex(mockIndexed);
export const mockSnapshots = buildSnapshots(mockIndex);
export const mockSeries = toSeries(mockIndex.get("BAT-001") ?? [], "temperature");
