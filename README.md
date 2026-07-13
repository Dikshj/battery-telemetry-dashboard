# Battery Fleet Telemetry

A dashboard over 25,000 battery telemetry events: a fleet overview and a per-battery drill-down.

```bash
npm install
npm run gen:data        # writes public/telemetry.json (see "Data" below)
npm run inspect         # Step 0: schema + range verification, with timings
npm run dev             # http://localhost:5173
npm test                # vitest, 60 tests
npm run typecheck       # tsc --noEmit
npm run storybook       # http://localhost:6006
npm run build           # typecheck + vite build -> dist/
npm run build-storybook # -> storybook-static/
```

## Deployment

The repository includes a production Netlify configuration in `netlify.toml`: it builds with
`npm run build`, serves `dist/`, and rewrites deep links (for example `/battery/BAT-045`) to the
React app. To publish the mandatory live link, import the GitHub repository in Netlify and deploy
with the default settings. There are no environment variables or secrets to configure.

Every push and pull request is also verified in GitHub Actions by
`.github/workflows/verify.yml`: clean install, lint, tests, production build, and Storybook build.
That means the deployed artifact is not the first time the submission is built.

## Data

### Step 0 — data verification

Run against the real `battery_telemetry.json` (7.28 MB). It **matches the documented schema
exactly** — no missing keys, no nulls, no out-of-range metrics, no unexpected status values.

```
events                 25000
distinct batteries     100
events/battery         min 221 · median 247 · max 282
timestamp range        2023-10-01T00:06:49Z → 2024-01-12T21:22:29Z   (104 days)
globally sorted        true
nulls / missing        0
out-of-range metrics   0
bad status values      0
```

Three properties of this dataset drove real decisions, and are worth stating rather than
discovering in review:

**`idle` is effectively absent.** 11 of 25,000 events (0.04%), and **no battery has `idle` as
its latest status**. So the "Idle" KPI reads 0 and the status breakdown shows an empty bar.
That is the data, not a filter bug. `statusBreakdown()` deliberately always emits all three
statuses including zero counts — a category that silently disappears reads as broken.

**The 24h window is very thin.** Median **2 readings per battery** in the final 24 hours; six
batteries have none at all. A one-point series drawn as a stroke is *invisible*, so `TrendChart`
switches to discrete dots below 60 points. This bug did not exist against evenly-spaced test
data — only the real file surfaced it. Regression test in `TrendChart.test.tsx`.

**LTTB is a pass-through at this scale — and that is the honest claim.** With a median of 247
events per battery against a 600-point budget, downsampling never fires on the current data. It
is not dead weight: it is the guard that keeps the chart bounded, it is what makes the "never
render 25k points" rule enforceable rather than aspirational, and it fires the moment the window
widens, a battery gets chattier, or this becomes a live feed. The perf win claimed below is
virtualization and indexing, **not** downsampling.

One more observation, offered rather than acted on: **state-of-health does not trend.** Per
battery it reads as noise (BAT-001's first readings: 90.6, 94.9, 93.7, 96.7, 97.2, 89.4 …), so
`sohDelta` (last − first) is noise too, and the `SoH < 85` flag effectively fires on whether a
battery's *most recent random draw* happened to be low — 42 of 100 batteries trip the flag. The
spec asks for latest-snapshot flagging and that is what is implemented, but on production
telemetry I would flag on a median of the last N readings so a single outlier reading cannot
page anyone at 3am.

### Step 0b — physics verification (the integrity gate)

Zod confirms the payload has the right *shape*; it cannot confirm the numbers describe a
lithium-ion cell. `src/domain/physics.ts` checks the relationships that must hold in any real
cell (Pearson correlations, implemented and tested in-repo), and the **Data Integrity panel**
on the fleet page surfaces the result. Measured against the real file:

| relationship | physics expects | observed | verdict |
|---|---|---|---|
| voltage ↔ state_of_charge | r ≈ **+0.9** (OCV curve) | **−0.007** | ❌ implausible |
| temperature ↔ \|current\| | r > 0 (Joule heating) | **+0.006** | ⚠️ inconclusive |
| state_of_health ↔ time | r < 0 (irreversible ageing) | **+0.004** | ⚠️ inconclusive |
| current sign ↔ status | r > 0 (sign convention) | **+1.000** | ✅ coherent |
| SoC across charging steps | ≈0% falling | **49.6% falling** | ❌ implausible |

**Only 1 of 5 relationships holds.** Every metric is drawn independently from a uniform range,
with only `current` conditioned on `status` — there is no cell physics in this file. The
consequence is the whole point: a degradation trend fitted to this data would be an artefact, so
`fitDegradation` reports R² and `significant: false`, and the UI prints *"No measurable trend"*
and **draws no trend line.** Equivalent Full Cycles is reported as an **upper bound** (SoC isn't
monotonic under charge), and thermal acceleration is labelled a **rule of thumb**, not a
validated ageing model. This is framed as a product feature: Coulomb ingests telemetry from
customers, and a physics gate that refuses to fit models to incoherent data — rather than
producing confident nonsense about a battery's remaining life — is something the real platform
needs. The same `runPhysicsChecks` would run server-side at ingest.

### Running it

`public/telemetry.json` is the real dataset. `scripts/generate-telemetry.mjs` can regenerate an
equivalent synthetic file (`npm run gen:data`) if you need one without the asset checked in;
`npm run inspect` re-runs the verification above against whichever file is in `public/`.

## Architecture

```
src/domain/      pure TypeScript. zero React imports (ESLint-enforced). all business logic.
src/components/  dumb, prop-driven, generic. every one has stories.
src/features/    page composition. pages call memoized selectors over domain functions.
src/state/       zustand (UI state) + context (the dataset)
```

The rule that drives everything: **components never compute aggregations.** `src/domain/` is
plain functions over plain data, so it's trivially unit-testable, and an ESLint override bans
`react*` imports inside it so that stays true. 46 of the 60 tests live there.

### Decisions, and what I rejected

**No TanStack Query.** There is no server state — one static asset, fetched once, never
refetched, never mutated. Query's cache invalidation, staleness, and retry machinery would all
be dead weight over a file that cannot change. A `<DataProvider>` with an injectable loader
gives the same testing seam (stories and tests pass a mock loader; see
`FleetOverview.stories.tsx`) for ~60 lines. If the data became a live endpoint, this flips.

**No Web Worker — measured, not assumed.** From `npm run inspect`, averaged over 5 runs:

| operation | cost |
|---|---|
| `JSON.parse` (25k events) | **33.2 ms** |
| Zod sample-validate (first 100) | **4.9 ms** |
| Zod full-array parse (all 25k) | **161.8 ms** |

33.2 ms of main-thread blocking, once, behind a loading skeleton, is not worth the
postMessage/structured-clone complexity or the serialization cost of shipping 25k objects
across the worker boundary. The threshold where I'd revisit is roughly **250k rows** (~400 ms,
past the point where the tab feels frozen). That's a one-line change: move `fetchTelemetry` +
`buildBatteryIndex` into a worker and post back the index.

**Sample validation, not full Zod parse.** The table above is the whole argument: a full
`z.array(TelemetryEventSchema).parse()` costs **162 ms — 4.9x the cost of `JSON.parse` itself**,
to re-verify a static asset that is either right or wrong in its entirety. Validating the first
100 records catches the failure mode that actually occurs (the file is a different shape than
promised) and then we cast. The cast is the *only* one in `src/domain/`, and it's documented at
the call site. On a live API this decision inverts and the comment says so.

**LTTB, not nth-point sampling.** This is a *temperature* dashboard — the entire reason to look
at the chart is to find the thermal excursion. Nth-point sampling drops any spike that doesn't
land on a sampled index. `downsample.test.ts` demonstrates it directly: a 1000-point flat series
with one spike at index 501, sampled every 10th point, loses the spike completely; LTTB keeps
it. LTTB picks the point per bucket that forms the largest triangle with the previous kept point
and the next bucket's centroid — i.e. the point carrying the most visual information — so
extrema survive.

**Context *and* Zustand, deliberately.** They hold different things. The Context holds the
immutable 25k-event dataset and its derived indexes, computed once. The Zustand store holds
ephemeral UI state — search text, sort column, status filter, time range — which changes on
every keystroke. Keeping them separate means a keystroke re-renders the table without touching
the dataset's consumers. One store for both would either re-render the world on every keypress,
or require selector gymnastics to avoid it.

**Time ranges anchor to the dataset's newest timestamp, not `Date.now()`.** The data is
historical. A `Date.now()`-relative "last 24h" renders four empty charts and looks like a bug.
`resolveRange()` takes the anchor explicitly and it's unit-tested.

## Performance

- **Virtualization** — `@tanstack/react-virtual` over real `<table>` semantics (translated
  `<tbody>` with spacer rows, not a div grid). ~20 rows in the DOM whether the table holds 500
  rows or 25,000. Keyboard nav, `aria-sort`, and screen-reader row/column context come for free.
- **Downsampling** — every series is passed through LTTB to ≤ 600 points *before* Recharts sees
  it. `TrendChart` cannot aggregate; it only draws what it's handed. See the Step 0 note: on the
  current dataset this is a pass-through, and it is the bound rather than the win.
- **Index once** — timestamps are parsed to epoch ms at load (`IndexedEvent.ts`) and events are
  grouped per battery into a `Map` once. Re-parsing 25k ISO strings on every filter pass is the
  easiest perf mistake available here.
- **Memoization** — derived data is `useMemo`'d on the exact filter tuple that can change it.
- **Debounce** — search is debounced 200 ms, but only the *value used for filtering*. The input
  itself stays controlled and instant; debouncing the input makes typing feel broken.
- **Stable empty references** — `state.data?.snapshots ?? []` allocates a fresh array on every
  render and silently invalidates every `useMemo` beneath it. Both pages use a module-level
  constant instead. ESLint's `exhaustive-deps` caught this; it is exactly the bug that makes
  memoization look present while doing nothing.
- **Chunk splitting** — Recharts and its d3 dependencies are ~2/3 of the bundle and change far
  less often than app code, so they're split out. App JS is 103 kB (28 kB gzipped); a deploy
  invalidates that rather than the whole 690 kB.

## Accessibility

Risk is never encoded in colour alone: a flagged battery gets a coloured left rule, a ⚠ glyph,
*and* text naming the reason ("degraded and over temperature"). `HealthIndicator` carries a
screen-reader band label alongside the number. Sortable headers are focusable, `Enter`/`Space`
activatable, and expose `aria-sort`. Rows are keyboard-activatable. `prefers-reduced-motion` is
respected.

## Testing

60 tests. Domain functions are covered exhaustively, including the cases that are easy to get
silently wrong: LTTB extrema preservation and non-uniform x-spacing, inclusive range boundaries,
empty-fleet KPIs returning `0` rather than `NaN`, histogram bin edges (a perfect 100 must land
in the last bin, not fall off it), timestamp-tie determinism, and the fact that sample validation
*deliberately* ignores record 101.

## What I'd do next

- **Real-time**: swap the static fetch for a WebSocket, append into the per-battery index, and
  re-run only the affected battery's aggregates. The domain layer needs no changes for this.
- **Worker offload** past ~250k rows, per the measurement above.
- **E2E** with Playwright: fleet → search → row click → detail → range change → table filter.
- **URL as state** — the filter tuple belongs in the query string so a view is shareable.
- Column virtualization if the event table ever grows past ~15 columns.
