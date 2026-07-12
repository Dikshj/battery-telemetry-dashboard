import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="state">
      <h3>{title}</h3>
      {description !== undefined && <p>{description}</p>}
      {action}
    </div>
  );
}
