export const STATUSES = ["charging", "discharging", "idle"] as const;
export type BatteryStatus = (typeof STATUSES)[number];

export interface TelemetryMetrics {
  voltage: number;
  current: number;
  temperature: number;
  state_of_charge: number;
  state_of_health: number;
}

export interface TelemetryEvent {
  id: string;
  battery_id: string;
  timestamp: string;
  metrics: TelemetryMetrics;
  status: BatteryStatus;
}

/** A TelemetryEvent with its timestamp pre-parsed to epoch ms. Sorting and range
 *  filtering happen on every keystroke; re-parsing 25k ISO strings each time is
 *  the single easiest perf mistake to make here, so we pay it once at load. */
export interface IndexedEvent extends TelemetryEvent {
  ts: number;
}

export type MetricKey = keyof TelemetryMetrics;

export interface TimeRange {
  from: number;
  to: number;
}

/** Latest known state of one battery, derived from its most recent event. */
export interface BatterySnapshot {
  batteryId: string;
  status: BatteryStatus;
  metrics: TelemetryMetrics;
  lastSeen: number;
  eventCount: number;
  avgTemperature: number;
  /** SoH(last) - SoH(first). Negative = degrading. */
  sohDelta: number;
}

export interface FleetKpis {
  batteryCount: number;
  eventCount: number;
  avgStateOfHealth: number;
  avgTemperature: number;
  statusCounts: Record<BatteryStatus, number>;
  atRiskCount: number;
}

/** A battery is flagged if it is degrading or running hot. */
export const SOH_RISK_THRESHOLD = 85;
export const TEMP_RISK_THRESHOLD = 40;

export function isAtRisk(snapshot: BatterySnapshot): boolean {
  return (
    snapshot.metrics.state_of_health < SOH_RISK_THRESHOLD ||
    snapshot.metrics.temperature > TEMP_RISK_THRESHOLD
  );
}
