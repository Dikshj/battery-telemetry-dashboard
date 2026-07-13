# Battery Fleet Telemetry

A dashboard over 25,000 battery telemetry events: a fleet overview that answers
*"which batteries do I look at first?"*, a per-battery drill-down, and — the part that
matters most — a **physics gate** that checks whether the numbers actually describe a
lithium-ion cell before any analytic trusts them.

```bash
npm install
npm run gen:data        # writes public/telemetry.json (see "Data provenance" below)
npm run inspect         # Phase 0: structural + physics verification, with real timings
npm run dev             # http://localhost:5173
npm test                # vitest (73 tests)
npm run typecheck       # tsc --noEmit
npm run lint            # eslint --max-warnings=0
npm run storybook       # http://localhost:6006
npm run build           # typecheck + vite build -> dist/
npm run build-storybook # -> storybook-static/
```

## Data provenance (read first)

The dashboard runs on the assessment's real dataset, `battery_telemetry.json` (6.95 MB,
25,000 events), which ships to the app as `public/telemetry.json` (the path the SPA fetches).
Every number in this section is measured on that file via `npm run inspect`; nothing is
estimated. `scripts/generate-telemetry.mjs` remains only as an optional dev fallback that can
synthesise an equivalent file if the asset is ever absent — it is **not** the data source.
The app is data-agnostic: any conformant file dropped into `public/telemetry.json` runs the
whole dashboard unchanged.

## Data notes — the physics findings

Zod confirms the payload has the right *shape*. It cannot confirm the numbers describe a
battery. Phase 0b computes Pearson correlations for the relationships that must hold in any
real lithium-ion cell. **This is the most valuable section in the document**, because it
determines what is honest to build.

| relationship | physics expects | observed (real file) | verdict |
|---|---|---|---|
| voltage ↔ state_of_charge | r ≈ **+0.9** (OCV curve) | **r = −0.007** | ❌ implausible |
| temperature ↔ \|current\| | r > 0 (Joule heating) | **r = +0.006** | ⚠️ inconclusive |
| state_of_health ↔ time | r < 0 (irreversible ageing) | **r = +0.004** | ⚠️ inconclusive |
| current sign ↔ status | r > 0 (sign convention) | **r = +1.000** | ✅ coherent |
| SoC across charging steps | ≈0% falling | **49.6% falling** | ❌ implausible |

**Only 1 of 5 relationships holds** — the sign convention. Every metric is drawn independently
from a uniform range, with only `current` conditioned on `status`; there is no cell physics in
this file. What that means for the analytics, stated plainly:

- **Voltage carries no information about SoC.** Any OCV-based SoC estimate would be fiction,
  so the dashboard reports SoC only as the raw reported channel and never re-derives it.
- **SoC is not monotonic under charge.** ΔSoC is noise as much as signal, so **Equivalent
  Full Cycles is reported as an upper bound**, and the detail card says so.
- **SoH is time-independent noise.** A fitted degradation slope would be an artefact, so
  `fitDegradation` returns `significant: false` (R² ≈ 0) and the UI prints *"No measurable
  trend"* and **draws no trend line.** A dashboard that renders noise as a confident slope lies
  to a fleet operator about a battery's remaining life.
- **Thermal load is decoupled from current**, so the thermal-stress metric describes ambient
  readings rather than electrical duty — reported, but flagged inconclusive.

The **Data Integrity panel** on the fleet page surfaces all five checks with these
consequences, headed by `1 of 5 checks coherent` — framed as a product feature, because a
platform that ingests customer telemetry needs a physics gate before it fits models to it.

Structural findings (all clean against the documented schema):

```
events                 25000
distinct batteries     100
events/battery         min 221 · median 246.5 · max 282
timestamp range        2023-10-01 → 2024-01-12   (103.9 days), globally sorted
nulls / out-of-range   0 / 0
status                 charging 12429 · discharging 12560 · idle 11 (0.044%)
batteries latest=idle  0
last-24h per battery   median 2 · 6 batteries with none
```

`idle` is effectively absent, so its KPI reads 0 and its status bar is empty **on purpose** —
`statusBreakdown()` always emits all three categories, because one that silently disappears
reads as a broken chart. The 24h window is genuinely sparse (median 2 readings/battery), so
`TrendChart` switches from a stroke to discrete dots below 60 points — a one-point line
draws nothing and looks broken.

## Architecture

```
src/domain/      PURE TypeScript, zero React (ESLint-enforced), all business logic
src/components/  dumb, prop-driven, generic — every one has stories
src/features/    page composition; pages call memoized selectors over domain functions
src/state/       React context (the dataset) + zustand (ephemeral UI state)
```

The rule that drives everything: **components never compute aggregations.** `src/domain/` is
plain functions over plain data — trivially unit-testable — and an ESLint override bans
`react*` imports inside it so that stays true. It has **zero `!` assertions and exactly one
`as` cast**, the documented post-sample-validation cast in `parse.ts`.

### Decisions, and the alternative I rejected

**No TanStack Query.** There is no server state — one static asset, fetched once, never
refetched, never mutated. Query's cache/staleness/retry machinery would be dead weight. A
`<DataProvider>` with an *injectable loader* gives the same testing seam (stories and tests
pass a mock loader) in ~120 lines. If the data became a live endpoint, this flips.

**No Web Worker — measured, not assumed.** From `npm run inspect`, averaged over 5 runs:

| operation | cost |
|---|---|
| `JSON.parse` (25k events) | **31.5 ms** |
| Zod sample-validate (first 100) | **2.5 ms** |
| Zod full-array parse (all 25k) | **75.5 ms** |

32 ms of main-thread work, once, behind a loading skeleton, is not worth the
postMessage/structured-clone cost of shipping 25k objects across the worker boundary. The
threshold where I'd revisit is roughly **250k rows** (~315 ms, past the point where the tab
feels frozen). That's a one-line change: move `fetchTelemetry` + `buildBatteryIndex` into a
worker and post back the index.

**Sample validation, not full Zod parse.** The table above is the whole argument: a full
`z.array(...).parse()` costs **75.5 ms — 2.4× the cost of `JSON.parse` itself** — to
re-verify a static asset that is right or wrong in its entirety. Validating the first 100
records (**2.5 ms**) catches the failure mode that actually occurs (the file is a different
shape than promised), then casts. That cast is the only one in `src/domain/`, documented at
the call site. On a live per-message API this inverts — you validate every message — and the
comment says so.

**LTTB, not nth-point sampling — but honest about the win.** With a median of ~250
events/battery against a 600-point budget, **LTTB is a pass-through on this dataset**: it
never fires. So it is the *bound*, not the *win* — it is what makes "never render 25k points"
enforceable rather than aspirational, and it fires the moment a window widens or this becomes
a live feed. Where it earns its keep is preserving extrema: `downsample.test.ts` shows a
spike at index 501 that nth-point sampling provably drops and LTTB keeps — which matters
because the whole reason to look at a *temperature* chart is to find the thermal excursion.
The real perf wins here are virtualization and index-once, not downsampling.

**Context (dataset) *and* Zustand (UI state), deliberately two.** The Context holds the
immutable 25k-event bundle and its derived index/snapshots/physics, computed once. Zustand
holds ephemeral UI state — search text, sort, filters — which changes on every keystroke.
Separating them means a keystroke re-renders the table without touching the dataset's
consumers. One store for both would re-render the world on every keypress or require selector
gymnastics to avoid it.

**Relative windows anchor to the dataset's newest timestamp, not `Date.now()`.** The data is
historical; a `Date.now()`-relative "last 24h" renders four empty charts and looks broken.
`resolveRange()` takes the anchor explicitly and is unit-tested.

## Performance

- **Virtualization** — `@tanstack/react-virtual` over real `<table>` semantics (a translated
  `<tbody>` with spacer rows, not a div grid). ~a viewport of rows in the DOM whether the
  table holds 100 or 25,000; `aria-sort`, keyboard nav, and row/column context come for free.
- **Index once** — timestamps are parsed to epoch ms at load and grouped per battery into a
  `Map` once. Re-parsing 25k ISO strings on every filter pass is the easiest mistake here.
- **Downsample before Recharts** — every series passes through LTTB to ≤ 600 points before a
  chart sees it; `TrendChart` cannot aggregate, it only draws. Asserted per battery in the
  integration test.
- **Memoization on the exact filter tuple** — derived data is `useMemo`'d on precisely the
  inputs that can change it. No `?? []` ever feeds a memo dependency: a fresh `[]` per render
  changes identity and silently invalidates every memo below it, so a module-level `NO_EVENTS`
  constant is used instead.
- **Debounce the value, not the input** — search filtering is debounced 200 ms; the input
  stays controlled and instant.
- **Chunk splitting** — Recharts + d3 (~⅔ of the bundle) are split from vendor and app code,
  so a deploy invalidates ~114 kB of app JS (32 kB gzip), not the whole ~700 kB.

## Accessibility

Risk is never colour alone: a flagged battery gets a coloured left rule, a ⚠ glyph, **and**
text naming the reason. `StatusBadge` and `IntegrityCheck` pair colour with a glyph and a
label. `HealthIndicator` is a `role="meter"` with a spoken band label. Sortable headers are
focusable buttons exposing `aria-sort`; rows are keyboard-activatable (Enter/Space) with
visible focus rings. `prefers-reduced-motion` is respected.

## Testing

73 tests, priority-ordered. The domain is covered exhaustively, including the cases that are
easy to get silently wrong: Pearson on known values and zero-variance (no divide-by-zero); a
synthetic *coherent* cell passing every physics check and an *incoherent* one failing the
right ones; EFC on a known SoC path with `isUpperBound` set when charging regresses; thermal
acceleration = 1.0 at 25 °C and 2.0 at 35 °C; `fitDegradation` recovering a planted slope at
R² ≈ 1 and returning `significant: false` on noise; LTTB extrema preservation and non-uniform
x-spacing; histogram edges (a perfect 100 lands in the last bin); inclusive filter boundaries;
sample validation deliberately ignoring record 101. The **integration test renders both pages
against the real `public/telemetry.json`** and asserts the real KPI values, debounced search
narrowing, the not-found state, and the ≤600-point budget for every battery.

`ResizeObserver` is stubbed in the test setup to report a fixed viewport, or Recharts renders
nothing under jsdom and every chart assertion fails misleadingly.

## What I'd build next at Coulomb

**A physics gate on ingested customer telemetry, run at upload time.** The same
`runPhysicsChecks` / `integritySummary` that power the Data Integrity panel here would run
server-side the moment a manufacturer, fleet, or OEM uploads a batch — before any model
touches it. Incoherent telemetry (voltage decoupled from SoC, SoH that doesn't age, SoC that
falls under charge) would be **flagged or blocked at the door**, with the same per-check
consequence attached, so a degradation model is never fitted to numbers that can't support
one. A degradation slope fitted to incoherent data is confident nonsense, and confident
nonsense about a battery's remaining life is worse than no answer. The domain layer is already
pure and React-free, so this is a lift-and-shift into an ingest worker — the checks don't
change, only where they run.

## What I'd do next (engineering)

- **Real-time**: swap the static fetch for a WebSocket, append into the per-battery index,
  and re-run only the affected battery's aggregates. **The domain layer needs zero changes.**
- **Worker offload** past ~250k rows, per the measurement above.
- **URL as state** — the filter tuple belongs in the query string so a view is shareable.
- **Playwright e2e**: fleet → search → row click → detail → range change → status filter.
