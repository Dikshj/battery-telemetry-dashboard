import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  message?: string;
  icon?: string;
  action?: ReactNode;
}

export function EmptyState({ title, message, icon = "🔍", action }: EmptyStateProps) {
  return (
    <div className="state-block" role="status">
      <div className="state-icon" aria-hidden="true">
        {icon}
      </div>
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action}
    </div>
  );
}
