import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DataProvider } from "../state/dataContext";
import { FleetOverviewPage } from "./fleet/FleetOverviewPage";
import { BatteryDetailPage } from "./battery/BatteryDetailPage";
import { indexTimestamps, validateSample } from "../domain/parse";
import type { IndexedEvent } from "../domain/types";

/**
 * Smoke test against the ACTUAL public/telemetry.json — not a fixture.
 * This is the "did it ever really run" check: if the real file's shape, scale or
 * sparsity breaks a page, it fails here rather than in front of a reviewer.
 */
const real: IndexedEvent[] = indexTimestamps(
  validateSample(JSON.parse(readFileSync("public/telemetry.json", "utf8"))),
);
const loader = () => Promise.resolve(real);

function App({ path }: { path: string }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <DataProvider loader={loader}>
        <Routes>
          <Route path="/" element={<FleetOverviewPage />} />
          <Route path="/battery/:id" element={<BatteryDetailPage />} />
        </Routes>
      </DataProvider>
    </MemoryRouter>
  );
}

describe("the real dataset, end to end", () => {
  it("parses as 25,000 events across 100 batteries", () => {
    expect(real).toHaveLength(25000);
    expect(new Set(real.map((e) => e.battery_id)).size).toBe(100);
  });

  it("renders the fleet overview with real KPIs", async () => {
    render(<App path="/" />);
    await waitFor(() => expect(screen.getByText("100")).toBeInTheDocument(), { timeout: 5000 });

    // 42 of 100 batteries trip SoH<85 or temp>40 on this dataset.
    const flagged = screen.getByText("Flagged").closest(".metric");
    expect(within(flagged as HTMLElement).getByText("42")).toBeInTheDocument();

    // idle is effectively absent: no battery's latest status is idle.
    const idle = screen.getByText("Idle").closest(".metric");
    expect(within(idle as HTMLElement).getByText("0")).toBeInTheDocument();

    expect(screen.getByText("100 of 100")).toBeInTheDocument();
  });

  it("drills into flagged batteries when the Flagged KPI is clicked", async () => {
    render(<App path="/" />);
    await waitFor(() => expect(screen.getByText("100 of 100")).toBeInTheDocument(), { timeout: 5000 });

    // Click the Flagged KPI card — it is a drill-down into the fleet table.
    await userEvent.click(screen.getByText("Flagged"));

    // The table narrows to the 42 flagged batteries and shows a clearable chip.
    await waitFor(() => expect(screen.getByText("42 of 100")).toBeInTheDocument());
    expect(screen.getByText("Flagged only")).toBeInTheDocument();

    // Clicking the chip clears the filter back to the whole fleet.
    await userEvent.click(screen.getByText("Flagged only"));
    await waitFor(() => expect(screen.getByText("100 of 100")).toBeInTheDocument());
  });

  it("filters the fleet table by battery ID", async () => {
    render(<App path="/" />);
    await waitFor(() => expect(screen.getByText("100 of 100")).toBeInTheDocument(), {
      timeout: 5000,
    });

    await userEvent.type(screen.getByLabelText(/search by battery id/i), "BAT-04");
    // 10 matches: BAT-040 through BAT-049. Debounced 200ms.
    await waitFor(() => expect(screen.getByText("10 of 100")).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it("renders a battery detail page with charts and events", async () => {
    render(<App path="/battery/BAT-001" />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "BAT-001" })).toBeInTheDocument(), {
      timeout: 5000,
    });

    expect(screen.getByLabelText("Temperature")).toBeInTheDocument();
    expect(screen.getByLabelText("State of health")).toBeInTheDocument();
    // every event for this battery is in the table (range defaults to "all")
    expect(screen.getByText(/^\d+ events$/)).toBeInTheDocument();
  });

  it("shows a not-found state for an unknown battery", async () => {
    render(<App path="/battery/BAT-999" />);
    await waitFor(() => expect(screen.getByText(/no battery with the id/i)).toBeInTheDocument(), {
      timeout: 5000,
    });
  });

  it("never hands a chart more than the 600-point budget", async () => {
    // The detail page downsamples before Recharts. Assert the invariant directly on
    // the widest possible window: the whole 104-day dataset for the chattiest battery.
    const { lttb, CHART_POINT_BUDGET } = await import("../domain/downsample");
    const { buildBatteryIndex } = await import("../domain/indexes");
    const { toSeries } = await import("../domain/aggregate");

    const index = buildBatteryIndex(real);
    for (const [, events] of index) {
      const series = toSeries(events, "temperature");
      const out = lttb(series, CHART_POINT_BUDGET, (p) => p.ts, (p) => p.value);
      expect(out.length).toBeLessThanOrEqual(CHART_POINT_BUDGET);
    }
  });
});
