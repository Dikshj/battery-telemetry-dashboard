import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import { DataProvider, type TelemetryLoader } from "../../state/dataContext";
import type { TelemetryEvent, BatteryStatus } from "../../domain/types";
import { FleetOverviewPage } from "./FleetOverviewPage";

// A small synthetic fleet for the story — same incoherent shape as the real
// dataset, so the Data Integrity panel and Needs Attention both light up.
function mockFleet(): TelemetryEvent[] {
  const events: TelemetryEvent[] = [];
  const rng = (seed: number) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const r = rng(42);
  const base = Date.UTC(2024, 0, 1);
  let n = 0;
  for (let b = 1; b <= 24; b++) {
    const id = `BAT-${String(b).padStart(3, "0")}`;
    for (let k = 0; k < 40; k++) {
      const status: BatteryStatus = r() < 0.5 ? "charging" : "discharging";
      const current = status === "charging" ? r() * 15 : -r() * 15;
      events.push({
        id: `evt-${String(++n).padStart(6, "0")}`,
        battery_id: id,
        timestamp: new Date(base + k * 3600_000 + b * 1000).toISOString(),
        metrics: {
          voltage: 3.2 + r(),
          current: Number(current.toFixed(2)),
          temperature: Number((22 + r() * 22).toFixed(2)),
          state_of_charge: Number((r() * 100).toFixed(2)),
          state_of_health: Number((80 + r() * 20).toFixed(2)),
        },
        status,
      });
    }
  }
  return events;
}

const readyLoader: TelemetryLoader = () => Promise.resolve(mockFleet());
const loadingLoader: TelemetryLoader = () => new Promise(() => {});
const failLoader: TelemetryLoader = () => Promise.reject(new Error("Failed to load telemetry (503)."));

const meta: Meta = {
  title: "Features/FleetOverview",
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj;

const withProvider = (loader: TelemetryLoader) => (
  <MemoryRouter>
    <DataProvider loader={loader}>
      <div className="app-shell">
        <FleetOverviewPage />
      </div>
    </DataProvider>
  </MemoryRouter>
);

export const Ready: Story = { render: () => withProvider(readyLoader) };
export const Loading: Story = { render: () => withProvider(loadingLoader) };
export const FetchFailed: Story = { render: () => withProvider(failLoader) };
