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
