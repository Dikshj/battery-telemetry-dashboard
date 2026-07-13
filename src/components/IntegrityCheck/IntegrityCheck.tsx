import type { PhysicsCheck, Verdict } from "../../domain/physics";

const VERDICT_META: Record<Verdict, { glyph: string; label: string }> = {
  coherent: { glyph: "✓", label: "Coherent" },
  implausible: { glyph: "✕", label: "Implausible" },
  inconclusive: { glyph: "?", label: "Inconclusive" },
};

export interface IntegrityCheckProps {
  check: PhysicsCheck;
}

/** Renders one physics check: law, expectation, observed, verdict, consequence. */
export function IntegrityCheck({ check }: IntegrityCheckProps) {
  const meta = VERDICT_META[check.verdict];
  return (
    <div className={`integrity ${check.verdict}`}>
      <div className="top">
        <span className="law">{check.law}</span>
        <span className={`badge verdict-${check.verdict}`}>
          <span className="glyph" aria-hidden="true">
            {meta.glyph}
          </span>
          {meta.label}
        </span>
      </div>
      <div className="row">
        <b>Expected:</b> {check.expectation}
      </div>
      <div className="row observed">
        <b>Observed:</b> {check.observed}
      </div>
      <div className="consequence">
        <b>Consequence:</b> {check.consequence}
      </div>
    </div>
  );
}
