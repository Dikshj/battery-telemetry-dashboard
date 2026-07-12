import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataProvider, useData } from "./dataContext";
import type { IndexedEvent } from "../domain/types";
import { indexTimestamps } from "../domain/parse";
import { makeEvent } from "../domain/__fixtures__/events";

const events: IndexedEvent[] = [
  makeEvent({ hour: 2, battery_id: "BAT-001" }),
  makeEvent({ hour: 0, battery_id: "BAT-001" }),
  makeEvent({ hour: 1, battery_id: "BAT-002" }),
];

function Probe() {
  const { state, retry } = useData();
  if (state.status === "loading") return <p>loading</p>;
  if (state.status === "error") {
    return (
      <div>
        <p>error: {state.error.message}</p>
        <button type="button" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div>
      <p>batteries: {state.data.index.size}</p>
      <p>snapshots: {state.data.snapshots.length}</p>
      <p>events: {state.data.events.length}</p>
      <p>first: {state.data.index.get("BAT-001")?.[0]?.ts}</p>
    </div>
  );
}

describe("DataProvider", () => {
  it("indexes and snapshots the dataset once the load resolves", async () => {
    render(
      <DataProvider loader={() => Promise.resolve(events)}>
        <Probe />
      </DataProvider>,
    );

    expect(screen.getByText("loading")).toBeInTheDocument();

    await waitFor(() => expect(screen.getByText("batteries: 2")).toBeInTheDocument());
    expect(screen.getByText("snapshots: 2")).toBeInTheDocument();
    expect(screen.getByText("events: 3")).toBeInTheDocument();
    // the index sorts each battery ascending, so BAT-001's first event is hour 0
    expect(screen.getByText(`first: ${makeEvent({ hour: 0 }).ts}`)).toBeInTheDocument();
  });

  it("surfaces a load failure as an error state", async () => {
    render(
      <DataProvider loader={() => Promise.reject(new Error("HTTP 503"))}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByText(/HTTP 503/)).toBeInTheDocument());
  });

  it("re-runs the loader when retry is pressed", async () => {
    const loader = vi
      .fn<(url?: string, signal?: AbortSignal) => Promise<IndexedEvent[]>>()
      .mockRejectedValueOnce(new Error("HTTP 503"))
      .mockResolvedValueOnce(events);

    render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );

    await waitFor(() => expect(screen.getByText(/HTTP 503/)).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => expect(screen.getByText("batteries: 2")).toBeInTheDocument());
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("passes an AbortSignal and aborts it on unmount", async () => {
    let signal: AbortSignal | undefined;
    const loader = (_url?: string, incoming?: AbortSignal) => {
      signal = incoming;
      return new Promise<IndexedEvent[]>(() => undefined); // never settles
    };

    const { unmount } = render(
      <DataProvider loader={loader}>
        <Probe />
      </DataProvider>,
    );

    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("validates and indexes a raw payload end to end", async () => {
    const raw = indexTimestamps([
      {
        id: "evt-1",
        battery_id: "BAT-777",
        timestamp: "2025-01-01T00:00:00.000Z",
        metrics: {
          voltage: 3.7,
          current: 1,
          temperature: 30,
          state_of_charge: 50,
          state_of_health: 90,
        },
        status: "idle",
      },
    ]);

    render(
      <DataProvider loader={() => Promise.resolve(raw)}>
        <Probe />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByText("batteries: 1")).toBeInTheDocument());
  });
});

describe("useData", () => {
  it("throws a useful error when used outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/inside <DataProvider>/);
    spy.mockRestore();
  });
});
