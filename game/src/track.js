// Ember Coast Grand Prix — circuit geometry.
// The control points from config.js are smoothed with a Catmull-Rom spline into a
// dense centreline. Everything else (rendering, physics, lap counting) works off
// this centreline: distance along the track, nearest point, and off-track tests.

import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

// Number of interpolated samples between each pair of control points.
const SAMPLES_PER_SEGMENT = 42;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the closed centreline: an array of {x, y, s, angle} where s is the
// distance along the track from the start/finish line and angle is the tangent.
export function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k++) {
      raw.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const line = [];
  let s = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    line.push({ x: a[0], y: a[1], s, angle });
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return { points: line, length: s };
}

// Find the centreline sample nearest to (x, y), searching around a hint index
// first so the call stays cheap during the race loop.
export function nearestSample(line, x, y, hint) {
  const pts = line.points;
  const count = pts.length;
  let best = hint % count;
  let bestD2 = Infinity;
  const window = 60;
  for (let k = -window; k <= window; k++) {
    const i = (hint + k + count * 2) % count;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  // If the window search landed far away (teleport / first frame), scan all.
  if (bestD2 > 220 * 220) {
    for (let i = 0; i < count; i++) {
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD2), point: pts[best] };
}

// True when the car is on the asphalt (within the half width plus a small margin).
export function isOnTrack(line, x, y, hint) {
  const near = nearestSample(line, x, y, hint);
  return { onTrack: near.distance <= TRACK_HALF_WIDTH + 6, near };
}

// Curvature ahead of a sample: the angle change over the next stretch, used by
// the AI to decide its cornering speed. Positive means a left-hander.
export function curvatureAhead(line, index, lookAheadSamples) {
  const pts = line.points;
  const count = pts.length;
  const a0 = pts[index].angle;
  const a1 = pts[(index + lookAheadSamples) % count].angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Position of a grid slot behind the start line, for the race start.
export function gridSlot(line, slot) {
  const pts = line.points;
  const count = pts.length;
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  const idx = (count - 26 - row * 34 + count) % count;
  const p = pts[idx];
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const lateral = (col === 0 ? -20 : 20);
  return { x: p.x + nx * lateral, y: p.y + ny * lateral, angle: p.angle, index: idx };
}
