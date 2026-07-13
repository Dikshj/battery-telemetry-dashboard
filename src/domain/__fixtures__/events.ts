import type { IndexedEvent, TelemetryEvent, TelemetryMetrics } from "../types";

const BASE = Date.parse("2025-01-01T00:00:00.000Z");
export const HOUR = 3600 * 1000;

const metrics = (over: Partial<TelemetryMetrics> = {}): TelemetryMetrics => ({
  voltage: 3.7,
  current: 1,
  temperature: 30,
  state_of_charge: 50,
  state_of_health: 90,
  ...over,
});

export type EventOverride = Partial<Omit<TelemetryEvent, "metrics">> & {
  hour?: number;
  metrics?: Partial<TelemetryMetrics>;
};

export function makeEvent(over: EventOverride = {}): IndexedEvent {
  const { hour = 0, metrics: metricOverride, ...rest } = over;
  const timestamp = new Date(BASE + hour * HOUR).toISOString();
  const event: TelemetryEvent = {
    id: `evt-${String(hour).padStart(6, "0")}`,
    battery_id: "BAT-001",
    timestamp,
    metrics: metrics(metricOverride),
    status: "idle",
    ...rest,
  };
  return { ...event, ts: Date.parse(event.timestamp) };
}

export { BASE };

/**
 * A synthetic COHERENT cell: voltage tracks SoC (linear OCV), temperature rises
 * with |current|, SoH declines steadily, current sign matches status, and SoC
 * rises monotonically while charging. Passes every physics check.
 */
export function coherentCell(batteryId = "BAT-COH", n = 120): IndexedEvent[] {
  const events: IndexedEvent[] = [];
  const HALF = 20; // charge up for HALF steps, discharge down for HALF (triangle wave)
  for (let i = 0; i < n; i++) {
    const phase = i % (2 * HALF);
    const charging = phase < HALF;
    const soc = charging ? 5 + (85 * phase) / HALF : 90 - (85 * (phase - HALF)) / HALF;
    const current = charging ? 4 + (i % 5) : -(4 + (i % 5));
    events.push(
      makeEvent({
        battery_id: batteryId,
        hour: i,
        status: charging ? "charging" : "discharging",
        metrics: {
          state_of_charge: soc,
          voltage: 3.2 + (soc / 100) * 1.0,
          current,
          temperature: 22 + Math.abs(current) * 1.2,
          state_of_health: 99 - i * 0.05,
        },
      }),
    );
  }
  return events;
}

/**
 * A synthetic INCOHERENT cell: every channel is decoupled noise. Voltage is
 * unrelated to SoC, SoH does not trend, current sign is random, and SoC is not
 * monotonic under charge. Fails ocv / ageing / current-status / monotonicity.
 */
export function incoherentCell(batteryId = "BAT-INC", n = 120): IndexedEvent[] {
  const events: IndexedEvent[] = [];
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
      makeEvent({
        battery_id: batteryId,
        hour: i,
        status: charging ? "charging" : "discharging",
        metrics: {
          state_of_charge: noise(i, 1) * 100,
          voltage: 3.2 + noise(i, 2) * 1.0,
          current: (noise(i, 3) - 0.5) * 30,
          temperature: 20 + noise(i, 4) * 25,
          state_of_health: 80 + noise(i, 5) * 20,
        },
      }),
    );
  }
  return events;
}
