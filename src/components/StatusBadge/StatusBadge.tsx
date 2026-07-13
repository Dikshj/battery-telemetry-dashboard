import type { BatteryStatus } from "../../domain/types";

const META: Record<BatteryStatus, { glyph: string; label: string }> = {
  charging: { glyph: "▲", label: "Charging" },
  discharging: { glyph: "▼", label: "Discharging" },
  idle: { glyph: "■", label: "Idle" },
};

export interface StatusBadgeProps {
  status: BatteryStatus;
}

/** Status is conveyed by glyph + text + colour, never colour alone. */
export function StatusBadge({ status }: StatusBadgeProps) {
  const meta = META[status];
  return (
    <span className={`badge status-${status}`}>
      <span className="glyph" aria-hidden="true">
        {meta.glyph}
      </span>
      {meta.label}
    </span>
  );
}
