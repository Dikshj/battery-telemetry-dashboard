import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
  it("renders the value variant with unit and precision", () => {
    render(<MetricCard label="Avg temperature" value={31.456} unit="°C" />);
    expect(screen.getByText("Avg temperature")).toBeInTheDocument();
    expect(screen.getByText("31.5")).toBeInTheDocument();
    expect(screen.getByText("°C")).toBeInTheDocument();
  });

  it("renders the loading variant with a skeleton and no value", () => {
    const { container } = render(<MetricCard label="Avg SoH" value={99} loading />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText("99.0")).not.toBeInTheDocument();
    expect(screen.getByText(/loading avg soh/i)).toBeInTheDocument();
  });

  it("renders a positive delta as an improvement", () => {
    const { container } = render(<MetricCard label="SoH" value={92} delta={1.2} />);
    expect(container.querySelector(".metric-delta.up")).not.toBeNull();
  });

  it("treats a falling value as an improvement when the metric is inverted", () => {
    const { container } = render(
      <MetricCard label="Temp" value={30} delta={-2} invertDelta />,
    );
    expect(container.querySelector(".metric-delta.up")).not.toBeNull();
  });

  it("renders a negative delta as a regression", () => {
    const { container } = render(<MetricCard label="SoH" value={84} delta={-3.4} />);
    expect(container.querySelector(".metric-delta.down")).not.toBeNull();
    expect(screen.getByText("3.4")).toBeInTheDocument(); // sign lives in the arrow
  });

  it("omits the delta row entirely when no delta is given", () => {
    const { container } = render(<MetricCard label="Batteries" value={50} precision={0} />);
    expect(container.querySelector(".metric-delta")).toBeNull();
  });

  it("accepts a string value without formatting it", () => {
    render(<MetricCard label="Status" value="charging" />);
    expect(screen.getByText("charging")).toBeInTheDocument();
  });
});
