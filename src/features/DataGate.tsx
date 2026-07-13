import type { ReactNode } from "react";
import { useData, type DataBundle } from "../state/dataContext";
import { ErrorState } from "../components/ErrorState/ErrorState";

function LoadingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading telemetry">
      <div className="grid grid-kpi section">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="card metric-card">
            <div className="skeleton" style={{ height: 12, width: "55%" }} />
            <div className="skeleton" style={{ height: 24, width: "40%", marginTop: 6 }} />
          </div>
        ))}
      </div>
      <div className="skeleton" style={{ height: 260, borderRadius: 10 }} />
    </div>
  );
}

/**
 * Single loading/error gate shared by both pages: initial skeleton while the
 * telemetry loads, a fetch-failure ErrorState with a *working* retry, and the
 * derived bundle handed to children once ready.
 */
export function DataGate({ children }: { children: (data: DataBundle) => ReactNode }) {
  const { status, data, error, retry } = useData();
  if (status === "loading" || (status === "ready" && !data)) return <LoadingSkeleton />;
  if (status === "error" || !data) {
    return (
      <ErrorState
        title="Couldn’t load telemetry"
        message={error?.message ?? "Unknown error."}
        onRetry={retry}
      />
    );
  }
  return <>{children(data)}</>;
}
