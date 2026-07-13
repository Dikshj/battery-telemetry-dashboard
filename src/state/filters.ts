import { create } from "zustand";
import type { BatteryStatus } from "../domain/types";
import type { RangeKey } from "../domain/timeRange";

export type FleetSortKey =
  | "batteryId"
  | "soh"
  | "soc"
  | "temperature"
  | "voltage"
  | "status"
  | "eventCount"
  | "lastSeen"
  | "risk";

export type SortDir = "asc" | "desc";
export type { RangeKey };

interface FiltersState {
  // Fleet overview
  search: string;
  sortKey: FleetSortKey;
  sortDir: SortDir;
  setSearch: (search: string) => void;
  toggleSort: (key: FleetSortKey) => void;

  // Battery detail
  eventStatusFilter: BatteryStatus[];
  detailRange: RangeKey;
  toggleEventStatus: (status: BatteryStatus) => void;
  setDetailRange: (range: RangeKey) => void;

  reset: () => void;
}

const INITIAL = {
  search: "",
  sortKey: "risk" as FleetSortKey,
  sortDir: "desc" as SortDir,
  eventStatusFilter: [] as BatteryStatus[],
  detailRange: "all" as RangeKey,
};

/**
 * Ephemeral UI state only — search text, sort, per-detail filters. The dataset
 * itself lives in the data context, not here, so a keystroke re-renders the
 * table without touching the 25k-event bundle's consumers.
 */
export const useFilters = create<FiltersState>((set) => ({
  ...INITIAL,

  setSearch: (search) => set({ search }),
  toggleSort: (key) =>
    set((state) =>
      state.sortKey === key
        ? { sortDir: state.sortDir === "asc" ? "desc" : "asc" }
        : { sortKey: key, sortDir: key === "batteryId" ? "asc" : "desc" },
    ),

  toggleEventStatus: (status) =>
    set((state) => ({
      eventStatusFilter: state.eventStatusFilter.includes(status)
        ? state.eventStatusFilter.filter((s) => s !== status)
        : [...state.eventStatusFilter, status],
    })),
  setDetailRange: (detailRange) => set({ detailRange }),

  reset: () => set({ ...INITIAL, eventStatusFilter: [] }),
}));
