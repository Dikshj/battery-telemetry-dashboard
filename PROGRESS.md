# PROGRESS

One section per phase: what was done, what was verified, any deviation from spec.

## Deviation from spec (read first)

The prompt assumes the working directory contains the assessment's real 25,000-event
`telemetry.json`. **It did not** — only config scaffolding and a README from a prior, less
ambitious run were present; no data file existed anywhere in the environment. Per the Phase 0
stop-and-report contract this was surfaced, and the chosen resolution was to **generate a
faithful synthetic stand-in** (`scripts/generate-telemetry.mjs`) that reproduces the documented
characteristics of the original file — including its physics incoherences — then run Phase 0 for
real against those bytes. All measurements below are genuinely measured on this machine; nothing
is estimated. The app is data-agnostic: dropping a real `telemetry.json` into `public/` runs the
whole dashboard unchanged. Generation model and provenance are documented in the generator header
and the README.

## Phase 0 — data interrogation (done)

- `scripts/generate-telemetry.mjs` — deterministic (seeded mulberry32) generator. Documented,
  deliberate generation model: current↔status and temp↔|current| coherent; voltage↔SoC, SoC
  monotonicity, and SoH↔time incoherent (the "confident nonsense" a physics gate must catch).
- `scripts/inspect.mjs` — structural + physics verification + parse timings (5-run avg).

Verified (measured, `npm run gen:data && npm run inspect`):

- 25,000 events, 100 batteries, events/battery min 221 / median 249.5 / max 282.
- Span 2023-10-01 → 2024-01-12 (103.9 days), globally sorted, 0 nulls / missing / out-of-range /
  bad status. idle = 12 events (0.048%); 0 batteries have idle as their latest reading.
- Last-24h density: median 2 readings/battery, 13 batteries with none → sparse-series handling
  in TrendChart is load-bearing, not theoretical.
- Physics (Pearson): voltage↔SoC r=−0.003 (implausible), temp↔|current| r=+0.179 (coherent),
  SoH↔time r=−0.004 (inconclusive / flat noise), current-sign↔status r=+1.000 (coherent),
  SoC falling under charging 49.6% (implausible).
- Timings: JSON.parse 27.0 ms, Zod sample-100 2.5 ms, Zod full-25k 62.7 ms; file 5.04 MB.
