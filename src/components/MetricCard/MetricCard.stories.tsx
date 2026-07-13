import type { Meta, StoryObj } from "@storybook/react";
import { MetricCard } from "./MetricCard";

const meta: Meta<typeof MetricCard> = {
  title: "Components/MetricCard",
  component: MetricCard,
};
export default meta;
type Story = StoryObj<typeof MetricCard>;

export const Default: Story = {
  args: { label: "Batteries", value: 100, hint: "in fleet" },
};
export const WithUnit: Story = {
  args: { label: "Avg SoH", value: "91.2", unit: "%" },
};
export const Warn: Story = {
  args: { label: "Flagged", value: 42, tone: "warn", hint: "SoH < 85 or temp > 40" },
};
export const Danger: Story = {
  args: { label: "Avg Temp", value: "41.3", unit: "°C", tone: "danger" },
};
export const Loading: Story = {
  args: { label: "Avg SoH", value: 0, loading: true },
};
