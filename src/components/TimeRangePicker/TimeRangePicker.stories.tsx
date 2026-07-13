import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { TimeRangePicker } from "./TimeRangePicker";
import type { RangeKey } from "../../domain/timeRange";

const meta: Meta<typeof TimeRangePicker> = {
  title: "Components/TimeRangePicker",
  component: TimeRangePicker,
};
export default meta;

function TimeRangePickerDemo() {
  const [range, setRange] = useState<RangeKey>("all");
  return <TimeRangePicker value={range} onChange={setRange} />;
}

export const Default: StoryObj = {
  render: () => <TimeRangePickerDemo />,
};
