import type { RangeKey } from "../../domain/timeRange";
import { RANGE_LABELS } from "../../domain/timeRange";

export interface TimeRangePickerProps {
  value: RangeKey;
  onChange: (range: RangeKey) => void;
  options?: RangeKey[];
  label?: string;
}

/** Segmented control implemented as an accessible radiogroup. */
export function TimeRangePicker({
  value,
  onChange,
  options = ["24h", "7d", "all"],
  label = "Time range",
}: TimeRangePickerProps) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          role="radio"
          aria-checked={value === opt}
          onClick={() => onChange(opt)}
        >
          {RANGE_LABELS[opt]}
        </button>
      ))}
    </div>
  );
}
