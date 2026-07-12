import type { Meta, StoryObj } from "@storybook/react";
import { EmptyState } from "./EmptyState";

const meta: Meta<typeof EmptyState> = {
  title: "Components/EmptyState",
  component: EmptyState,
  args: {
    title: "No rows match these filters",
    description: "Widen the time range or clear the status filter.",
  },
};
export default meta;
type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {};
export const TitleOnly: Story = {
  render: () => <EmptyState title="No rows match these filters" />,
};
export const NotFound: Story = {
  args: {
    title: "No battery with the ID “BAT-999”",
    description: "This dataset has no readings under that ID.",
    action: (
      <button type="button" className="btn">
        Back to fleet
      </button>
    ),
  },
};
