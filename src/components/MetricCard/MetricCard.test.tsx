import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
  it("renders label, value and unit", () => {
    render(<MetricCard label="Avg SoH" value={91.2} unit="%" hint="fleet mean" />);
    expect(screen.getByText("Avg SoH")).toBeInTheDocument();
    expect(screen.getByText("91.2")).toBeInTheDocument();
    expect(screen.getByText("%")).toBeInTheDocument();
    expect(screen.getByText("fleet mean")).toBeInTheDocument();
  });

  it("shows a busy skeleton in the loading variant and hides the value", () => {
    const { container } = render(<MetricCard label="Avg SoH" value={91.2} loading />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.queryByText("91.2")).not.toBeInTheDocument();
  });

  it("applies the tone class", () => {
    const { container } = render(<MetricCard label="Temp" value={44} tone="danger" />);
    expect(container.querySelector(".tone-danger")).toBeInTheDocument();
  });
});
