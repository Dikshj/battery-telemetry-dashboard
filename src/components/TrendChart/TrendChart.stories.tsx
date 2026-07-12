import type { Meta, StoryObj } from "@storybook/react";
import { TrendChart } from "./TrendChart";
import { CHART_POINT_BUDGET, lttb } from "../../domain/downsample";
import { mockSeries } from "../../stories/mock";

const downsampled = lttb(
  mockSeries,
  CHART_POINT_BUDGET,
  (p) => p.ts,
  (p) => p.value,
);

const meta: Meta<typeof TrendChart> = {
  title: "Components/TrendChart",
  component: TrendChart,
  args: {
    title: "Temperature",
    points: downsampled,
    unit: "°C",
    color: "var(--amber)",
    threshold: 40,
  },
};
export default meta;
type Story = StoryObj<typeof TrendChart>;

/** The chart never aggregates — the page hands it pre-downsampled points. */
export const Default: Story = {};

export const Loading: Story = { args: { loading: true } };

export const Empty: Story = { args: { points: [] } };

export const StateOfCharge: Story = {
  args: {
    title: "State of charge",
    unit: "%",
    color: "var(--green)",
    domain: [0, 100],
  },
};
