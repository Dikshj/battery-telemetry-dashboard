/**
 * Largest-Triangle-Three-Buckets.
 *
 * Chosen over nth-point sampling because this is a *temperature and voltage* dashboard:
 * the whole point of the chart is to show the spike. Nth-point sampling drops any spike
 * that doesn't land on a sampled index, so a thermal excursion can vanish entirely at
 * 25k -> 600. LTTB selects, per bucket, the point that forms the largest triangle with
 * the previously kept point and the next bucket's centroid — which is exactly the point
 * that carries the most visual information, so extrema survive.
 *
 * Generic over the element type: returns the original objects, not projected {x,y} pairs.
 * x() must return epoch ms — timestamps here are NOT uniformly spaced.
 */
export function lttb<T>(
  points: readonly T[],
  threshold: number,
  x: (point: T) => number,
  y: (point: T) => number,
): T[] {
  const n = points.length;
  if (threshold >= n || threshold < 3) return [...points];

  const first = points[0];
  const last = points[n - 1];
  if (first === undefined || last === undefined) return [...points];

  const sampled: T[] = [first];
  // Interior is split into threshold-2 buckets; first and last are kept verbatim.
  const bucketSize = (n - 2) / (threshold - 2);
  let anchor = first;

  for (let i = 0; i < threshold - 2; i++) {
    const bucketStart = Math.floor(i * bucketSize) + 1;
    const bucketEnd = Math.min(Math.floor((i + 1) * bucketSize) + 1, n - 1);

    // Centroid of the *next* bucket forms the third vertex of the triangle.
    const nextStart = bucketEnd;
    const nextEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, n - 1);
    let avgX = 0;
    let avgY = 0;
    let count = 0;
    for (let j = nextStart; j < nextEnd; j++) {
      const point = points[j];
      if (point === undefined) continue;
      avgX += x(point);
      avgY += y(point);
      count++;
    }
    if (count === 0) {
      // Final bucket has no successor: anchor the triangle on the last point.
      avgX = x(last);
      avgY = y(last);
    } else {
      avgX /= count;
      avgY /= count;
    }

    const anchorX = x(anchor);
    const anchorY = y(anchor);

    let bestArea = -1;
    let best: T | undefined;
    for (let j = bucketStart; j < bucketEnd; j++) {
      const candidate = points[j];
      if (candidate === undefined) continue;
      const area = Math.abs(
        (anchorX - avgX) * (y(candidate) - anchorY) -
          (anchorX - x(candidate)) * (avgY - anchorY),
      );
      if (area > bestArea) {
        bestArea = area;
        best = candidate;
      }
    }

    if (best !== undefined) {
      sampled.push(best);
      anchor = best;
    }
  }

  sampled.push(last);
  return sampled;
}

export const CHART_POINT_BUDGET = 600;
