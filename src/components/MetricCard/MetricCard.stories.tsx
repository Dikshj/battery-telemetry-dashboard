import type { Meta, StoryObj } from "@storybook/react";
import { MetricCard } from "./MetricCard";

const meta: Meta<typeof MetricCard> = {
  title: "Components/MetricCard",
  component: MetricCard,
  args: { label: "Avg state of health", value: 91.4, unit: "%" },
};
export default meta;
type Story = StoryObj<typeof MetricCard>;

export const Default: Story = {};

export const Loading: Story = { args: { loading: true } };

export const Improving: Story = { args: { delta: 1.8 } };

export const Regressing: Story = {
  args: { label: "State of health", value: 83.2, delta: -4.6 },
};

/** Temperature is better when it falls, so a negative delta is an improvement. */
export const InvertedDelta: Story = {
  args: { label: "Avg temperature", value: 32.1, unit: "°C", delta: -1.4, invertDelta: true },
};

export const Count: Story = {
  render: () => <MetricCard label="Batteries" value={50} precision={0} />,
};

export const Row: Story = {
  render: () => (
    <div className="grid-kpi">
      <MetricCard label="Batteries" value={50} precision={0} />
      <MetricCard label="Avg state of health" value={91.4} unit="%" delta={-0.6} />
      <MetricCard label="Avg temperature" value={32.1} unit="°C" delta={-1.4} invertDelta />
      <MetricCard label="Flagged" value={7} precision={0} />
    </div>
  ),
};
