import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TrendChart } from "./TrendChart";
import type { Point } from "../../domain/downsample";

const series = (n: number): Point[] =>
  Array.from({ length: n }, (_, i) => ({ x: Date.UTC(2024, 0, 1) + i * 3600_000, y: 30 + i }));

describe("TrendChart", () => {
  it("renders an empty state when there is no data", () => {
    render(<TrendChart title="Temperature" data={[]} />);
    expect(screen.getByText(/no readings/i)).toBeInTheDocument();
  });

  it("renders a loading skeleton", () => {
    const { container } = render(<TrendChart title="Temperature" data={series(10)} loading />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("draws discrete dots for a sparse series (below the threshold)", () => {
    render(<TrendChart title="Temperature" data={series(3)} sparseThreshold={60} />);
    const chart = screen.getByTestId("trend-chart");
    expect(chart.getAttribute("data-sparse")).toBe("true");
    // Recharts renders dots as <circle> elements once ResizeObserver is stubbed.
    expect(chart.querySelectorAll("circle.recharts-dot").length).toBeGreaterThan(0);
  });

  it("does not force dots for a dense series", () => {
    render(<TrendChart title="Temperature" data={series(120)} sparseThreshold={60} />);
    const chart = screen.getByTestId("trend-chart");
    expect(chart.getAttribute("data-sparse")).toBe("false");
  });

  it("draws a regression line ONLY when a trendLine is provided (significant fit)", () => {
    // no trendLine -> no reference line (the honest rendering for noise)
    const { container: noTrend } = render(<TrendChart title="SoH" data={series(120)} />);
    expect(noTrend.querySelector(".recharts-reference-line")).toBeNull();

    // trendLine provided -> reference line drawn
    const { container: withTrend } = render(
      <TrendChart title="SoH" data={series(120)} trendLine={{ slope: 0, intercept: 90 }} />,
    );
    expect(withTrend.querySelector(".recharts-reference-line")).not.toBeNull();
  });
});
