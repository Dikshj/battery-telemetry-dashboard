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

## Data

### Step 0 — schema verification

The assessment's `battery_telemetry.json` (7.28 MB) was checked against the documented schema
and **matches it exactly**: `id`, `battery_id`, ISO-8601 `timestamp`, the five nested `metrics`,
and a `status` in `charging | discharging | idle`. No type deviations, no extra fields. Observed
characteristics: **100 batteries** (`BAT-001` … `BAT-100`), epoch **2023-10-01**, events
interleaved across batteries at roughly 5–7 minute intervals, 2 dp on voltage/current and 1 dp
on temperature/SoC/SoH. SoH runs roughly 81–97, so a meaningful fraction of the fleet sits below
the 85% flag threshold — the flagging is load-bearing, not decorative.

### Running it

`public/telemetry.json` is currently a **deterministic synthetic stand-in** produced by
`scripts/generate-telemetry.mjs`, generated to the same shape and the same parameters as the
real file (100 batteries, 25,000 events, 2023-10-01 epoch, matching precision and ranges) so the
app can be developed and demoed without the asset checked in.

**To use the real data: download `battery_telemetry.json` and save it as
`public/telemetry.json`.** Nothing else changes — the app reads whatever is at
`${BASE_URL}telemetry.json`, and the Zod sample validation will reject it loudly if it isn't
what we expect.

`npm run inspect` is the Step 0 verification, and works against either file:

```
events                 25000
distinct batteries     100
events/battery         min 217 · median 249 · max 293
timestamp range        2023-10-01T00:02:11Z → 2024-01-13T03:53:09Z
globally sorted        false          ← events arrive interleaved; we sort per battery at load
nulls / missing        0
out-of-range metrics   0
bad status values      0
```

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
| `JSON.parse` (25k events) | **38.4 ms** |
| Zod sample-validate (first 100) | **7.5 ms** |
| Zod full-array parse (all 25k) | **216.2 ms** |

38.4 ms of main-thread blocking, once, behind a loading skeleton, is not worth the
postMessage/structured-clone complexity or the serialization cost of shipping 25k objects
across the worker boundary. The threshold where I'd revisit is roughly **250k rows** (~400 ms,
past the point where the tab feels frozen). That's a one-line change: move `fetchTelemetry` +
`buildBatteryIndex` into a worker and post back the index.

**Sample validation, not full Zod parse.** The table above is the whole argument: a full
`z.array(TelemetryEventSchema).parse()` costs **216 ms — 5.6x the cost of `JSON.parse` itself**,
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
  it. `TrendChart` cannot aggregate; it only draws what it's handed.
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
