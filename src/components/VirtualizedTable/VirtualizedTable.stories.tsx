import type { Meta, StoryObj } from "@storybook/react";
import { VirtualizedTable, type Column } from "./VirtualizedTable";

interface Row {
  id: string;
  battery: string;
  soh: number;
  temp: number;
}

const columns: Column<Row>[] = [
  { key: "battery", header: "Battery", sortable: true, render: (r) => r.battery },
  { key: "soh", header: "SoH", sortable: true, align: "right", render: (r) => `${r.soh.toFixed(1)}%` },
  { key: "temp", header: "Temp", sortable: true, align: "right", render: (r) => `${r.temp.toFixed(1)}°C` },
];

const makeRows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `BAT-${String(i + 1).padStart(3, "0")}`,
    battery: `BAT-${String(i + 1).padStart(3, "0")}`,
    soh: 80 + ((i * 7) % 20),
    temp: 25 + ((i * 3) % 20),
  }));

const meta: Meta<typeof VirtualizedTable<Row>> = {
  title: "Components/VirtualizedTable",
  component: VirtualizedTable,
};
export default meta;
type Story = StoryObj<typeof VirtualizedTable<Row>>;

export const Default: Story = {
  args: {
    rows: makeRows(12),
    columns,
    rowKey: (r) => r.id,
    ariaLabel: "Batteries",
    sortKey: "soh",
    sortDir: "desc",
    onSort: () => {},
    onRowClick: () => {},
  },
};

export const Virtualized5000: Story = {
  args: { ...Default.args, rows: makeRows(5000) },
};

export const Empty: Story = {
  args: {
    ...Default.args,
    rows: [],
    emptyTitle: "No batteries match “BAT-999”",
    emptyMessage: "Clear the search to see the full fleet.",
  },
};
