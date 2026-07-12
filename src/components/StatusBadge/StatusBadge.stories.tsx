import type { Meta, StoryObj } from "@storybook/react";
import { StatusBadge } from "./StatusBadge";

const meta: Meta<typeof StatusBadge> = {
  title: "Components/StatusBadge",
  component: StatusBadge,
  args: { status: "charging" },
};
export default meta;
type Story = StoryObj<typeof StatusBadge>;

export const Charging: Story = {};
export const Discharging: Story = { args: { status: "discharging" } };
export const Idle: Story = { args: { status: "idle" } };

export const AllStates: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 8 }}>
      <StatusBadge status="charging" />
      <StatusBadge status="discharging" />
      <StatusBadge status="idle" />
    </div>
  ),
};
