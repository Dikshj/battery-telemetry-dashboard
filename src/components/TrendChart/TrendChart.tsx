import { useMemo } from "react";
import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { Point } from "../../domain/downsample";

/** A fitted straight line in the chart's own x-units (y = slope·x + intercept). */
export interface TrendLine {
  slope: number;
  intercept: number;
}

export interface TrendChartProps {
  title: string;
  data: readonly Point[];
  unit?: string;
  color?: string;
  loading?: boolean;
  height?: number;
  /** Below this many points a stroke is near-invisible, so we draw dots. */
  sparseThreshold?: number;
  /** Reference band, e.g. a thermal ceiling, drawn as domain hint. */
  yDomain?: [number | "auto", number | "auto"];
  /**
   * Optional fitted trend overlay. Pass this ONLY when a fit is statistically
   * significant — the caller decides. Absent by default, so an insignificant
   * fit draws no line, which is the honest rendering for noise.
   */
  trendLine?: TrendLine | null;
}

const fmtTime = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const fmtTooltip = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * A dumb trend renderer: it draws exactly what it is handed and never
 * aggregates. Below `sparseThreshold` points it switches from a stroke to
 * discrete dots — a 1-point line draws nothing, which looks broken against the
 * sparse 24h windows this dataset actually has.
 */
export function TrendChart({
  title,
  data,
  unit,
  color = "var(--accent)",
  loading = false,
  height = 200,
  sparseThreshold = 60,
  yDomain = ["auto", "auto"],
  trendLine = null,
}: TrendChartProps) {
  const rows = useMemo(() => data.map((p) => ({ x: p.x, y: p.y })), [data]);
  const sparse = rows.length > 0 && rows.length < sparseThreshold;

  const trendSegment = useMemo(() => {
    if (!trendLine || rows.length < 2) return null;
    const first = rows[0];
    const last = rows[rows.length - 1];
    if (first === undefined || last === undefined) return null;
    return [
      { x: first.x, y: trendLine.slope * first.x + trendLine.intercept },
      { x: last.x, y: trendLine.slope * last.x + trendLine.intercept },
    ];
  }, [trendLine, rows]);

  if (loading) {
    return (
      <div className="card chart-card" aria-busy="true">
        <h3>{title}</h3>
        <div className="skeleton" style={{ height }} />
      </div>
    );
  }

  return (
    <div className="card chart-card">
      <h3>
        {title}
        {unit ? <span className="muted"> ({unit})</span> : null}
      </h3>
      {rows.length === 0 ? (
        <div className="chart-empty" role="status">
          No readings in this window
        </div>
      ) : (
        <div data-testid="trend-chart" data-sparse={sparse} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 6, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="x"
                type="number"
                domain={["dataMin", "dataMax"]}
                scale="time"
                tickFormatter={fmtTime}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                stroke="var(--border)"
                minTickGap={40}
              />
              <YAxis
                domain={yDomain}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                stroke="var(--border)"
                width={44}
              />
              <Tooltip
                labelFormatter={(ms) => fmtTooltip(Number(ms))}
                formatter={(v: number | string) => [`${v}${unit ? ` ${unit}` : ""}`, title]}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="y"
                stroke={color}
                strokeWidth={sparse ? 1 : 1.75}
                dot={sparse ? { r: 3, fill: color, strokeWidth: 0 } : false}
                isAnimationActive={false}
              />
              {trendSegment ? (
                <ReferenceLine
                  segment={trendSegment}
                  stroke="var(--text-muted)"
                  strokeDasharray="5 4"
                  ifOverflow="extendDomain"
                  data-testid="trend-line"
                />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
