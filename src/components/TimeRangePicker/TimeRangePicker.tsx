import type { RelativeRange } from "../../domain/filter";

export interface TimeRangePickerProps {
  value: RelativeRange;
  onChange: (next: RelativeRange) => void;
  /** Windows are measured back from the newest reading in the dataset, not from now. */
  anchor?: number;
}

const OPTIONS: { value: RelativeRange; label: string }[] = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "all", label: "All" },
];

export function TimeRangePicker({ value, onChange, anchor }: TimeRangePickerProps) {
  return (
    <div className="toolbar" style={{ margin: 0 }}>
      <div className="rangepicker" role="group" aria-label="Time range">
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {anchor !== undefined && value !== "all" && (
        <span className="hint">
          back from {new Date(anchor).toISOString().slice(0, 16).replace("T", " ")}Z
        </span>
      )}
    </div>
  );
}
