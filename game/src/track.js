// Ember Circuit — one clear job: the track. A closed Catmull-Rom spline through
// the control points, sampled into a centreline, with the helpers the race needs:
// nearest sample, distance from the centreline, curvature ahead, and the
// start/finish line. Nothing here knows about cars or drawing.
import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const samples = [];
  const per = TRACK.samples / n;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k += 1) samples.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  const count = samples.length;
  // Cumulative length and the tangent at every sample.
  const cum = new Float64Array(count + 1);
  const tangent = [];
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    cum[i + 1] = cum[i] + len;
    tangent.push([dx / len, dy / len]);
  }
  const length = cum[count];
  // Curvature at each sample: the turn of the tangent over the next few samples.
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const t0 = tangent[i];
    const t1 = tangent[(i + 6) % count];
    const cross = t0[0] * t1[1] - t0[1] * t1[0];
    const dot = t0[0] * t1[0] + t0[1] * t1[1];
    curve[i] = Math.atan2(cross, dot);
  }
  // World bounds, for the camera and the minimap.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of samples) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const api = {
    samples,
    count,
    length,
    curve,
    tangent,
    bounds: { minX: minX - 160, minY: minY - 160, maxX: maxX + 160, maxY: maxY + 160 },
    // Point on the centreline `dist` world pixels ahead of sample `index`
    // (negative `dist` walks backwards, which is how the grid sits behind
    // the start/finish line).
    pointAt(index, dist) {
      const i = ((index % count) + count) % count;
      // Linear scan is fine: lookahead is short and the spline is dense.
      if (dist >= 0) {
        let j = i;
        let walked = 0;
        while (walked < dist && j - i < count) {
          const a = samples[j % count];
          const b = samples[(j + 1) % count];
          const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (walked + seg >= dist) {
            const f = seg === 0 ? 0 : (dist - walked) / seg;
            return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, index: (j + 1) % count };
          }
          walked += seg;
          j += 1;
        }
        return { x: samples[j % count][0], y: samples[j % count][1], index: j % count };
      }
      let j = i;
      let walked = 0;
      while (walked < -dist && i - j < count) {
        const a = samples[(((j - 1) % count) + count) % count];
        const b = samples[((j % count) + count) % count];
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (walked + seg >= -dist) {
          const f = seg === 0 ? 0 : (-dist - walked) / seg;
          return { x: b[0] + (a[0] - b[0]) * f, y: b[1] + (a[1] - b[1]) * f, index: (((j - 1) % count) + count) % count };
        }
        walked += seg;
        j -= 1;
      }
      return { x: samples[((j % count) + count) % count][0], y: samples[((j % count) + count) % count][1], index: ((j % count) + count) % count };
    },
    // Nearest centreline sample to (x, y), searching around a hint index first.
    nearest(x, y, hint) {
      const start = hint === undefined ? 0 : hint;
      let best = start % count;
      let bestD = Infinity;
      // Coarse sweep every 6th sample, then refine around the winner.
      for (let i = 0; i < count; i += 6) {
        const s = samples[i];
        const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      for (let k = -8; k <= 8; k += 1) {
        const i = (best + k + count) % count;
        const s = samples[i];
        const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      const s = samples[best];
      const t = tangent[best];
      // Signed sideways distance from the centreline (positive = left of travel).
      const side = (x - s[0]) * -t[1] + (y - s[1]) * t[0];
      return { index: best, dist: Math.sqrt(bestD), side, along: cum[best] };
    },
    // Sharpest turn (absolute curvature) within `ahead` samples of `index`.
    maxCurveAhead(index, ahead) {
      let worst = 0;
      for (let k = 0; k < ahead; k += 1) {
        const c = Math.abs(curve[(index + k) % count]);
        if (c > worst) worst = c;
      }
      return worst;
    },
  };
  return api;
}
