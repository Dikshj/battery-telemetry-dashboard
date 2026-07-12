import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { TimeRangePicker } from "./TimeRangePicker";
import type { RelativeRange } from "../../domain/filter";

const meta: Meta<typeof TimeRangePicker> = {
  title: "Components/TimeRangePicker",
  component: TimeRangePicker,
};
export default meta;
type Story = StoryObj<typeof TimeRangePicker>;

function Interactive({ initial, anchor }: { initial: RelativeRange; anchor?: number }) {
  const [value, setValue] = useState<RelativeRange>(initial);
  return (
    <TimeRangePicker
      value={value}
      onChange={setValue}
      {...(anchor !== undefined ? { anchor } : {})}
    />
  );
}

export const Default: Story = { render: () => <Interactive initial="all" /> };

/** Windows are anchored to the newest reading in the dataset, not to wall-clock now. */
export const AnchoredToDatasetMax: Story = {
  render: () => <Interactive initial="24h" anchor={Date.parse("2025-02-28T23:58:00Z")} />,
};
