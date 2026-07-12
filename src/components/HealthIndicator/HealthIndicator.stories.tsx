import type { Meta, StoryObj } from "@storybook/react";
import { HealthIndicator } from "./HealthIndicator";

const meta: Meta<typeof HealthIndicator> = {
  title: "Components/HealthIndicator",
  component: HealthIndicator,
  args: { value: 94.2 },
};
export default meta;
type Story = StoryObj<typeof HealthIndicator>;

export const Good: Story = {};
export const Fair: Story = { args: { value: 87.5 } };
/** Below 85% the battery is flagged fleet-wide. */
export const Poor: Story = { args: { value: 81.9 } };
export const WithoutBar: Story = { args: { value: 88.1, showBar: false } };

export const Bands: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 8 }}>
      <HealthIndicator value={97.4} />
      <HealthIndicator value={88.0} />
      <HealthIndicator value={82.3} />
    </div>
  ),
};
