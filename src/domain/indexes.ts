import type { IndexedEvent, TelemetryEvent } from "./types";

/**
 * Total, stable ordering for events: by timestamp ascending, breaking ties on
 * the event id so identical timestamps always render in identical order. A
 * non-total sort lets two runs disagree on row order for the same data.
 */
export function compareEvents(a: IndexedEvent, b: IndexedEvent): number {
  if (a.t !== b.t) return a.t - b.t;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/** Parse each timestamp to epoch ms exactly once. */
export function toIndexed(events: readonly TelemetryEvent[]): IndexedEvent[] {
  return events.map((e) => ({ ...e, t: Date.parse(e.timestamp) }));
}

/**
 * Group events by battery id, each group sorted ascending by timestamp with the
 * total tie-break above. Accepts unsorted input.
 */
export function buildBatteryIndex(
  events: readonly TelemetryEvent[],
): Map<string, IndexedEvent[]> {
  const index = new Map<string, IndexedEvent[]>();
  for (const event of events) {
    const indexed: IndexedEvent = { ...event, t: Date.parse(event.timestamp) };
    const group = index.get(indexed.battery_id);
    if (group) group.push(indexed);
    else index.set(indexed.battery_id, [indexed]);
  }
  for (const group of index.values()) group.sort(compareEvents);
  return index;
}
