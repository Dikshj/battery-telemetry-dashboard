import type { IndexedEvent, TimeRange } from "./types";

export type BatteryIndex = ReadonlyMap<string, readonly IndexedEvent[]>;

/** Group events by battery, each group sorted ascending by timestamp.
 *  Ties broken by event id so the order is total and stable across reloads. */
export function buildBatteryIndex(events: readonly IndexedEvent[]): BatteryIndex {
  const index = new Map<string, IndexedEvent[]>();
  for (const event of events) {
    const bucket = index.get(event.battery_id);
    if (bucket === undefined) index.set(event.battery_id, [event]);
    else bucket.push(event);
  }
  for (const bucket of index.values()) {
    bucket.sort((a, b) => (a.ts === b.ts ? a.id.localeCompare(b.id) : a.ts - b.ts));
  }
  return index;
}

export function datasetTimeRange(events: readonly IndexedEvent[]): TimeRange | null {
  if (events.length === 0) return null;
  let from = Infinity;
  let to = -Infinity;
  for (const event of events) {
    if (event.ts < from) from = event.ts;
    if (event.ts > to) to = event.ts;
  }
  return { from, to };
}
