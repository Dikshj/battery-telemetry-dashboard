import { describe, it, expect } from "vitest";
import { resolveRange } from "./timeRange";

const anchor = Date.UTC(2024, 0, 12, 21, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

describe("resolveRange", () => {
  it("anchors 24h to the supplied anchor, not now", () => {
    expect(resolveRange("24h", anchor)).toEqual({ startMs: anchor - DAY, endMs: anchor });
  });
  it("anchors 7d to the supplied anchor", () => {
    expect(resolveRange("7d", anchor)).toEqual({ startMs: anchor - 7 * DAY, endMs: anchor });
  });
  it("returns an unbounded window for 'all'", () => {
    const r = resolveRange("all", anchor);
    expect(r.startMs).toBe(Number.NEGATIVE_INFINITY);
    expect(r.endMs).toBe(Number.POSITIVE_INFINITY);
  });
});
