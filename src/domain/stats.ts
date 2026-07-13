// Pure statistics used by physics.ts and analytics.ts. Implemented here (not
// pulled from a library) so the behaviour on the edge cases that matter —
// zero variance, empty input — is explicit and unit-tested.

/**
 * Pearson product-moment correlation coefficient.
 * Returns 0 (not NaN) when either series has zero variance, so a constant
 * channel never divides by zero and never poisons a downstream verdict.
 */
export function pearson(xs: readonly number[], ys: readonly number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return 0;

  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    sx += x;
    sy += y;
  }
  const mx = sx / n;
  const my = sy / n;

  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    const dx = x - mx;
    const dy = y - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }

  const denom = Math.sqrt(vx * vy);
  return denom === 0 ? 0 : cov / denom;
}

export interface LinearFit {
  slope: number; // dy/dx in the units supplied
  intercept: number;
  rSquared: number; // fraction of variance in y explained; 0 when undefined
}

/**
 * Ordinary least squares fit of y against x.
 * Returns a flat line (slope 0, rSquared 0) when there are fewer than two
 * points or x has zero variance — an unfittable input yields "no trend", never
 * a divide-by-zero or a NaN slope.
 */
export function linearRegression(xs: readonly number[], ys: readonly number[]): LinearFit {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return { slope: 0, intercept: n === 1 ? (ys[0] ?? 0) : 0, rSquared: 0 };

  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    sx += x;
    sy += y;
  }
  const mx = sx / n;
  const my = sy / n;

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    const dx = x - mx;
    sxx += dx * dx;
    sxy += dx * (y - my);
  }
  if (sxx === 0) return { slope: 0, intercept: my, rSquared: 0 };

  const slope = sxy / sxx;
  const intercept = my - slope * mx;

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    const predicted = slope * x + intercept;
    ssRes += (y - predicted) ** 2;
    ssTot += (y - my) ** 2;
  }
  const rSquared = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return { slope, intercept, rSquared };
}

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

export function median(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  const lo = sorted[mid - 1];
  const hi = sorted[mid];
  if (lo === undefined || hi === undefined) return 0;
  return (lo + hi) / 2;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
