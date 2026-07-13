import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { DataProvider, type TelemetryLoader } from "../state/dataContext";
import { routes } from "../router";
import { parseTelemetry } from "../domain/parse";
import { buildBatteryIndex } from "../domain/indexes";
import { buildSeries } from "./battery/selectors";
import type { TelemetryEvent } from "../domain/types";

// Integration tests run against the REAL public/telemetry.json, not a fixture.
let realEvents: TelemetryEvent[];

beforeAll(() => {
  const file = resolve(__dirname, "..", "..", "public", "telemetry.json");
  realEvents = parseTelemetry(JSON.parse(readFileSync(file, "utf8")));
});

const diskLoader: TelemetryLoader = () => Promise.resolve(realEvents);

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <DataProvider loader={diskLoader}>
      <RouterProvider router={router} />
    </DataProvider>,
  );
}

describe("integration against the real telemetry.json", () => {
  it("renders the fleet overview with the real battery count and KPIs", async () => {
    renderAt("/");
    await waitFor(() => expect(screen.getByText("Needs attention")).toBeInTheDocument());
    // 100 distinct batteries in the dataset
    const batteriesCard = screen.getByText("Batteries").closest(".metric-card");
    expect(batteriesCard).not.toBeNull();
    expect(within(batteriesCard as HTMLElement).getByText("100")).toBeInTheDocument();
    // full fleet listed in the table toolbar count
    expect(screen.getByText(/100 of 100 batteries/)).toBeInTheDocument();
  });

  it("narrows the fleet table as the debounced search applies", async () => {
    renderAt("/");
    await waitFor(() => expect(screen.getByText(/100 of 100 batteries/)).toBeInTheDocument());
    const search = screen.getByLabelText(/search batteries/i);
    await userEvent.type(search, "BAT-001");
    // debounced (200ms) — wait for the narrowed count
    await waitFor(() => expect(screen.getByText(/1 of 100 batteries/)).toBeInTheDocument(), {
      timeout: 2000,
    });
  });

  it("renders the detail page charts and cards for a real battery", async () => {
    renderAt("/battery/BAT-001");
    await waitFor(() => expect(screen.getByText("Trends")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "BAT-001" })).toBeInTheDocument();
    expect(screen.getByText("Equivalent full cycles")).toBeInTheDocument();
    // SoH is flat noise in this data -> degradation declines to draw a trend
    expect(screen.getByText(/No measurable trend/)).toBeInTheDocument();
  });

  it("shows a not-found state for an unknown battery id", async () => {
    renderAt("/battery/does-not-exist");
    await waitFor(() =>
      expect(screen.getByText(/Battery .*does-not-exist.* not found/)).toBeInTheDocument(),
    );
  });

  it("reports the OCV (voltage↔SoC) check as implausible in the Data Integrity panel", async () => {
    renderAt("/");
    await waitFor(() => expect(screen.getByText("Data integrity")).toBeInTheDocument());
    const ocvLaw = screen.getByText(/Open-circuit voltage rises/);
    const card = ocvLaw.closest(".integrity");
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText("Implausible")).toBeInTheDocument();
  });

  it("renders 5 batteries in Needs Attention", async () => {
    const { container } = renderAt("/");
    await waitFor(() => expect(screen.getByText("Needs attention")).toBeInTheDocument());
    expect(container.querySelectorAll(".attn-item")).toHaveLength(5);
  });

  it("never hands any chart more than 600 points, for EVERY battery", () => {
    const index = buildBatteryIndex(realEvents);
    const anchor = Math.max(...realEvents.map((e) => Date.parse(e.timestamp)));
    for (const [, events] of index) {
      const series = buildSeries(events, "all", anchor);
      expect(series.temperature.length).toBeLessThanOrEqual(600);
      expect(series.voltage.length).toBeLessThanOrEqual(600);
      expect(series.soc.length).toBeLessThanOrEqual(600);
      expect(series.soh.length).toBeLessThanOrEqual(600);
    }
  });
});
