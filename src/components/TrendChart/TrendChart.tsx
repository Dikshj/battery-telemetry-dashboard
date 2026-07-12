import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SeriesPoint } from "../../domain/aggregate";
import { EmptyState } from "../EmptyState/EmptyState";

export interface TrendChartProps {
  title: string;
  /** MUST be pre-downsampled by the caller. This component does not aggregate. */
  points: readonly SeriesPoint[];
  unit?: string;
  color?: string;
  domain?: [number, number];
  precision?: number;
  /** Draws a dashed warning line, e.g. the 40°C temperature ceiling. */
  threshold?: number;
  height?: number;
  loading?: boolean;
}

const fmtTime = (ts: number) => new Date(ts).toISOString().slice(5, 10);

/** Below this, a stroke alone is invisible (a single point draws nothing at all),
 *  so the series is rendered as discrete dots. The 24h window on this dataset has a
 *  median of 2 readings per battery — without this, those charts render blank. */
const SPARSE_SERIES = 60;
const fmtFull = (ts: number) => new Date(ts).toISOString().slice(0, 16).replace("T", " ");

export function TrendChart({
  title,
  points,
  unit = "",
  color = "var(--cyan)",
  domain,
  precision = 1,
  threshold,
  height = 200,
  loading = false,
}: TrendChartProps) {
  const gradientId = useId().replace(/:/g, "");

  return (
    <section className="panel" aria-label={title}>
      <h2>{title}</h2>
      {loading ? (
        <div className="skeleton" style={{ height }} />
      ) : points.length === 0 ? (
        <div style={{ height }}>
          <EmptyState
            title="No readings in range"
            description="This battery reported nothing in the selected window."
          />
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={points as SeriesPoint[]} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--steel-800)" vertical={false} />
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={fmtTime}
              stroke="var(--steel-500)"
              tick={{ fontSize: 11, fontFamily: "var(--mono)" }}
              minTickGap={40}
            />
            <YAxis
              domain={domain ?? ["auto", "auto"]}
              stroke="var(--steel-500)"
              tick={{ fontSize: 11, fontFamily: "var(--mono)" }}
              width={48}
              tickFormatter={(v: number) => v.toFixed(precision === 0 ? 0 : 1)}
            />
            {threshold !== undefined && (
              <ReferenceLine
                y={threshold}
                stroke="var(--amber)"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
            )}
            <Tooltip
              contentStyle={{
                background: "var(--steel-800)",
                border: "1px solid var(--steel-700)",
                borderRadius: 4,
                fontSize: 12,
                fontFamily: "var(--mono)",
              }}
              labelFormatter={(ts: number) => fmtFull(ts)}
              formatter={(value: number) => [`${value.toFixed(precision)}${unit}`, title]}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={1.5}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              dot={points.length <= SPARSE_SERIES ? { r: 2.5, fill: color, strokeWidth: 0 } : false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
