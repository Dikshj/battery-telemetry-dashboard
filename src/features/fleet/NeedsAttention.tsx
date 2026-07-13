import { Link } from "react-router-dom";
import type { FleetRow } from "./selectors";
import { riskClass } from "../../lib/format";
import { EmptyState } from "../../components/EmptyState/EmptyState";

export interface NeedsAttentionProps {
  rows: FleetRow[];
}

/**
 * The operator's real first question is "which batteries do I look at first?",
 * not "show me a table" — so this leads the page. Each entry spells out the
 * transparent reasons behind its score.
 */
export function NeedsAttention({ rows }: NeedsAttentionProps) {
  if (rows.length === 0) {
    return <EmptyState title="No batteries flagged" message="Every battery is within limits." icon="✅" />;
  }
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {rows.map((row) => (
        <li key={row.batteryId} className="attn-item">
          <div className={`attn-score ${riskClass(row.risk)}`} aria-label={`Risk score ${row.risk}`}>
            {row.risk}
          </div>
          <div className="attn-body">
            <Link to={`/battery/${row.batteryId}`}>
              <strong>{row.batteryId}</strong>
            </Link>
            {row.flagged ? (
              <span className="inline-flag" style={{ marginLeft: 8 }}>
                <span aria-hidden="true">⚠</span> {row.flagReasons.join(", ")}
              </span>
            ) : null}
            <ul className="attn-reasons">
              {row.riskReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
