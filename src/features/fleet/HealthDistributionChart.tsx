import { useMemo } from "react";
import { Bar, BarChart, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { healthDistribution } from "../../domain/aggregate";
import type { BatterySnapshot } from "../../domain/types";
import { SOH_RISK_THRESHOLD } from "../../domain/types";

export function HealthDistributionChart({
  snapshots,
  loading = false,
}: {
  snapshots: readonly BatterySnapshot[];
  loading?: boolean;
}) {
  const bins = useMemo(() => healthDistribution(snapshots), [snapshots]);

  return (
    <section className="panel" aria-label="State of health distribution">
      <h2>State of health distribution</h2>
      {loading ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={bins} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="var(--steel-800)" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="var(--steel-500)"
              tick={{ fontSize: 11, fontFamily: "var(--mono)" }}
            />
            <YAxis
              allowDecimals={false}
              stroke="var(--steel-500)"
              tick={{ fontSize: 11, fontFamily: "var(--mono)" }}
              width={44}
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
            <Bar dataKey="count" isAnimationActive={false} radius={[2, 2, 0, 0]}>
              {bins.map((bin) => (
                <Cell
                  key={bin.label}
                  fill={bin.to <= SOH_RISK_THRESHOLD ? "var(--red)" : "var(--cyan)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
