import "@testing-library/jest-dom/vitest";

/**
 * jsdom has no ResizeObserver and reports every element as 0x0. Recharts'
 * ResponsiveContainer relies on both, so without this every chart under test renders
 * an empty container and any assertion about its contents fails misleadingly.
 * The stub reports a fixed viewport immediately on observe().
 */
const TEST_VIEWPORT = { width: 600, height: 200 };

class ResizeObserverStub implements ResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element): void {
    const entry = {
      target,
      contentRect: { ...TEST_VIEWPORT, top: 0, left: 0, bottom: 200, right: 600, x: 0, y: 0 },
    } as unknown as ResizeObserverEntry;
    this.callback([entry], this);
  }

  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver = ResizeObserverStub;
