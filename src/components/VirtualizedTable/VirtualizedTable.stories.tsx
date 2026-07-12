import type { Meta, StoryObj } from "@storybook/react";
import { VirtualizedTable } from "./VirtualizedTable";
import type { ColumnDef } from "./VirtualizedTable";
import { StatusBadge } from "../StatusBadge/StatusBadge";
import { mockIndexed } from "../../stories/mock";
import type { IndexedEvent } from "../../domain/types";

const columns: ColumnDef<IndexedEvent>[] = [
  {
    id: "timestamp",
    header: "Timestamp",
    width: "200px",
    cell: (e) => <span className="num">{new Date(e.ts).toISOString().slice(0, 19)}</span>,
  },
  { id: "status", header: "Status", width: "140px", cell: (e) => <StatusBadge status={e.status} /> },
  { id: "voltage", header: "Voltage", numeric: true, cell: (e) => e.metrics.voltage.toFixed(3) },
  { id: "temp", header: "Temp", numeric: true, cell: (e) => e.metrics.temperature.toFixed(1) },
  { id: "soc", header: "SoC", numeric: true, cell: (e) => e.metrics.state_of_charge.toFixed(1) },
];

const meta: Meta<typeof VirtualizedTable<IndexedEvent>> = {
  title: "Components/VirtualizedTable",
  component: VirtualizedTable,
};
export default meta;
type Story = StoryObj<typeof VirtualizedTable<IndexedEvent>>;

/** ~4,800 rows here; the DOM holds about twenty. Scroll it. */
export const Default: Story = {
  args: { rows: mockIndexed, columns, rowKey: (e: IndexedEvent) => e.id, height: 420 },
};

export const Empty: Story = {
  args: { rows: [], columns, rowKey: (e: IndexedEvent) => e.id },
};

export const Sorted: Story = {
  args: {
    rows: mockIndexed.slice(0, 200),
    columns: columns.map((c) => ({ ...c, sortable: true })),
    rowKey: (e: IndexedEvent) => e.id,
    sortBy: "temp",
    sortDirection: "desc",
    onSort: () => undefined,
    height: 420,
  },
};

export const FlaggedRows: Story = {
  args: {
    rows: mockIndexed.slice(0, 300),
    columns,
    rowKey: (e: IndexedEvent) => e.id,
    rowClassName: (e: IndexedEvent) => (e.metrics.temperature > 40 ? "flagged" : undefined),
    height: 420,
  },
};
