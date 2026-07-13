import type { Meta, StoryObj } from "@storybook/react";
import { HealthIndicator } from "./HealthIndicator";

const meta: Meta<typeof HealthIndicator> = {
  title: "Components/HealthIndicator",
  component: HealthIndicator,
  decorators: [
    (Story) => (
      <div className="card" style={{ maxWidth: 260 }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof HealthIndicator>;

export const Healthy: Story = { args: { value: 96.4 } };
export const Fair: Story = { args: { value: 86.1 } };
export const Degraded: Story = { args: { value: 82.3 } };
