import type { Meta, StoryObj } from "@storybook/react";
import { ErrorState } from "./ErrorState";

const meta: Meta<typeof ErrorState> = {
  title: "Components/ErrorState",
  component: ErrorState,
};
export default meta;
type Story = StoryObj<typeof ErrorState>;

export const Default: Story = {
  args: { title: "Couldn’t load telemetry", message: "Failed to load telemetry (503)." },
};
export const WithRetry: Story = {
  args: {
    title: "Couldn’t load telemetry",
    message: "Failed to load telemetry (503).",
    onRetry: () => alert("retrying"),
  },
};
