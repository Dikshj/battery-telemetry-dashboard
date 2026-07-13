import type { PhysicsCheck } from "../../domain/physics";
import { IntegrityCheck } from "../../components/IntegrityCheck/IntegrityCheck";

export interface DataIntegrityPanelProps {
  checks: PhysicsCheck[];
}

/**
 * Physics gate on ingested telemetry, surfaced as a product feature. Coulomb
 * ingests telemetry from customers; a degradation model fitted to incoherent
 * data produces confident nonsense, so this states plainly which relationships
 * hold and which analytics each failure invalidates.
 */
export function DataIntegrityPanel({ checks }: DataIntegrityPanelProps) {
  const failing = checks.filter((c) => c.verdict !== "coherent").length;
  return (
    <div>
      <p className="section-note">
        {failing === 0
          ? "All physics checks pass — the telemetry is coherent and every analytic below is on solid ground."
          : `${failing} of ${checks.length} checks did not pass. The affected analytics are reported with the caveat each check names — the dashboard declines to draw conclusions the data cannot support.`}
      </p>
      <div className="grid grid-2">
        {checks.map((check) => (
          <IntegrityCheck key={check.id} check={check} />
        ))}
      </div>
    </div>
  );
}
