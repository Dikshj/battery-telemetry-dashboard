import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { fetchTelemetry } from "../domain/parse";
import { buildBatteryIndex } from "../domain/indexes";
import { buildSnapshots, type BatterySnapshot } from "../domain/aggregate";
import { runPhysicsChecks, type PhysicsCheck } from "../domain/physics";
import type { IndexedEvent, TelemetryEvent } from "../domain/types";

/** All data derived once at load, so no consumer recomputes an aggregation. */
export interface DataBundle {
  events: IndexedEvent[];
  index: Map<string, IndexedEvent[]>;
  snapshots: BatterySnapshot[];
  physics: PhysicsCheck[];
  /** Newest timestamp in the dataset — the anchor for relative time windows. */
  maxTimestamp: number;
}

export type DataStatus = "loading" | "ready" | "error";

interface DataContextValue {
  status: DataStatus;
  data: DataBundle | null;
  error: Error | null;
  retry: () => void;
}

export type TelemetryLoader = (signal?: AbortSignal) => Promise<TelemetryEvent[]>;

const DataContext = createContext<DataContextValue | null>(null);

const defaultLoader: TelemetryLoader = (signal) =>
  fetchTelemetry(`${import.meta.env.BASE_URL}telemetry.json`, signal);

function buildBundle(events: TelemetryEvent[]): DataBundle {
  const index = buildBatteryIndex(events);
  const indexed: IndexedEvent[] = [];
  let maxTimestamp = 0;
  for (const group of index.values()) {
    for (const e of group) {
      indexed.push(e);
      if (e.t > maxTimestamp) maxTimestamp = e.t;
    }
  }
  return {
    events: indexed,
    index,
    snapshots: buildSnapshots(index),
    physics: runPhysicsChecks(indexed),
    maxTimestamp,
  };
}

type State =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: DataBundle; error: null }
  | { status: "error"; data: null; error: Error };

type Action =
  | { type: "loading" }
  | { type: "ready"; data: DataBundle }
  | { type: "error"; error: Error };

function reducer(_state: State, action: Action): State {
  switch (action.type) {
    case "loading":
      return { status: "loading", data: null, error: null };
    case "ready":
      return { status: "ready", data: action.data, error: null };
    case "error":
      return { status: "error", data: null, error: action.error };
  }
}

export interface DataProviderProps {
  children: ReactNode;
  /** Injectable for stories and tests: ready / loading / fetch-failed loaders. */
  loader?: TelemetryLoader;
}

/**
 * Loads the telemetry once, derives the index/snapshots/physics bundle, and
 * exposes { status, data, error, retry }. The loader is a prop so stories and
 * tests can inject ready/loading/failing behaviour without any network mocking.
 */
export function DataProvider({ children, loader = defaultLoader }: DataProviderProps) {
  const [state, dispatch] = useReducer(reducer, { status: "loading", data: null, error: null });
  const [attempt, retry] = useReducer((n: number) => n + 1, 0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    dispatch({ type: "loading" });
    loaderRef.current(controller.signal).then(
      (events) => {
        if (!active) return;
        try {
          dispatch({ type: "ready", data: buildBundle(events) });
        } catch (err) {
          dispatch({ type: "error", error: err instanceof Error ? err : new Error(String(err)) });
        }
      },
      (err: unknown) => {
        if (!active || controller.signal.aborted) return;
        dispatch({ type: "error", error: err instanceof Error ? err : new Error(String(err)) });
      },
    );
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const value = useMemo<DataContextValue>(
    () => ({ status: state.status, data: state.data, error: state.error, retry }),
    [state],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (ctx === null) throw new Error("useData must be used within a DataProvider");
  return ctx;
}
