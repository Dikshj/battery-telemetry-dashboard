export interface ErrorStateProps {
  title?: string;
  /** What went wrong and what to do about it. No apologies, no vagueness. */
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = "Telemetry didn't load",
  description,
  onRetry,
  retryLabel = "Try again",
}: ErrorStateProps) {
  return (
    <div className="state error" role="alert">
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry !== undefined && (
        <button type="button" className="btn" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
