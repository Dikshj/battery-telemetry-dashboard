import { create } from "zustand";
import type { RelativeRange } from "../domain/filter";
import type { BatteryStatus } from "../domain/types";
import type { SortDirection } from "../components/VirtualizedTable/VirtualizedTable";

/**
 * Ephemeral UI state only. The dataset itself lives in DataContext and never changes.
 * Keeping them apart means a keystroke in the search box re-renders the table but not
 * the 25k-element array's consumers.
 */
interface FilterState {
  search: string;
  fleetSort: string;
  fleetSortDirection: SortDirection;
  eventStatuses: BatteryStatus[];
  range: RelativeRange;

  setSearch: (search: string) => void;
  toggleFleetSort: (columnId: string) => void;
  setEventStatuses: (statuses: BatteryStatus[]) => void;
  setRange: (range: RelativeRange) => void;
  resetDetailFilters: () => void;
}

export const useFilters = create<FilterState>((set) => ({
  search: "",
  fleetSort: "batteryId",
  fleetSortDirection: "asc",
  eventStatuses: [],
  range: "all",

  setSearch: (search) => set({ search }),
  toggleFleetSort: (columnId) =>
    set((state) =>
      state.fleetSort === columnId
        ? { fleetSortDirection: state.fleetSortDirection === "asc" ? "desc" : "asc" }
        : { fleetSort: columnId, fleetSortDirection: "asc" },
    ),
  setEventStatuses: (eventStatuses) => set({ eventStatuses }),
  setRange: (range) => set({ range }),
  resetDetailFilters: () => set({ eventStatuses: [], range: "all" }),
}));
