// Core domain types. Pure data; no React, no runtime dependencies.

export const STATUSES = ["charging", "discharging", "idle"] as const;
export type BatteryStatus = (typeof STATUSES)[number];

export interface TelemetryMetrics {
  voltage: number; // 3.2–4.2 V
  current: number; // -15–15 A (sign: + into cell, - out)
  temperature: number; // 20–45 °C
  state_of_charge: number; // 0–100 %
  state_of_health: number; // 80–100 %
}

export interface TelemetryEvent {
  id: string; // evt-000001
  battery_id: string; // BAT-045
  timestamp: string; // ISO-8601
  metrics: TelemetryMetrics;
  status: BatteryStatus;
}

/**
 * A telemetry event with its timestamp parsed to epoch milliseconds exactly once,
 * at load. Re-parsing 25k ISO strings on every filter pass is the easiest perf
 * mistake available here, so downstream code only ever touches `t`.
 */
export interface IndexedEvent extends TelemetryEvent {
  readonly t: number; // epoch ms, parsed once
}

export type MetricKey = keyof TelemetryMetrics;
