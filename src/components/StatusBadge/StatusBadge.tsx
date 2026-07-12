import type { BatteryStatus } from "../../domain/types";

export interface StatusBadgeProps {
  status: BatteryStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`badge ${status}`}>
      <span className="dot" aria-hidden="true" />
      {status}
    </span>
  );
}
