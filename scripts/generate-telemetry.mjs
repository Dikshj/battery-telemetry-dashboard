// scripts/generate-telemetry.mjs
//
// OPTIONAL DEV FALLBACK — not the data source.
//
// The real dataset is `battery_telemetry.json` (committed at the repo root) and
// is what the app runs on (copied to public/telemetry.json). This generator only
// synthesises a faithful equivalent — reproducing the documented characteristics,
// including the physics incoherences — for the case where that asset is absent.
// Provenance is documented in the README and PROGRESS.md.
//
// It is deterministic (seeded), so every measurement in the README is stable and
// reproducible with `npm run gen:data && npm run inspect`.
//
// The generation MODEL is deliberate, and it is what the Data Integrity panel
// exists to detect. It is a MIX of coherent and incoherent channels:
//
//   COHERENT (a naive generator gets these right, because they are obvious):
//     - current sign follows status: charging => +I, discharging => -I, idle => ~0
//     - temperature carries mild Joule heating: T rises weakly with |current|
//
//   INCOHERENT (a naive generator gets these wrong, because they need real physics):
//     - voltage is drawn independently of state_of_charge (no OCV curve),
//       so a BMS could not infer SoC from voltage here.
//     - state_of_charge is per-reading noise, so it does NOT rise monotonically
//       across charging intervals (Equivalent Full Cycles becomes an upper bound).
//     - state_of_health is time-independent noise (the documented finding from the
//       prior run: "SoH does not trend"), so a fitted degradation slope is an artefact.
//
// This is the "confident nonsense" scenario a physics gate is built to catch:
// the payload has the right SHAPE (Zod passes) but the numbers do not describe a
// coherent cell (physics fails). Drop a real telemetry.json into public/ and the
// whole app runs against it unchanged.

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "..", "public", "telemetry.json");

// ---- deterministic PRNG (mulberry32) ---------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(0xc0ffee);
const uniform = (lo, hi) => lo + (hi - lo) * rand();
// Box-Muller for gaussian noise.
function gaussian(mean, sd) {
  const u1 = Math.max(rand(), 1e-12);
  const u2 = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round = (x, p) => {
  const f = 10 ** p;
  return Math.round(x * f) / f;
};

// ---- configuration ----------------------------------------------------------
const N_BATTERIES = 100;
const TOTAL_EVENTS = 25000;
const START = Date.UTC(2023, 9, 1, 0, 0, 0); // 2023-10-01
const END = Date.UTC(2024, 0, 12, 21, 30, 0); // 2024-01-12 (~104 days)
const SPAN = END - START;

// Per-battery event counts: centred near 247, bounded to [221, 282], summing to
// exactly TOTAL_EVENTS.
function makeCounts() {
  const counts = [];
  for (let i = 0; i < N_BATTERIES; i++) {
    counts.push(Math.round(clamp(gaussian(247, 14), 221, 282)));
  }
  // Reconcile the sum to exactly TOTAL_EVENTS without breaking the bounds.
  let sum = counts.reduce((a, b) => a + b, 0);
  let guard = 0;
  while (sum !== TOTAL_EVENTS && guard++ < 100000) {
    const i = Math.floor(rand() * N_BATTERIES);
    if (sum < TOTAL_EVENTS && counts[i] < 282) {
      counts[i]++;
      sum++;
    } else if (sum > TOTAL_EVENTS && counts[i] > 221) {
      counts[i]--;
      sum--;
    }
  }
  return counts;
}

const batteryId = (i) => `BAT-${String(i + 1).padStart(3, "0")}`;

// ---- event synthesis --------------------------------------------------------
/** @typedef {{battery_id:string,ts:number,metrics:object,status:string,_last:boolean}} Raw */

/** @type {Raw[]} */
const raw = [];
const counts = makeCounts();

for (let b = 0; b < N_BATTERIES; b++) {
  const count = counts[b];
  const id = batteryId(b);

  // Per-battery SoH baseline (noise centred a bit low so a realistic share of
  // batteries land under the 85 flag). Crucially: NO time trend is applied.
  const sohBase = clamp(gaussian(88, 4.5), 82, 97);

  // Draw irregular timestamps across the whole span (uniform-random => the final
  // 24h is naturally thin, ~Poisson(count/104) per day, matching the documented
  // "median ~2 readings/battery in the last 24h, a few with none").
  const times = Array.from({ length: count }, () => START + Math.floor(uniform(0, SPAN)));
  times.sort((x, y) => x - y);

  for (let k = 0; k < count; k++) {
    // status: overwhelmingly charging/discharging; idle is vanishingly rare.
    let status;
    const r = rand();
    if (r < 0.0004) status = "idle";
    else if (r < 0.5002) status = "charging";
    else status = "discharging";

    // current sign FOLLOWS status (coherent, definitional).
    let current;
    if (status === "charging") current = uniform(0.5, 15);
    else if (status === "discharging") current = -uniform(0.5, 15);
    else current = uniform(-0.4, 0.4);

    // temperature carries weak Joule heating from |current| (coherent, mild).
    const temperature = clamp(uniform(20, 36) + 0.25 * Math.abs(current) + gaussian(0, 3), 20, 45);

    // voltage: INDEPENDENT of SoC (no OCV curve) -> voltage<->SoC decouples.
    const voltage = uniform(3.2, 4.2);

    // state_of_charge: per-reading noise -> not monotonic under charging.
    const state_of_charge = uniform(0, 100);

    // state_of_health: noise around the battery baseline, NO time dependence.
    const state_of_health = clamp(sohBase + gaussian(0, 4), 80, 100);

    raw.push({
      battery_id: id,
      ts: times[k],
      metrics: {
        voltage: round(voltage, 3),
        current: round(current, 3),
        temperature: round(temperature, 2),
        state_of_charge: round(state_of_charge, 2),
        state_of_health: round(state_of_health, 2),
      },
      status,
      _last: k === count - 1,
    });
  }
}

// Guarantee no battery's LATEST reading is idle (documented invariant).
for (const e of raw) {
  if (e._last && e.status === "idle") {
    e.status = "discharging";
    e.metrics.current = round(-uniform(0.5, 15), 3);
  }
}

// Global sort by timestamp ascending, with a stable tie-break, then assign
// sequential ids in that order (so the file is globally sorted, ids run in time).
raw.sort((a, b) => a.ts - b.ts || (a.battery_id < b.battery_id ? -1 : 1));

const isoNoMillis = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

const events = raw.map((e, i) => ({
  id: `evt-${String(i + 1).padStart(6, "0")}`,
  battery_id: e.battery_id,
  timestamp: isoNoMillis(e.ts),
  metrics: e.metrics,
  status: e.status,
}));

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(events));

const idle = events.filter((e) => e.status === "idle").length;
console.log(`wrote ${events.length} events across ${N_BATTERIES} batteries -> ${OUT}`);
console.log(`  idle events: ${idle} (${((100 * idle) / events.length).toFixed(3)}%)`);
