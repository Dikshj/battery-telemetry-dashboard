import type { IndexedEvent } from "./types";
import { pearson } from "./stats";

// Pearson lives in stats.ts (shared with analytics); re-exported here so the
// integrity gate's correlation primitive is available from the physics module.
export { pearson } from "./stats";

export type Verdict = "coherent" | "implausible" | "inconclusive";

export interface PhysicsCheck {
  id: string;
  law: string; // the physical law, in plain language
  expectation: string; // what a real cell would show
  observed: string; // what this data shows
  verdict: Verdict;
  consequence: string; // what a failed check means for the analytics
}

/**
 * Telemetry integrity gate. Zod confirms the payload has the right *shape*; it
 * cannot confirm the numbers describe a lithium-ion cell. These checks test the
 * relationships that must hold in any real cell. A degradation model fitted to
 * data that fails them produces confident nonsense, so the platform needs a
 * physics gate on ingested telemetry before any analytics run.
 *
 * Each check states, in `consequence`, exactly which downstream analytic it
 * invalidates when it fails — the point is not to flag bad data, it is to say
 * what conclusions the data can and cannot support.
 */
export function runPhysicsChecks(events: readonly IndexedEvent[]): PhysicsCheck[] {
  return [
    checkVoltageSoc(events),
    checkThermalCurrent(events),
    checkSohAgeing(events),
    checkCurrentStatus(events),
    checkChargeMonotonicity(events),
  ];
}

/**
 * Roll the individual checks up into a one-line trust verdict for the fleet
 * header. `trustworthy` is true only when EVERY relationship is coherent — a
 * single implausible or inconclusive channel means some analytic downstream is
 * running on numbers it cannot fully rely on, and the UI should say so.
 */
export function integritySummary(checks: readonly PhysicsCheck[]): {
  coherent: number;
  total: number;
  trustworthy: boolean;
} {
  const coherent = checks.filter((c) => c.verdict === "coherent").length;
  return { coherent, total: checks.length, trustworthy: coherent === checks.length && checks.length > 0 };
}

const fmt = (r: number) => `${r >= 0 ? "+" : ""}${r.toFixed(3)}`;

function checkVoltageSoc(events: readonly IndexedEvent[]): PhysicsCheck {
  const r = pearson(
    events.map((e) => e.metrics.voltage),
    events.map((e) => e.metrics.state_of_charge),
  );
  const verdict: Verdict = r >= 0.7 ? "coherent" : r >= 0.3 ? "inconclusive" : "implausible";
  return {
    id: "voltage-soc",
    law: "Open-circuit voltage rises monotonically with state of charge — the OCV curve is how a BMS infers SoC at all.",
    expectation: "Strong positive correlation, r ≈ +0.9.",
    observed: `r = ${fmt(r)} between voltage and state of charge.`,
    verdict,
    consequence:
      verdict === "coherent"
        ? "Voltage tracks SoC, so voltage-based SoC estimates are trustworthy."
        : "Voltage carries no information about SoC here, so any OCV-based SoC estimate would be fiction. This dashboard reports SoC only as the raw reported channel and never re-derives it from voltage.",
  };
}

function checkThermalCurrent(events: readonly IndexedEvent[]): PhysicsCheck {
  const r = pearson(
    events.map((e) => e.metrics.temperature),
    events.map((e) => Math.abs(e.metrics.current)),
  );
  const verdict: Verdict = r > 0.05 ? "coherent" : r < -0.05 ? "implausible" : "inconclusive";
  return {
    id: "thermal-current",
    law: "I²R Joule heating: higher current magnitude dissipates more heat, so temperature rises with |current|.",
    expectation: "Positive correlation, r > 0.",
    observed: `r = ${fmt(r)} between temperature and |current|.`,
    verdict,
    consequence:
      verdict === "coherent"
        ? "Thermal load tracks current as expected, so the thermal-stress metric reflects real electrical load."
        : "Temperature is decoupled from load, so the thermal-stress metric describes ambient noise, not battery duty.",
  };
}

function checkSohAgeing(events: readonly IndexedEvent[]): PhysicsCheck {
  const r = pearson(
    events.map((e) => e.metrics.state_of_health),
    events.map((e) => e.ts),
  );
  // A real fleet over months should drift down (r < 0). Perfectly flat noise is
  // not physically impossible — it just means no ageing signal is present.
  const verdict: Verdict = r < -0.1 ? "coherent" : r > 0.1 ? "implausible" : "inconclusive";
  return {
    id: "soh-ageing",
    law: "Cells age irreversibly: state of health trends downward over time and never recovers.",
    expectation: "Negative correlation with time, r < 0.",
    observed: `r = ${fmt(r)} between state of health and time.`,
    verdict,
    consequence:
      verdict === "coherent"
        ? "SoH declines over time, so a fitted degradation trend is meaningful."
        : verdict === "implausible"
          ? "SoH rises over time, which no cell does — the channel is corrupt and remaining-life estimates are meaningless."
          : "SoH is time-independent noise, so a fitted degradation trend would be an artefact. This dashboard reports fit quality (R²) and declines to draw a trend line it cannot support.",
  };
}

function checkCurrentStatus(events: readonly IndexedEvent[]): PhysicsCheck {
  const r = pearson(
    events.map((e) => Math.sign(e.metrics.current)),
    events.map((e) => (e.status === "charging" ? 1 : e.status === "discharging" ? -1 : 0)),
  );
  const verdict: Verdict = r > 0.5 ? "coherent" : r < -0.5 ? "implausible" : "inconclusive";
  return {
    id: "current-status",
    law: "Sign convention: current is positive into the cell (charging) and negative out of it (discharging).",
    expectation: "Positive correlation between current sign and status, r > 0.",
    observed: `r = ${fmt(r)} between current sign and reported status.`,
    verdict,
    consequence:
      verdict === "coherent"
        ? "Current sign agrees with reported status, so status-based filtering is reliable."
        : "Current sign contradicts reported status, so status labels cannot be trusted for filtering or cycle counting.",
  };
}

function checkChargeMonotonicity(events: readonly IndexedEvent[]): PhysicsCheck {
  // events for a single battery arrive sorted; for a mixed fleet we compare
  // consecutive readings within each battery.
  const byBattery = new Map<string, IndexedEvent[]>();
  for (const e of events) {
    const g = byBattery.get(e.battery_id);
    if (g) g.push(e);
    else byBattery.set(e.battery_id, [e]);
  }
  let chargeSteps = 0;
  let falling = 0;
  for (const group of byBattery.values()) {
    const sorted = [...group].sort((a, b) => a.ts - b.ts);
    for (let i = 1; i < sorted.length; i++) {
      const curr = sorted[i];
      const prev = sorted[i - 1];
      if (curr === undefined || prev === undefined) continue;
      if (curr.status === "charging") {
        chargeSteps++;
        if (curr.metrics.state_of_charge < prev.metrics.state_of_charge) falling++;
      }
    }
  }
  const pct = chargeSteps === 0 ? 0 : (100 * falling) / chargeSteps;
  const verdict: Verdict =
    chargeSteps === 0 ? "inconclusive" : pct < 5 ? "coherent" : pct < 25 ? "inconclusive" : "implausible";
  return {
    id: "charge-monotonicity",
    law: "State of charge rises while the cell is charging; charge accumulates, it does not leak away mid-charge.",
    expectation: "≈0% of charging steps show SoC falling.",
    observed: `${falling}/${chargeSteps} charging steps (${pct.toFixed(1)}%) show SoC falling.`,
    verdict,
    consequence:
      verdict === "coherent"
        ? "SoC integrates cleanly under charge, so Equivalent Full Cycles is an accurate usage measure."
        : "ΔSoC is dominated by noise, not real charge transfer, so Equivalent Full Cycles is reported as an upper bound rather than a count.",
  };
}
