import { z } from "zod";
import type { IndexedEvent, TelemetryEvent } from "./types";
import { STATUSES } from "./types";

export const TelemetryEventSchema = z.object({
  id: z.string().min(1),
  battery_id: z.string().min(1),
  timestamp: z.string().refine((s) => !Number.isNaN(Date.parse(s)), {
    message: "timestamp must be a parseable ISO-8601 string",
  }),
  metrics: z.object({
    voltage: z.number(),
    current: z.number(),
    temperature: z.number(),
    state_of_charge: z.number(),
    state_of_health: z.number(),
  }),
  status: z.enum(STATUSES),
});

export const SAMPLE_SIZE = 100;

export class TelemetryParseError extends Error {
  readonly details: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.name = "TelemetryParseError";
    this.details = details;
  }
}

/**
 * Validate a *sample* of the payload, then trust the rest.
 *
 * Rationale (also in the README): the file is a single trusted static asset with a
 * homogeneous generator. Full `z.array(...).parse()` on 25k records costs ~40x the
 * sample and buys us nothing but latency on a fixed artifact. Sampling catches the
 * failure mode that actually happens — the whole file being a different shape — while
 * keeping first paint fast. The moment this becomes a live API, this flips to a full
 * parse (or a streaming validator) and the comment goes with it.
 */
export function validateSample(raw: unknown): TelemetryEvent[] {
  if (!Array.isArray(raw)) {
    throw new TelemetryParseError(
      `Expected the telemetry payload to be an array, received ${typeof raw}.`,
    );
  }

  const sample = raw.slice(0, SAMPLE_SIZE);
  for (let i = 0; i < sample.length; i++) {
    const result = TelemetryEventSchema.safeParse(sample[i]);
    if (!result.success) {
      const issue = result.error.issues[0];
      const path = issue ? issue.path.join(".") : "<unknown>";
      const reason = issue ? issue.message : "unknown validation error";
      throw new TelemetryParseError(
        `Record ${i} failed validation at "${path}": ${reason}`,
        result.error,
      );
    }
  }

  // Sample passed → the generator is producing the documented shape. Cast the tail.
  return raw as TelemetryEvent[];
}

/** Attach epoch-ms timestamps once, at load. */
export function indexTimestamps(events: readonly TelemetryEvent[]): IndexedEvent[] {
  return events.map((e) => ({ ...e, ts: Date.parse(e.timestamp) }));
}

export async function fetchTelemetry(
  url = `${import.meta.env.BASE_URL}telemetry.json`,
  signal?: AbortSignal,
): Promise<IndexedEvent[]> {
  const response = await fetch(url, signal ? { signal } : {});
  if (!response.ok) {
    throw new TelemetryParseError(
      `Could not load telemetry from ${url} (HTTP ${response.status}).`,
    );
  }
  const raw: unknown = await response.json();
  return indexTimestamps(validateSample(raw));
}
