import { integritySummary } from "../../domain/physics";
import type { PhysicsCheck } from "../../domain/physics";
import { IntegrityCheck } from "../../components/IntegrityCheck/IntegrityCheck";

export interface DataIntegrityPanelProps {
  checks: readonly PhysicsCheck[];
  loading?: boolean;
}

/** Physics gate on ingested telemetry, surfaced as a product feature: Coulomb
 *  ingests telemetry from customers, and a degradation model fitted to incoherent
 *  data produces confident nonsense. This states which relationships hold and
 *  which analytic each failure invalidates. */
export function DataIntegrityPanel({ checks, loading = false }: DataIntegrityPanelProps) {
  if (loading) return <div className="skeleton" style={{ height: 220 }} />;

  const { coherent, total, trustworthy } = integritySummary(checks);
  return (
    <div>
      <p className="hint" style={{ marginTop: 0 }}>
        <strong style={{ color: "var(--steel-100)" }}>
          {coherent} of {total} checks coherent.
        </strong>{" "}
        {trustworthy
          ? "Telemetry is validated against cell physics before any analytics are trusted — every relationship holds."
          : "Telemetry is validated against cell physics before any analytics are trusted. Affected analytics are reported with the caveat each check names; the dashboard declines to draw conclusions the data cannot support."}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
        {checks.map((check) => (
          <IntegrityCheck key={check.id} check={check} />
        ))}
      </div>
    </div>
  );
}
