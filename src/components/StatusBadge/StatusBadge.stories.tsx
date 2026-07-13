import type { Meta, StoryObj } from "@storybook/react";
import { StatusBadge } from "./StatusBadge";

const meta: Meta<typeof StatusBadge> = {
  title: "Components/StatusBadge",
  component: StatusBadge,
};
export default meta;
type Story = StoryObj<typeof StatusBadge>;

export const Charging: Story = { args: { status: "charging" } };
export const Discharging: Story = { args: { status: "discharging" } };
export const Idle: Story = { args: { status: "idle" } };

export const AllStatuses: StoryObj = {
  render: () => (
    <div style={{ display: "flex", gap: 8 }}>
      <StatusBadge status="charging" />
      <StatusBadge status="discharging" />
      <StatusBadge status="idle" />
    </div>
  ),
};
