export interface Point {
  x: number;
  y: number;
}

/**
 * Largest-Triangle-Three-Buckets downsampling.
 *
 * This is a *temperature* dashboard: the whole reason to look at the chart is to
 * find the thermal excursion. Nth-point sampling drops any spike that does not
 * land on a sampled index; LTTB keeps the point in each bucket that forms the
 * largest triangle with the previously kept point and the next bucket's
 * centroid — i.e. the point carrying the most visual information — so extrema
 * survive. First and last points are always preserved.
 *
 * Passes through unchanged when `threshold >= data.length` or `threshold < 3`.
 */
export function lttb(data: readonly Point[], threshold: number): Point[] {
  const n = data.length;
  if (threshold >= n || threshold < 3) return data.slice();

  const first = data[0];
  const last = data[n - 1];
  if (first === undefined || last === undefined) return data.slice();

  const sampled: Point[] = [first];
  const bucketSize = (n - 2) / (threshold - 2);
  let a = 0; // index of the last kept point

  for (let i = 0; i < threshold - 2; i++) {
    // Average point of the NEXT bucket (used as the far vertex of the triangle).
    const nextStart = Math.floor((i + 1) * bucketSize) + 1;
    const nextEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, n);
    let avgX = 0;
    let avgY = 0;
    let count = 0;
    for (let j = nextStart; j < nextEnd; j++) {
      const p = data[j];
      if (p === undefined) continue;
      avgX += p.x;
      avgY += p.y;
      count++;
    }
    if (count > 0) {
      avgX /= count;
      avgY /= count;
    }

    // Point of the CURRENT bucket that maximises triangle area with (a, next-avg).
    const rangeStart = Math.floor(i * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor((i + 1) * bucketSize) + 1, n);
    const pointA = data[a];
    if (pointA === undefined) continue;

    let maxArea = -1;
    let chosen = rangeStart;
    for (let j = rangeStart; j < rangeEnd; j++) {
      const p = data[j];
      if (p === undefined) continue;
      const area = Math.abs(
        (pointA.x - avgX) * (p.y - pointA.y) - (pointA.x - p.x) * (avgY - pointA.y),
      );
      if (area > maxArea) {
        maxArea = area;
        chosen = j;
      }
    }
    const chosenPoint = data[chosen];
    if (chosenPoint !== undefined) sampled.push(chosenPoint);
    a = chosen;
  }

  sampled.push(last);
  return sampled;
}
