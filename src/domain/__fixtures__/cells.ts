import type { IndexedEvent, BatteryStatus, TelemetryEvent } from "../types";

let seq = 0;
const nextId = () => `evt-${String(++seq).padStart(6, "0")}`;

export function makeEvent(
  batteryId: string,
  t: number,
  metrics: Partial<IndexedEvent["metrics"]>,
  status: BatteryStatus = "charging",
): IndexedEvent {
  return {
    id: nextId(),
    battery_id: batteryId,
    timestamp: new Date(t).toISOString(),
    t,
    status,
    metrics: {
      voltage: 3.7,
      current: 5,
      temperature: 30,
      state_of_charge: 50,
      state_of_health: 90,
      ...metrics,
    },
  };
}

export function toPlain(events: readonly IndexedEvent[]): TelemetryEvent[] {
  return events.map(({ t: _t, ...rest }) => rest);
}

const HOUR = 3600_000;

/**
 * A synthetic COHERENT cell: voltage tracks SoC (linear OCV), temperature rises
 * with |current|, SoH declines steadily over time, current sign matches status,
 * and SoC rises monotonically while charging. Passes every physics check.
 */
export function coherentCell(batteryId = "BAT-COH", n = 120): IndexedEvent[] {
  const base = Date.UTC(2024, 0, 1);
  const events: IndexedEvent[] = [];
  const HALF = 20; // 20 steps charging up, then 20 discharging down (triangle wave)
  for (let i = 0; i < n; i++) {
    const phase = i % (2 * HALF);
    const charging = phase < HALF;
    // SoC rises step-by-step through the charge phase, falls through discharge:
    // every charging step's SoC strictly exceeds the previous reading's.
    const soc = charging ? 5 + (85 * phase) / HALF : 90 - (85 * (phase - HALF)) / HALF;
    const current = charging ? 4 + (i % 5) : -(4 + (i % 5));
    events.push(
      makeEvent(
        batteryId,
        base + i * HOUR,
        {
          state_of_charge: soc,
          voltage: 3.2 + (soc / 100) * 1.0, // OCV: 3.2 at 0%, 4.2 at 100%
          current,
          temperature: 22 + Math.abs(current) * 1.2, // Joule heating
          state_of_health: 99 - i * 0.05, // steady ageing
        },
        charging ? "charging" : "discharging",
      ),
    );
  }
  return events;
}

/**
 * A synthetic INCOHERENT cell: every channel is decoupled noise. Voltage is
 * unrelated to SoC, SoH does not trend, current sign is random, and SoC is not
 * monotonic under charge. Fails voltage↔SoC, SoH↔time, current↔status, and
 * charge-monotonicity.
 */
export function incoherentCell(batteryId = "BAT-INC", n = 120): IndexedEvent[] {
  const base = Date.UTC(2024, 0, 1);
  const events: IndexedEvent[] = [];
  // deterministic, well-decorrelated hash (no Math.random in tests): consecutive
  // indices produce uncorrelated values, so SoC genuinely wanders under charge.
  const hash = (x: number) => {
    let h = x >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const noise = (i: number, salt: number) => hash(i * 101 + salt * 7919 + 1);
  for (let i = 0; i < n; i++) {
    const charging = i % 2 === 0;
    events.push(
      makeEvent(
        batteryId,
        base + i * HOUR,
        {
          state_of_charge: noise(i, 1) * 100,
          voltage: 3.2 + noise(i, 2) * 1.0,
          current: (noise(i, 3) - 0.5) * 30, // sign unrelated to status
          temperature: 20 + noise(i, 4) * 25,
          state_of_health: 80 + noise(i, 5) * 20, // no time trend
        },
        charging ? "charging" : "discharging",
      ),
    );
  }
  return events;
}
