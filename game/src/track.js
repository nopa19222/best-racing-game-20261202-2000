// Track geometry: a closed Catmull-Rom spline through the control points,
// sampled into a dense centreline with per-sample curvature and cumulative
// distance, so cars can ask "where am I on the lap" and "how sharp is the
// corner ahead".

import { TRACK_POINTS, TRACK_HALF_WIDTH, RUNOFF_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline: points every ~4 world units.
function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const STEPS_PER_SEGMENT = 24;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < STEPS_PER_SEGMENT; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / STEPS_PER_SEGMENT));
    }
  }
  // Cumulative distance and heading per sample (build a fresh array of
  // objects; the raw coordinate pairs are still needed while we walk).
  const out = [];
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    out.push({ x: a[0], y: a[1], dist: total, heading: Math.atan2(dy, dx), seg });
    total += seg;
  }
  const m = out.length;
  // Curvature: heading change over the next 40 units, signed.
  for (let i = 0; i < m; i++) {
    const ahead = out[(i + 10) % m];
    let dh = ahead.heading - out[i].heading;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    let span = ahead.dist - out[i].dist;
    if (span <= 0) span += total;
    out[i].curvature = dh / Math.max(1, span);
  }
  return { samples: out, length: total };
}

export const TRACK = buildCentreline();

// Find the nearest centreline sample to a world point. A coarse grid keeps
// this cheap: samples are bucketed into 200-unit cells.
const CELL = 200;
const grid = new Map();
TRACK.samples.forEach((s, i) => {
  const key = `${Math.floor(s.x / CELL)},${Math.floor(s.y / CELL)}`;
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(i);
});

export function nearestSample(x, y) {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  let best = -1;
  let bestD = Infinity;
  for (let gx = cx - 1; gx <= cx + 1; gx++) {
    for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const bucket = grid.get(`${gx},${gy}`);
      if (!bucket) continue;
      for (const i of bucket) {
        const s = TRACK.samples[i];
        const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
  }
  if (best < 0) { // far outside the grid: fall back to a full scan
    TRACK.samples.forEach((s, i) => {
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    });
  }
  return { index: best, sample: TRACK.samples[best], lateral: Math.sqrt(bestD) };
}

// Progress along the lap (0..length), signed lateral offset, and whether the
// point is on asphalt, runoff, or beyond the barrier.
export function trackPosition(x, y) {
  const { index, sample, lateral } = nearestSample(x, y);
  // Signed lateral offset: cross product of heading with (point - sample).
  const dx = x - sample.x;
  const dy = y - sample.y;
  const nx = -Math.sin(sample.heading);
  const ny = Math.cos(sample.heading);
  const signed = dx * nx + dy * ny;
  const absLat = Math.abs(signed);
  let surface = 'asphalt';
  if (absLat > TRACK_HALF_WIDTH + RUNOFF_WIDTH) surface = 'wall';
  else if (absLat > TRACK_HALF_WIDTH) surface = 'runoff';
  return { index, sample, progress: sample.dist, lateral: signed, absLat, surface };
}

// Sample `ahead` metres further along the lap from a sample index.
export function sampleAhead(index, ahead) {
  const target = TRACK.samples[index].dist + ahead;
  const wrapped = ((target % TRACK.length) + TRACK.length) % TRACK.length;
  // Binary search on dist (samples are in dist order).
  let lo = 0;
  let hi = TRACK.samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (TRACK.samples[mid].dist < wrapped) lo = mid + 1; else hi = mid;
  }
  return TRACK.samples[lo];
}

// The sharpest curvature in the next `ahead` metres: what the driver must
// brake for. Returns the corner's target speed for a given grip.
export function cornerAhead(index, ahead, grip) {
  let worst = 0;
  let worstAt = 0;
  const step = 4;
  const steps = Math.ceil(ahead / step);
  for (let k = 0; k < steps; k++) {
    const s = sampleAhead(index, k * step);
    const c = Math.abs(s.curvature);
    if (c > worst) { worst = c; worstAt = k * step; }
  }
  // v = sqrt(grip * lateralAccel / curvature); lateral accel ~ grip * 9.8 * scale.
  const target = worst <= 0.0005 ? Infinity : Math.sqrt((grip * 11) / worst);
  return { curvature: worst, at: worstAt, targetSpeed: target };
}

// Track bounds for the camera and minimap.
export function trackBounds() {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of TRACK.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX, minY, maxX, maxY };
}
