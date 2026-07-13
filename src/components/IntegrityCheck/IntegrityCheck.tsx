import type { PhysicsCheck, Verdict } from "../../domain/physics";

const VERDICT_META: Record<Verdict, { glyph: string; label: string }> = {
  coherent: { glyph: "✓", label: "Coherent" },
  implausible: { glyph: "✕", label: "Implausible" },
  inconclusive: { glyph: "?", label: "Inconclusive" },
};

export interface IntegrityCheckProps {
  check: PhysicsCheck;
}

/** Renders one physics check: law, expectation, observed, verdict, consequence.
 *  Verdict is carried by colour + icon + text, never colour alone. */
export function IntegrityCheck({ check }: IntegrityCheckProps) {
  const meta = VERDICT_META[check.verdict];
  return (
    <div className={`integrity ${check.verdict}`}>
      <div className="integrity-top">
        <span className="integrity-law">{check.law}</span>
        <span className={`integrity-verdict ${check.verdict}`}>
          <span aria-hidden="true">{meta.glyph}</span> {meta.label}
        </span>
      </div>
      <div className="integrity-row">
        <span className="integrity-key">Expected</span> {check.expectation}
      </div>
      <div className="integrity-row num">
        <span className="integrity-key">Observed</span> {check.observed}
      </div>
      <div className="integrity-consequence">
        <span className="integrity-key">Consequence</span> {check.consequence}
      </div>
    </div>
  );
}
