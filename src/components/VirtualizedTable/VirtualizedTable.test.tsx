import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VirtualizedTable, type Column } from "./VirtualizedTable";

interface Row {
  id: string;
  name: string;
  score: number;
}

const rows: Row[] = [
  { id: "a", name: "Alpha", score: 10 },
  { id: "b", name: "Bravo", score: 20 },
  { id: "c", name: "Charlie", score: 30 },
];

const columns: Column<Row>[] = [
  { key: "name", header: "Name", sortable: true, render: (r) => r.name },
  { key: "score", header: "Score", sortable: true, align: "right", render: (r) => r.score },
];

describe("VirtualizedTable", () => {
  it("renders rows honouring the column config", () => {
    render(<VirtualizedTable rows={rows} columns={columns} rowKey={(r) => r.id} ariaLabel="test" />);
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Charlie")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Name/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Score/ })).toBeInTheDocument();
  });

  it("exposes aria-sort on the active sortable header", () => {
    render(
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="test"
        sortKey="score"
        sortDir="desc"
        onSort={() => {}}
      />,
    );
    expect(screen.getByRole("columnheader", { name: /Score/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "none");
  });

  it("calls onSort when a sortable header is activated", async () => {
    const onSort = vi.fn();
    render(
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="test"
        onSort={onSort}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Name/ }));
    expect(onSort).toHaveBeenCalledWith("name");
  });

  it("fires onRowClick via keyboard (Enter) on a focused row", async () => {
    const onRowClick = vi.fn();
    render(
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="test"
        onRowClick={onRowClick}
      />,
    );
    const cell = screen.getByText("Bravo");
    const row = cell.closest("tr");
    row?.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);
  });

  it("renders an empty state when there are no rows", () => {
    render(
      <VirtualizedTable
        rows={[]}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="test"
        emptyTitle="No batteries match"
      />,
    );
    expect(screen.getByText("No batteries match")).toBeInTheDocument();
  });
});
