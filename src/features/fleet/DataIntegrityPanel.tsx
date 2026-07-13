import type { PhysicsCheck } from "../../domain/physics";
import { integritySummary } from "../../domain/physics";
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
  const { coherent, total, trustworthy } = integritySummary(checks);
  return (
    <div>
      <p className="section-note">
        <strong>
          {coherent} of {total} checks coherent.
        </strong>{" "}
        {trustworthy
          ? "Telemetry is validated against cell physics before any analytics are trusted — every relationship holds, so the analytics below are on solid ground."
          : "Telemetry is validated against cell physics before any analytics are trusted. The affected analytics are reported with the caveat each check names — the dashboard declines to draw conclusions the data cannot support."}
      </p>
      <div className="grid grid-2">
        {checks.map((check) => (
          <IntegrityCheck key={check.id} check={check} />
        ))}
      </div>
    </div>
  );
}
