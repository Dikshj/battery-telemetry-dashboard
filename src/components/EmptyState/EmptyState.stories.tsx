import type { Meta, StoryObj } from "@storybook/react";
import { EmptyState } from "./EmptyState";

const meta: Meta<typeof EmptyState> = {
  title: "Components/EmptyState",
  component: EmptyState,
};
export default meta;
type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {
  args: { title: "No batteries match", message: "Try a different search term." },
};
export const Filtered: Story = {
  args: {
    title: "No events in this window",
    message: "Widen the time range to see more readings.",
    icon: "📭",
  },
};
