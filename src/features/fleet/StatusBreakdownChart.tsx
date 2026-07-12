import { useMemo } from "react";
import { Bar, BarChart, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { statusBreakdown } from "../../domain/aggregate";
import type { BatterySnapshot, BatteryStatus } from "../../domain/types";

const COLOR: Record<BatteryStatus, string> = {
  charging: "var(--green)",
  discharging: "var(--cyan)",
  idle: "var(--steel-500)",
};

export function StatusBreakdownChart({
  snapshots,
  loading = false,
}: {
  snapshots: readonly BatterySnapshot[];
  loading?: boolean;
}) {
  const data = useMemo(() => statusBreakdown(snapshots), [snapshots]);

  return (
    <section className="panel" aria-label="Status breakdown">
      <h2>Status breakdown</h2>
      {loading ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, bottom: 0, left: 30 }}
          >
            <CartesianGrid stroke="var(--steel-800)" horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              stroke="var(--steel-500)"
              tick={{ fontSize: 11, fontFamily: "var(--mono)" }}
            />
            <YAxis
              type="category"
              dataKey="status"
              stroke="var(--steel-500)"
              tick={{ fontSize: 11 }}
              width={80}
            />
            <Tooltip
              cursor={{ fill: "var(--steel-800)" }}
              contentStyle={{
                background: "var(--steel-800)",
                border: "1px solid var(--steel-700)",
                borderRadius: 4,
                fontSize: 12,
              }}
              formatter={(value: number) => [`${value} batteries`, "Count"]}
            />
            <Bar dataKey="count" isAnimationActive={false} radius={[0, 2, 2, 0]}>
              {data.map((entry) => (
                <Cell key={entry.status} fill={COLOR[entry.status]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
