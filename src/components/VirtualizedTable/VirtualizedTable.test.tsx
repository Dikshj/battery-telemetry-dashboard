import { describe, expect, it, vi, beforeAll } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VirtualizedTable } from "./VirtualizedTable";
import type { ColumnDef } from "./VirtualizedTable";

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

const columns: ColumnDef<Row>[] = [
  { id: "name", header: "Name", cell: (r) => r.name, sortable: true },
  { id: "score", header: "Score", cell: (r) => r.score, numeric: true, sortable: true },
];

// jsdom gives every element a height of 0, which would make the virtualizer render
// nothing. Stub the measurement so the virtualizer believes it has a viewport.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800, x: 0, y: 0 }),
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: 600 });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, value: 800 });
});

describe("VirtualizedTable", () => {
  it("renders one row per record", () => {
    render(<VirtualizedTable rows={rows} columns={columns} rowKey={(r) => r.id} />);
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Charlie")).toBeInTheDocument();
  });

  it("respects the column config — headers and order", () => {
    render(<VirtualizedTable rows={rows} columns={columns} rowKey={(r) => r.id} />);
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Name", "Score"]);
  });

  it("renders only the columns it is given", () => {
    render(
      <VirtualizedTable
        rows={rows}
        columns={[columns[0] as ColumnDef<Row>]}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getAllByRole("columnheader")).toHaveLength(1);
    expect(screen.queryByText("10")).not.toBeInTheDocument();
  });

  it("shows the empty state instead of an empty grid", () => {
    render(
      <VirtualizedTable
        rows={[]}
        columns={columns}
        rowKey={(r: Row) => r.id}
        emptyTitle="Nothing here"
        emptyDescription="Loosen the filters."
      />,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("exposes sort state via aria-sort and fires onSort", async () => {
    const onSort = vi.fn();
    render(
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        sortBy="score"
        sortDirection="desc"
        onSort={onSort}
      />,
    );
    const scoreHeader = screen.getByRole("columnheader", { name: /score/i });
    expect(scoreHeader).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader", { name: /name/i })).toHaveAttribute("aria-sort", "none");

    await userEvent.click(scoreHeader);
    expect(onSort).toHaveBeenCalledWith("score");
  });

  it("makes rows clickable and keyboard-activatable", async () => {
    const onRowClick = vi.fn();
    render(
      <VirtualizedTable rows={rows} columns={columns} rowKey={(r) => r.id} onRowClick={onRowClick} />,
    );
    const row = screen.getByText("Bravo").closest("tr");
    if (row === null) throw new Error("row not found");
    await userEvent.click(within(row).getByText("Bravo"));
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);

    row.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it("applies a per-row class from rowClassName", () => {
    render(
      <VirtualizedTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        rowClassName={(r) => (r.score >= 30 ? "flagged" : undefined)}
      />,
    );
    const flagged = screen.getByText("Charlie").closest("tr");
    expect(flagged).toHaveClass("flagged");
    expect(screen.getByText("Alpha").closest("tr")).not.toHaveClass("flagged");
  });
});
