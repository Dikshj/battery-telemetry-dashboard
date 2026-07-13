import { describe, it, expect } from "vitest";
import { lttb, type Point } from "./downsample";

const flatWithSpike = (n: number, spikeIndex: number, spikeY: number): Point[] =>
  Array.from({ length: n }, (_, i) => ({ x: i, y: i === spikeIndex ? spikeY : 0 }));

describe("lttb", () => {
  it("preserves the first and last points", () => {
    const data: Point[] = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: Math.sin(i) }));
    const out = lttb(data, 100);
    expect(out[0]).toEqual(data[0]);
    expect(out[out.length - 1]).toEqual(data[data.length - 1]);
  });

  it("produces exactly `threshold` points", () => {
    const data: Point[] = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: i }));
    expect(lttb(data, 100)).toHaveLength(100);
    expect(lttb(data, 600)).toHaveLength(600);
  });

  it("preserves a spike that nth-point sampling provably drops", () => {
    const data = flatWithSpike(1000, 501, 999);
    // nth-point sampling every 10th index visits 0,10,20,... and never 501.
    const nth = data.filter((_, i) => i % 10 === 0);
    expect(nth.some((p) => p.y === 999)).toBe(false);
    // LTTB keeps the extremum.
    const out = lttb(data, 100);
    expect(out.some((p) => p.y === 999)).toBe(true);
  });

  it("passes through unchanged when threshold >= n", () => {
    const data: Point[] = Array.from({ length: 50 }, (_, i) => ({ x: i, y: i }));
    expect(lttb(data, 50)).toEqual(data);
    expect(lttb(data, 600)).toEqual(data);
  });

  it("passes through when threshold < 3", () => {
    const data: Point[] = Array.from({ length: 50 }, (_, i) => ({ x: i, y: i }));
    expect(lttb(data, 2)).toEqual(data);
  });

  it("handles non-uniform x spacing", () => {
    const xs = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256];
    const data: Point[] = xs.map((x) => ({ x, y: Math.sqrt(x) }));
    const out = lttb(data, 5);
    expect(out).toHaveLength(5);
    expect(out[0]).toEqual(data[0]);
    expect(out[4]).toEqual(data[9]);
    // x must remain strictly increasing (order preserved)
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1];
      const b = out[i];
      if (a && b) expect(b.x).toBeGreaterThan(a.x);
    }
  });
});
