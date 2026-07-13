import { z } from "zod";
import type { TelemetryEvent } from "./types";
import { STATUSES } from "./types";

export const TelemetryMetricsSchema = z.object({
  voltage: z.number(),
  current: z.number(),
  temperature: z.number(),
  state_of_charge: z.number(),
  state_of_health: z.number(),
});

export const TelemetryEventSchema = z.object({
  id: z.string(),
  battery_id: z.string(),
  timestamp: z.string(),
  metrics: TelemetryMetricsSchema,
  status: z.enum(STATUSES),
});

/** Records beyond this index are trusted after the sample validates. */
export const SAMPLE_SIZE = 100;

export class TelemetryParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TelemetryParseError";
  }
}

/**
 * Validate the SHAPE of the payload, then trust the rest.
 *
 * Phase 0 measured a full `z.array(...).parse()` over 25k records at ~63 ms —
 * ~2.3x the cost of `JSON.parse` itself — to re-verify a static asset that is
 * either right or wrong in its entirety. Validating the first 100 records
 * (~2.5 ms) catches the failure mode that actually occurs (the file is a
 * different shape than promised) at a fraction of the cost.
 *
 * The `as` on the return is the SINGLE permitted cast in `src/domain/`: it is
 * sound precisely because the sample validated the schema, and the comment is
 * the contract. On a live, per-message API this decision inverts — you would
 * validate every message — and this is the one place that would change.
 */
export function parseTelemetry(raw: unknown): TelemetryEvent[] {
  if (!Array.isArray(raw)) {
    throw new TelemetryParseError(
      `Expected telemetry to be a JSON array, received ${typeof raw}.`,
    );
  }

  const sample = raw.slice(0, SAMPLE_SIZE);
  const result = z.array(TelemetryEventSchema).safeParse(sample);
  if (!result.success) {
    const issue = result.error.issues[0];
    const recordIndex = typeof issue?.path[0] === "number" ? issue.path[0] : "?";
    const fieldPath = issue ? issue.path.slice(1).join(".") || "(root)" : "(unknown)";
    throw new TelemetryParseError(
      `Malformed telemetry at record ${recordIndex}, field "${fieldPath}": ${
        issue?.message ?? "unknown validation error"
      }`,
    );
  }

  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- documented above
  return raw as TelemetryEvent[];
}

/** Fetch + sample-validate. Aborts cleanly when the caller's signal fires. */
export async function fetchTelemetry(
  url: string,
  signal?: AbortSignal,
): Promise<TelemetryEvent[]> {
  const init: RequestInit = signal ? { signal } : {};
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new TelemetryParseError(
      `Failed to load telemetry (${response.status} ${response.statusText}).`,
    );
  }
  const raw: unknown = await response.json();
  return parseTelemetry(raw);
}
