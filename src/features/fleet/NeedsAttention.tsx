import { Link } from "react-router-dom";

export interface AttentionItem {
  batteryId: string;
  score: number;
  reasons: string[];
  flagReason?: string;
}

function scoreClass(score: number): "high" | "med" | "low" {
  if (score >= 50) return "high";
  if (score >= 25) return "med";
  return "low";
}

export interface NeedsAttentionProps {
  items: readonly AttentionItem[];
  loading?: boolean;
}

/** Top batteries by risk score — the operator's first question is which to look
 *  at first, not "show me 100 rows". Each row spells out its transparent reasons. */
export function NeedsAttention({ items, loading = false }: NeedsAttentionProps) {
  if (loading) return <div className="skeleton" style={{ height: 200 }} />;
  if (items.length === 0) {
    return <p className="hint">Every battery is within its normal operating envelope.</p>;
  }
  return (
    <ul className="attn-list">
      {items.map((item) => (
        <li key={item.batteryId} className="attn-item">
          <div className={`attn-score ${scoreClass(item.score)}`} aria-label={`Risk score ${item.score}`}>
            {item.score}
          </div>
          <div className="attn-body">
            <Link to={`/battery/${item.batteryId}`}>
              <strong>{item.batteryId}</strong>
            </Link>
            {item.flagReason !== undefined && (
              <span className="attn-flag">
                <span aria-hidden="true">⚠ </span>
                {item.flagReason}
              </span>
            )}
            <ul className="attn-reasons">
              {item.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
