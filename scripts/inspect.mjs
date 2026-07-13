// scripts/inspect.mjs
//
// Phase 0 — interrogate the data BEFORE building anything.
//   0a. Structural verification against the documented schema.
//   0b. Physics verification: does the data actually describe lithium-ion cells?
//       Pearson correlations + SoC-under-charge monotonicity + parse timings.
//
// Runs against whatever file is in public/telemetry.json. Prints a report; the
// same correlations power src/domain/physics.ts at runtime.

import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = resolve(__dirname, "..", "public", "telemetry.json");

const text = readFileSync(FILE, "utf8");
const events = JSON.parse(text);

// ---- schema -----------------------------------------------------------------
const MetricsSchema = z.object({
  voltage: z.number(),
  current: z.number(),
  temperature: z.number(),
  state_of_charge: z.number(),
  state_of_health: z.number(),
});
const EventSchema = z.object({
  id: z.string(),
  battery_id: z.string(),
  timestamp: z.string(),
  metrics: MetricsSchema,
  status: z.enum(["charging", "discharging", "idle"]),
});

const RANGES = {
  voltage: [3.2, 4.2],
  current: [-15, 15],
  temperature: [20, 45],
  state_of_charge: [0, 100],
  state_of_health: [80, 100],
};

// ---- pure stats -------------------------------------------------------------
function pearson(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return NaN;
  let sx = 0,
    sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
  }
  const mx = sx / n,
    my = sy / n;
  let num = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx,
      b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}
const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// ============================================================================
// 0a. STRUCTURAL
// ============================================================================
console.log("=".repeat(72));
console.log("PHASE 0a — STRUCTURAL VERIFICATION");
console.log("=".repeat(72));

const byBattery = new Map();
let nulls = 0;
let missingKeys = 0;
const oor = {};
const badStatus = new Set();
const statusCounts = {};
const expectedKeys = ["id", "battery_id", "timestamp", "metrics", "status"];

for (const e of events) {
  if (e == null) {
    nulls++;
    continue;
  }
  for (const k of expectedKeys) if (!(k in e)) missingKeys++;
  if (!byBattery.has(e.battery_id)) byBattery.set(e.battery_id, []);
  byBattery.get(e.battery_id).push(e);
  statusCounts[e.status] = (statusCounts[e.status] ?? 0) + 1;
  if (!["charging", "discharging", "idle"].includes(e.status)) badStatus.add(e.status);
  for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = e.metrics?.[k];
    if (v == null) nulls++;
    else if (v < lo || v > hi) oor[k] = (oor[k] ?? 0) + 1;
  }
}

const perBattery = [...byBattery.values()].map((a) => a.length);
const times = events.map((e) => Date.parse(e.timestamp));
let sorted = true;
for (let i = 1; i < times.length; i++)
  if (times[i] < times[i - 1]) {
    sorted = false;
    break;
  }
const minT = Math.min(...times),
  maxT = Math.max(...times);
const spanDays = (maxT - minT) / 86400000;

console.log(`events                 ${events.length}`);
console.log(`distinct batteries     ${byBattery.size}`);
console.log(
  `events/battery         min ${Math.min(...perBattery)} · median ${median(
    perBattery,
  )} · max ${Math.max(...perBattery)}`,
);
console.log(
  `timestamp range        ${new Date(minT).toISOString()} -> ${new Date(
    maxT,
  ).toISOString()}   (${spanDays.toFixed(1)} days)`,
);
console.log(`globally sorted        ${sorted}`);
console.log(`nulls / missing keys   ${nulls} / ${missingKeys}`);
console.log(
  `out-of-range metrics   ${Object.keys(oor).length ? JSON.stringify(oor) : 0}`,
);
console.log(`status breakdown       ${JSON.stringify(statusCounts)}`);
console.log(`bad status values      ${badStatus.size ? [...badStatus].join(",") : 0}`);

// batteries whose LATEST reading is idle (should be 0 by the documented invariant)
let latestIdle = 0;
for (const arr of byBattery.values()) {
  const last = [...arr].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)).at(-1);
  if (last?.status === "idle") latestIdle++;
}
console.log(`batteries latest=idle  ${latestIdle}`);

// 24h window density (anchored to dataset max, not wall clock)
const dayAgo = maxT - 86400000;
const last24 = [...byBattery.values()].map((a) => a.filter((e) => Date.parse(e.timestamp) >= dayAgo).length);
console.log(
  `last-24h per battery   min ${Math.min(...last24)} · median ${median(last24)} · max ${Math.max(
    ...last24,
  )} · zero-count ${last24.filter((c) => c === 0).length}`,
);

// ============================================================================
// 0b. PHYSICS
// ============================================================================
console.log("\n" + "=".repeat(72));
console.log("PHASE 0b — PHYSICS VERIFICATION (does this describe a battery?)");
console.log("=".repeat(72));

const V = [],
  SOC = [],
  T = [],
  ABS_I = [],
  SOH = [],
  TS = [],
  I_SIGN = [],
  STAT = [];
for (const e of events) {
  V.push(e.metrics.voltage);
  SOC.push(e.metrics.state_of_charge);
  T.push(e.metrics.temperature);
  ABS_I.push(Math.abs(e.metrics.current));
  SOH.push(e.metrics.state_of_health);
  TS.push(Date.parse(e.timestamp));
  I_SIGN.push(Math.sign(e.metrics.current));
  STAT.push(e.status === "charging" ? 1 : e.status === "discharging" ? -1 : 0);
}

const rVsoc = pearson(V, SOC);
const rTi = pearson(T, ABS_I);
const rSohT = pearson(SOH, TS);
const rIstat = pearson(I_SIGN, STAT);

// SoC monotonicity across consecutive CHARGING intervals, per battery
let chargeSteps = 0,
  falling = 0;
for (const arr of byBattery.values()) {
  const s = [...arr].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  for (let i = 1; i < s.length; i++) {
    if (s[i].status === "charging") {
      chargeSteps++;
      if (s[i].metrics.state_of_charge < s[i - 1].metrics.state_of_charge) falling++;
    }
  }
}
const fallPct = chargeSteps ? (100 * falling) / chargeSteps : 0;

const line = (label, r, rule) =>
  console.log(`${label.padEnd(34)} r = ${r >= 0 ? "+" : ""}${r.toFixed(3)}   [${rule}]`);
line("voltage <-> state_of_charge", rVsoc, "expect r ~ +0.9 (OCV curve)");
line("temperature <-> |current|", rTi, "expect r > 0 (Joule heating)");
line("state_of_health <-> time", rSohT, "expect r < 0 (irreversible ageing)");
line("current sign <-> status", rIstat, "expect r > 0 (sign convention)");
console.log(
  `SoC falling under charging          ${falling}/${chargeSteps} steps = ${fallPct.toFixed(
    1,
  )}%   [expect ~0%]`,
);

// ============================================================================
// TIMINGS — measured, averaged over 5 runs
// ============================================================================
console.log("\n" + "=".repeat(72));
console.log("TIMINGS (averaged over 5 runs)");
console.log("=".repeat(72));

const avg = (fn, runs = 5) => {
  let total = 0;
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn();
    total += performance.now() - t0;
  }
  return total / runs;
};

const tParse = avg(() => JSON.parse(text));
const parsed = JSON.parse(text);
const sample = parsed.slice(0, 100);
const tSample = avg(() => z.array(EventSchema).parse(sample));
const tFull = avg(() => z.array(EventSchema).parse(parsed));

console.log(`JSON.parse (25k events)             ${tParse.toFixed(1)} ms`);
console.log(`Zod sample-validate (first 100)     ${tSample.toFixed(1)} ms`);
console.log(`Zod full-array parse (all 25k)      ${tFull.toFixed(1)} ms`);
console.log(`\nfile size                           ${(text.length / 1048576).toFixed(2)} MB`);
