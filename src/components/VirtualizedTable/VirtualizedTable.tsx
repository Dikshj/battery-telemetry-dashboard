import { useRef } from "react";
import type { ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { EmptyState } from "../EmptyState/EmptyState";

export type SortDirection = "asc" | "desc";

export interface ColumnDef<T> {
  id: string;
  header: string;
  /** Rendered cell. Kept as a render prop so the table stays domain-agnostic. */
  cell: (row: T) => ReactNode;
  width?: string;
  numeric?: boolean;
  sortable?: boolean;
}

export interface VirtualizedTableProps<T> {
  rows: readonly T[];
  columns: readonly ColumnDef<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  sortBy?: string;
  sortDirection?: SortDirection;
  onSort?: (columnId: string) => void;
  height?: number;
  rowHeight?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  caption?: string;
}

const ARIA_SORT: Record<SortDirection, "ascending" | "descending"> = {
  asc: "ascending",
  desc: "descending",
};

/**
 * Generic, virtualized, sortable table.
 *
 * Real <table> semantics are preserved (not a stack of divs) so screen readers and
 * keyboard users get row/column context for free. Virtualization is achieved by
 * translating the tbody and padding it out to the full scroll height, which keeps the
 * DOM at ~20 rows regardless of whether the dataset is 500 rows or 25,000.
 */
export function VirtualizedTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  rowClassName,
  sortBy,
  sortDirection = "asc",
  onSort,
  height = 520,
  rowHeight = 40,
  emptyTitle = "No rows match these filters",
  emptyDescription = "Widen the time range or clear the status filter.",
  caption,
}: VirtualizedTableProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 12,
  });

  const items = virtualizer.getVirtualItems();
  const total = virtualizer.getTotalSize();
  const first = items[0];
  const last = items[items.length - 1];
  const padTop = first === undefined ? 0 : first.start;
  const padBottom = last === undefined ? 0 : total - last.end;

  if (rows.length === 0) {
    return (
      <div className="tbl-scroll">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="tbl-scroll" ref={scrollRef} style={{ height }}>
      <table className="tbl">
        {caption !== undefined && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sortBy === column.id;
              const sortable = column.sortable === true && onSort !== undefined;
              return (
                <th
                  key={column.id}
                  scope="col"
                  style={column.width !== undefined ? { width: column.width } : undefined}
                  className={[
                    sortable ? "sortable" : "",
                    column.numeric === true ? "numeric" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-sort={active ? ARIA_SORT[sortDirection] : "none"}
                  onClick={sortable ? () => onSort(column.id) : undefined}
                  onKeyDown={
                    sortable
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onSort(column.id);
                          }
                        }
                      : undefined
                  }
                  tabIndex={sortable ? 0 : undefined}
                >
                  {column.header}
                  {active && (
                    <span className="arrow" aria-hidden="true">
                      {sortDirection === "asc" ? "↑" : "↓"}
                    </span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {padTop > 0 && (
            <tr aria-hidden="true" style={{ height: padTop }}>
              <td colSpan={columns.length} />
            </tr>
          )}
          {items.map((item) => {
            const row = rows[item.index];
            if (row === undefined) return null;
            const clickable = onRowClick !== undefined;
            return (
              <tr
                key={rowKey(row)}
                data-index={item.index}
                className={[clickable ? "clickable" : "", rowClassName?.(row) ?? ""]
                  .filter(Boolean)
                  .join(" ")}
                style={{ height: rowHeight }}
                tabIndex={clickable ? 0 : undefined}
                onClick={clickable ? () => onRowClick(row) : undefined}
                onKeyDown={
                  clickable
                    ? (event) => {
                        if (event.key === "Enter") onRowClick(row);
                      }
                    : undefined
                }
              >
                {columns.map((column) => (
                  <td key={column.id} className={column.numeric === true ? "numeric num" : ""}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
          {padBottom > 0 && (
            <tr aria-hidden="true" style={{ height: padBottom }}>
              <td colSpan={columns.length} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
