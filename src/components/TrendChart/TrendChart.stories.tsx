import type { Meta, StoryObj } from "@storybook/react";
import { TrendChart } from "./TrendChart";
import type { Point } from "../../domain/downsample";

const dense: Point[] = Array.from({ length: 200 }, (_, i) => ({
  x: Date.UTC(2024, 0, 1) + i * 3600_000,
  y: 30 + 6 * Math.sin(i / 8) + (i === 120 ? 12 : 0),
}));

const sparse: Point[] = Array.from({ length: 3 }, (_, i) => ({
  x: Date.UTC(2024, 0, 1) + i * 8 * 3600_000,
  y: 33 + i,
}));

const meta: Meta<typeof TrendChart> = {
  title: "Components/TrendChart",
  component: TrendChart,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 460 }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof TrendChart>;

export const Dense: Story = {
  args: { title: "Temperature", data: dense, unit: "°C", color: "var(--danger)" },
};
export const Sparse: Story = {
  args: { title: "Temperature (24h)", data: sparse, unit: "°C" },
};
export const Empty: Story = {
  args: { title: "Temperature", data: [] },
};
export const Loading: Story = {
  args: { title: "Temperature", data: dense, loading: true },
};
// A significant fit passes a trendLine; an insignificant one passes null and no
// line is drawn. This is the "significant" branch.
export const WithSignificantTrend: Story = {
  args: {
    title: "State of Health",
    data: Array.from({ length: 120 }, (_, i) => ({
      x: Date.UTC(2024, 0, 1) + i * 3600_000,
      y: 99 - i * 0.05,
    })),
    unit: "%",
    color: "var(--warn)",
    trendLine: { slope: -0.05 / 3600_000, intercept: 99 },
  },
};
