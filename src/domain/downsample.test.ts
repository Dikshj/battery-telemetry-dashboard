import { describe, expect, it } from "vitest";
import { lttb } from "./downsample";

interface P { x: number; y: number }
const getX = (p: P) => p.x;
const getY = (p: P) => p.y;

const noisy = (n: number): P[] =>
  Array.from({ length: n }, (_, i) => ({ x: i * 1000, y: Math.sin(i / 7) * 10 }));

describe("lttb", () => {
  it("returns the input untouched when threshold >= length", () => {
    const points = noisy(50);
    expect(lttb(points, 50, getX, getY)).toEqual(points);
    expect(lttb(points, 999, getX, getY)).toEqual(points);
  });

  it("returns the input untouched for degenerate thresholds", () => {
    const points = noisy(50);
    expect(lttb(points, 2, getX, getY)).toEqual(points);
    expect(lttb(points, 0, getX, getY)).toEqual(points);
  });

  it("handles empty and single-point input", () => {
    expect(lttb<P>([], 100, getX, getY)).toEqual([]);
    const one: P[] = [{ x: 0, y: 1 }];
    expect(lttb(one, 100, getX, getY)).toEqual(one);
  });

  it("emits exactly `threshold` points", () => {
    const points = noisy(5000);
    expect(lttb(points, 600, getX, getY)).toHaveLength(600);
    expect(lttb(points, 3, getX, getY)).toHaveLength(3);
  });

  it("preserves the first and last points exactly", () => {
    const points = noisy(5000);
    const out = lttb(points, 400, getX, getY);
    expect(out[0]).toBe(points[0]);
    expect(out[out.length - 1]).toBe(points[points.length - 1]);
  });

  it("returns original object references, not projections", () => {
    const points = noisy(1000);
    const out = lttb(points, 100, getX, getY);
    for (const point of out) expect(points).toContain(point);
  });

  it("preserves a spike that nth-point sampling would drop", () => {
    // Flat line of 1000 points with one spike at index 501 — deliberately chosen so
    // that naive every-nth sampling (n=10) never lands on it.
    const points: P[] = Array.from({ length: 1000 }, (_, i) => ({ x: i * 1000, y: 0 }));
    const spikeAt = 501;
    points[spikeAt] = { x: spikeAt * 1000, y: 100 };

    const nth = points.filter((_, i) => i % 10 === 0);
    expect(nth.some((p) => p.y === 100)).toBe(false); // nth-point loses it

    const out = lttb(points, 100, getX, getY);
    expect(out.some((p) => p.y === 100)).toBe(true); // LTTB keeps it
  });

  it("preserves both extrema of a spike-and-dip series", () => {
    const points: P[] = Array.from({ length: 2000 }, (_, i) => ({ x: i * 1000, y: 0 }));
    points[733] = { x: 733 * 1000, y: 45 };
    points[1499] = { x: 1499 * 1000, y: -45 };

    const ys = lttb(points, 200, getX, getY).map(getY);
    expect(Math.max(...ys)).toBe(45);
    expect(Math.min(...ys)).toBe(-45);
  });

  it("keeps x monotonic with non-uniform spacing", () => {
    // Real telemetry is not evenly spaced. Bucketing is by index, not by time,
    // so this must still come out ordered.
    let t = 0;
    const points: P[] = Array.from({ length: 3000 }, (_, i) => {
      t += 1 + ((i * 37) % 500);
      return { x: t, y: Math.cos(i / 11) };
    });
    const out = lttb(points, 250, getX, getY);
    for (let i = 1; i < out.length; i++) {
      const prev = out[i - 1];
      const curr = out[i];
      if (prev === undefined || curr === undefined) throw new Error("unreachable");
      expect(curr.x).toBeGreaterThan(prev.x);
    }
  });
});
