import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataProvider, useData, type TelemetryLoader } from "./dataContext";
import type { TelemetryEvent } from "../domain/types";

const sample: TelemetryEvent[] = [
  {
    id: "evt-000001",
    battery_id: "BAT-001",
    timestamp: "2024-01-01T00:00:00Z",
    metrics: { voltage: 3.7, current: 5, temperature: 30, state_of_charge: 50, state_of_health: 90 },
    status: "charging",
  },
];

function Probe() {
  const { status, data, error, retry } = useData();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="count">{data?.snapshots.length ?? 0}</span>
      <span data-testid="error">{error?.message ?? ""}</span>
      <button onClick={retry}>retry</button>
    </div>
  );
}

describe("DataProvider", () => {
  it("transitions loading -> ready and derives the bundle", async () => {
    const loader: TelemetryLoader = () => Promise.resolve(sample);
    render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("ready"));
    expect(screen.getByTestId("count").textContent).toBe("1");
  });

  it("surfaces an error when the loader rejects", async () => {
    const loader: TelemetryLoader = () => Promise.reject(new Error("boom"));
    render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("error"));
    expect(screen.getByTestId("error").textContent).toBe("boom");
  });

  it("re-runs the loader on retry", async () => {
    let calls = 0;
    const loader: TelemetryLoader = () => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error("boom")) : Promise.resolve(sample);
    };
    render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("error"));
    await userEvent.click(screen.getByText("retry"));
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("ready"));
    expect(calls).toBe(2);
  });

  it("aborts the in-flight request on unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    const loader: TelemetryLoader = (signal) => {
      capturedSignal = signal;
      return new Promise(() => {}); // never resolves
    };
    const { unmount } = render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(capturedSignal).toBeDefined());
    expect(capturedSignal?.aborted).toBe(false);
    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
