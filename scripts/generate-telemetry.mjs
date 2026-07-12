// Generates a synthetic telemetry.json matching the assessment schema.
// Replace public/telemetry.json with the real file when you have it.
import { writeFileSync } from "node:fs";

const BATTERIES = 100;
const EVENTS = 25000;
const STATUSES = ["charging", "discharging", "idle"];

// deterministic PRNG so the fixture is reproducible
let seed = 42;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Mirrors the real assessment file: 100 batteries, epoch 2023-10-01, ~6 min cadence.
const start = Date.parse("2023-10-01T00:00:00.000Z");
const end = start + EVENTS * 6 * 60 * 1000;

const state = Array.from({ length: BATTERIES }, (_, i) => ({
  id: `BAT-${String(i + 1).padStart(3, "0")}`,
  soh: 81 + rnd() * 16,
  soc: 20 + rnd() * 70,
  temp: 24 + rnd() * 12,
  status: STATUSES[Math.floor(rnd() * 3)],
}));

const events = [];
for (let i = 0; i < EVENTS; i++) {
  const b = state[Math.floor(rnd() * BATTERIES)];
  const t = start + Math.floor(rnd() * (end - start));

  if (rnd() < 0.05) b.status = STATUSES[Math.floor(rnd() * 3)];
  const charging = b.status === "charging";
  const discharging = b.status === "discharging";

  b.soc = clamp(b.soc + (charging ? 1.5 : discharging ? -1.5 : 0) + (rnd() - 0.5), 0, 100);
  b.temp = clamp(b.temp + (charging || discharging ? 0.15 : -0.1) + (rnd() - 0.5) * 0.8, 20, 45);
  b.soh = clamp(b.soh - rnd() * 0.002, 80, 100);

  const current = charging ? 2 + rnd() * 13 : discharging ? -(2 + rnd() * 13) : (rnd() - 0.5) * 0.4;
  const voltage = clamp(3.2 + (b.soc / 100) * 1.0 + (rnd() - 0.5) * 0.04, 3.2, 4.2);

  events.push({
    id: `evt-${String(i + 1).padStart(6, "0")}`,
    battery_id: b.id,
    timestamp: new Date(t).toISOString(),
    metrics: {
      voltage: +voltage.toFixed(2),
      current: +current.toFixed(2),
      temperature: +b.temp.toFixed(1),
      state_of_charge: +b.soc.toFixed(1),
      state_of_health: +b.soh.toFixed(1),
    },
    status: b.status,
  });
}

writeFileSync("public/telemetry.json", JSON.stringify(events));
console.log(`wrote ${events.length} events across ${BATTERIES} batteries`);
