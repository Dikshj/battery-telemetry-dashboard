import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { IntegrityCheck } from "./IntegrityCheck";
import type { PhysicsCheck, Verdict } from "../../domain/physics";

const check = (verdict: Verdict): PhysicsCheck => ({
  id: "voltage-soc",
  law: "Open-circuit voltage rises with state of charge.",
  expectation: "Strong positive correlation, r ≈ +0.9.",
  observed: "r = -0.007 between voltage and state of charge.",
  verdict,
  consequence: "Voltage carries no information about SoC, so OCV-based SoC estimates are fiction.",
});

describe("IntegrityCheck", () => {
  it("renders the law, expectation, observed value and consequence", () => {
    render(<IntegrityCheck check={check("implausible")} />);
    expect(screen.getByText(/Open-circuit voltage rises/)).toBeInTheDocument();
    expect(screen.getByText(/Strong positive correlation/)).toBeInTheDocument();
    expect(screen.getByText(/r = -0.007/)).toBeInTheDocument();
    expect(screen.getByText(/OCV-based SoC estimates are fiction/)).toBeInTheDocument();
  });

  it("conveys each verdict by TEXT, not colour alone", () => {
    const { rerender } = render(<IntegrityCheck check={check("coherent")} />);
    expect(screen.getByText("Coherent")).toBeInTheDocument();

    rerender(<IntegrityCheck check={check("implausible")} />);
    expect(screen.getByText("Implausible")).toBeInTheDocument();

    rerender(<IntegrityCheck check={check("inconclusive")} />);
    expect(screen.getByText("Inconclusive")).toBeInTheDocument();
  });

  it("pairs the verdict label with an icon glyph (colour + icon + text)", () => {
    const { container } = render(<IntegrityCheck check={check("coherent")} />);
    const badge = container.querySelector(".badge.verdict-coherent");
    expect(badge).not.toBeNull();
    // a glyph element accompanies the text label
    expect(badge?.querySelector(".glyph")).not.toBeNull();
    expect(badge?.textContent).toMatch(/Coherent/);
  });
});
