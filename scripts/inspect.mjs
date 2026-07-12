// Step 0 — data verification. Run: npm run inspect
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { z } from "zod";

const raw = readFileSync("public/telemetry.json", "utf8");

// --- measured parse cost (5 runs) ---
const parseRuns = [];
for (let i = 0; i < 5; i++) {
  const t0 = performance.now();
  JSON.parse(raw);
  parseRuns.push(performance.now() - t0);
}
const events = JSON.parse(raw);

const RANGES = {
  voltage: [3.2, 4.2],
  current: [-15, 15],
  temperature: [20, 45],
  state_of_charge: [0, 100],
  state_of_health: [80, 100],
};
const STATUSES = new Set(["charging", "discharging", "idle"]);

const TelemetryEventSchema = z.object({
  id: z.string(),
  battery_id: z.string(),
  timestamp: z.string().datetime(),
  metrics: z.object({
    voltage: z.number(),
    current: z.number(),
    temperature: z.number(),
    state_of_charge: z.number(),
    state_of_health: z.number(),
  }),
  status: z.enum(["charging", "discharging", "idle"]),
});

// --- measured sample-validation cost (first 100, 5 runs) ---
const sampleRuns = [];
for (let i = 0; i < 5; i++) {
  const t0 = performance.now();
  for (const e of events.slice(0, 100)) TelemetryEventSchema.parse(e);
  sampleRuns.push(performance.now() - t0);
}

// --- measured full-validation cost (all 25k, 1 run) for the README trade-off ---
const tFull = performance.now();
z.array(TelemetryEventSchema).parse(events);
const fullMs = performance.now() - tFull;

// --- structural report ---
const perBattery = new Map();
const badRange = [];
const badStatus = [];
const nulls = [];
let sorted = true;
let prev = -Infinity;
let minTs = Infinity;
let maxTs = -Infinity;

events.forEach((e, i) => {
  if (e == null || e.metrics == null) return nulls.push(i);
  const ts = Date.parse(e.timestamp);
  if (ts < prev) sorted = false;
  prev = ts;
  minTs = Math.min(minTs, ts);
  maxTs = Math.max(maxTs, ts);
  perBattery.set(e.battery_id, (perBattery.get(e.battery_id) ?? 0) + 1);
  if (!STATUSES.has(e.status)) badStatus.push({ i, status: e.status });
  for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = e.metrics[k];
    if (typeof v !== "number" || Number.isNaN(v)) nulls.push(`${i}.${k}`);
    else if (v < lo || v > hi) badRange.push({ i, k, v });
  }
});

const counts = [...perBattery.values()].sort((a, b) => a - b);
const median = counts[Math.floor(counts.length / 2)];
const avg = (a) => (a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);

console.log(`
STEP 0 — DATA VERIFICATION
──────────────────────────────────────────────
events                 ${events.length}
distinct batteries     ${perBattery.size}
events/battery         min ${counts[0]} · median ${median} · max ${counts.at(-1)}
timestamp range        ${new Date(minTs).toISOString()}
                    →  ${new Date(maxTs).toISOString()}
globally sorted        ${sorted}
nulls / missing        ${nulls.length}
out-of-range metrics   ${badRange.length}${badRange.length ? " " + JSON.stringify(badRange.slice(0, 5)) : ""}
bad status values      ${badStatus.length}${badStatus.length ? " " + JSON.stringify(badStatus.slice(0, 5)) : ""}

MEASURED COSTS (avg of 5 runs)
JSON.parse (25k)       ${avg(parseRuns)} ms
zod sample (first 100) ${avg(sampleRuns)} ms
zod full array (25k)   ${fullMs.toFixed(2)} ms  ← the cost we avoid
──────────────────────────────────────────────
`);
