import type { Meta, StoryObj } from "@storybook/react";
import { ErrorState } from "./ErrorState";

const meta: Meta<typeof ErrorState> = {
  title: "Components/ErrorState",
  component: ErrorState,
  args: { description: "Could not load telemetry from /telemetry.json (HTTP 404)." },
};
export default meta;
type Story = StoryObj<typeof ErrorState>;

export const Default: Story = {};
export const WithRetry: Story = { args: { onRetry: () => undefined } };
export const MalformedData: Story = {
  args: {
    title: "Telemetry is malformed",
    description: 'Record 12 failed validation at "metrics.voltage": Expected number, received string.',
    onRetry: () => undefined,
  },
};
