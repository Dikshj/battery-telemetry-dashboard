import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { fetchTelemetry } from "../domain/parse";
import { buildBatteryIndex, datasetTimeRange } from "../domain/indexes";
import type { BatteryIndex } from "../domain/indexes";
import { buildSnapshots } from "../domain/aggregate";
import { runPhysicsChecks } from "../domain/physics";
import type { PhysicsCheck } from "../domain/physics";
import type { BatterySnapshot, IndexedEvent, TimeRange } from "../domain/types";

export interface TelemetryDataset {
  events: readonly IndexedEvent[];
  index: BatteryIndex;
  snapshots: readonly BatterySnapshot[];
  range: TimeRange | null;
  /** Telemetry-integrity checks, computed once against cell physics. */
  physics: readonly PhysicsCheck[];
}

export type DataState =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: TelemetryDataset; error: null }
  | { status: "error"; data: null; error: Error };

interface DataContextValue {
  state: DataState;
  retry: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  children,
  loader = fetchTelemetry,
}: {
  children: ReactNode;
  loader?: (url?: string, signal?: AbortSignal) => Promise<IndexedEvent[]>;
}) {
  const [state, setState] = useState<DataState>({ status: "loading", data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setState({ status: "loading", data: null, error: null });

    loader(undefined, controller.signal)
      .then((events) => {
        if (cancelled) return;
        // Index once, at load. Every page reads from these derived structures.
        const index = buildBatteryIndex(events);
        setState({
          status: "ready",
          data: {
            events,
            index,
            snapshots: buildSnapshots(index),
            range: datasetTimeRange(events),
            physics: runPhysicsChecks(events),
          },
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted) return;
        setState({
          status: "error",
          data: null,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [loader, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const value = useMemo(() => ({ state, retry }), [state, retry]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const context = useContext(DataContext);
  if (context === null) throw new Error("useData must be used inside <DataProvider>");
  return context;
}
