export const fmt1 = (n: number): string => n.toFixed(1);
export const fmt2 = (n: number): string => n.toFixed(2);

/** Human "time ago" relative to an EXPLICIT anchor (dataset max, not now). */
export function fmtRelative(t: number, anchor: number): string {
  const diff = anchor - t;
  if (diff < 0) return "in the future";
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;
  if (diff < min) return "just now";
  if (diff < hour) return `${Math.floor(diff / min)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  if (diff < 30 * day) return `${Math.floor(diff / day)}d ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function fmtDateTime(t: number): string {
  return new Date(t).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function riskClass(score: number): "risk-high" | "risk-med" | "risk-low" {
  if (score >= 50) return "risk-high";
  if (score >= 25) return "risk-med";
  return "risk-low";
}
