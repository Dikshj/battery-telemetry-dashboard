import { useRef, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { EmptyState } from "../EmptyState/EmptyState";

export interface Column<Row> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}

export interface VirtualizedTableProps<Row> {
  rows: readonly Row[];
  columns: readonly Column<Row>[];
  rowKey: (row: Row) => string;
  ariaLabel: string;
  sortKey?: string;
  sortDir?: "asc" | "desc";
  onSort?: (key: string) => void;
  onRowClick?: (row: Row) => void;
  rowClassName?: (row: Row) => string;
  emptyTitle?: string;
  emptyMessage?: string;
  height?: number;
  rowHeight?: number;
}

/**
 * Generic virtualized table over REAL table semantics: a translated `<tbody>`
 * with spacer rows (not a div grid), so screen readers get proper row/column
 * context, `aria-sort` on sortable headers, and keyboard-operable rows for free.
 * Only ~a viewport of rows is ever in the DOM, whether the table holds 100 or
 * 25,000.
 */
export function VirtualizedTable<Row>({
  rows,
  columns,
  rowKey,
  ariaLabel,
  sortKey,
  sortDir,
  onSort,
  onRowClick,
  rowClassName,
  emptyTitle = "Nothing to show",
  emptyMessage,
  height = 420,
  rowHeight = 40,
}: VirtualizedTableProps<Row>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });

  const items = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();
  const first = items[0];
  const last = items[items.length - 1];
  const paddingTop = first ? first.start : 0;
  const paddingBottom = last ? totalSize - last.end : 0;

  const ariaSort = (col: Column<Row>): "ascending" | "descending" | "none" | undefined => {
    if (!col.sortable) return undefined;
    if (col.key !== sortKey) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  return (
    <div className="table-scroll" ref={scrollRef} style={{ maxHeight: height }}>
      <table className="vtable" aria-label={ariaLabel}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                aria-sort={ariaSort(col)}
                className={`${col.align === "right" ? "align-right" : ""} ${col.sortable ? "" : "static"}`}
                scope="col"
              >
                {col.sortable && onSort ? (
                  <button
                    type="button"
                    className="th-btn"
                    onClick={() => onSort(col.key)}
                    style={col.align === "right" ? { justifyContent: "flex-end" } : undefined}
                  >
                    {col.header}
                    <span className="arrow" aria-hidden="true">
                      {col.key === sortKey ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                    </span>
                  </button>
                ) : (
                  col.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState title={emptyTitle} {...(emptyMessage ? { message: emptyMessage } : {})} />
              </td>
            </tr>
          ) : (
            <>
              {paddingTop > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={columns.length} style={{ height: paddingTop, padding: 0, border: "none" }} />
                </tr>
              )}
              {items.map((item) => {
                const row = rows[item.index];
                if (row === undefined) return null;
                const clickable = Boolean(onRowClick);
                return (
                  <tr
                    key={rowKey(row)}
                    className={`${clickable ? "data-row" : ""} ${rowClassName?.(row) ?? ""}`}
                    style={{ height: rowHeight }}
                    tabIndex={clickable ? 0 : undefined}
                    onClick={clickable ? () => onRowClick?.(row) : undefined}
                    onKeyDown={
                      clickable
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick?.(row);
                            }
                          }
                        : undefined
                    }
                  >
                    {columns.map((col) => (
                      <td key={col.key} className={col.align === "right" ? "align-right" : ""}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
              {paddingBottom > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={columns.length} style={{ height: paddingBottom, padding: 0, border: "none" }} />
                </tr>
              )}
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
