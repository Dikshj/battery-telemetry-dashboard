import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { TrendChart } from "./TrendChart";

// ResponsiveContainer is sized by the ResizeObserver stub in src/test/setup.ts.

const at = (h: number) => Date.parse("2024-01-12T00:00:00Z") + h * 3600_000;

describe("TrendChart", () => {
  it("renders the empty state when the window contains no readings", () => {
    render(<TrendChart title="Temperature" points={[]} />);
    expect(screen.getByText(/no readings in range/i)).toBeInTheDocument();
  });

  it("renders the loading skeleton", () => {
    const { container } = render(<TrendChart title="Temperature" points={[]} loading />);
    expect(container.querySelector(".skeleton")).not.toBeNull();
    expect(screen.queryByText(/no readings in range/i)).not.toBeInTheDocument();
  });

  it("draws dots for a sparse series — a 1-point line is invisible", () => {
    // The real dataset's 24h window has a median of 2 readings per battery.
    const { container } = render(
      <TrendChart title="Temperature" points={[{ ts: at(0), value: 31.2 }]} />,
    );
    expect(container.querySelector(".recharts-dot")).not.toBeNull();
  });

  it("omits dots for a dense series", () => {
    const points = Array.from({ length: 300 }, (_, i) => ({ ts: at(i), value: 30 + (i % 5) }));
    const { container } = render(<TrendChart title="Temperature" points={points} />);
    expect(container.querySelector(".recharts-dot")).toBeNull();
  });
});
