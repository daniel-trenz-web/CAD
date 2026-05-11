// 2D-Vektor- und Geometriehelfer. Alle Koordinaten sind in Weltkoordinaten (mm).

export const v = (x, y) => ({ x, y });
export const clone = (a) => ({ x: a.x, y: a.y });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
export const neg = (a) => ({ x: -a.x, y: -a.y });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const len = (a) => Math.hypot(a.x, a.y);
export const len2 = (a) => a.x * a.x + a.y * a.y;
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const dist2 = (a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return dx * dx + dy * dy;
};
export const norm = (a) => {
  const l = Math.hypot(a.x, a.y);
  return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};
// 90° CCW rotation. Used as wall normal direction.
export const perp = (a) => ({ x: -a.y, y: a.x });
export const angle = (a) => Math.atan2(a.y, a.x);
export const eq = (a, b, eps = 1e-6) =>
  Math.abs(a.x - b.x) < eps && Math.abs(a.y - b.y) < eps;
export const lerp = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

// Project point p onto segment [a, b]. Returns {t, point, distance}.
// t is clamped to [0, 1].
export function projectOnSegment(p, a, b) {
  const ab = sub(b, a);
  const len2ab = dot(ab, ab);
  if (len2ab < 1e-9) return { t: 0, point: clone(a), distance: dist(p, a) };
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / len2ab));
  const point = add(a, mul(ab, t));
  return { t, point, distance: dist(p, point) };
}

// Project point p onto infinite line through a in direction d.
export function projectOnLine(p, a, d) {
  const dd = dot(d, d);
  if (dd < 1e-9) return { t: 0, point: clone(a) };
  const t = dot(sub(p, a), d) / dd;
  return { t, point: add(a, mul(d, t)) };
}

// Intersection of two infinite lines defined by (point, direction).
// Returns the intersection point or null if parallel.
export function lineLineIntersect(p1, d1, p2, d2) {
  const denom = cross(d1, d2);
  if (Math.abs(denom) < 1e-9) return null;
  const diff = sub(p2, p1);
  const t = cross(diff, d2) / denom;
  return add(p1, mul(d1, t));
}

// Segment-segment intersection. Returns {point, t, u} or null.
export function segSegIntersect(a, b, c, d) {
  const r = sub(b, a);
  const s = sub(d, c);
  const denom = cross(r, s);
  if (Math.abs(denom) < 1e-9) return null;
  const t = cross(sub(c, a), s) / denom;
  const u = cross(sub(c, a), r) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { point: add(a, mul(r, t)), t, u };
}

// Rotate v by angle (radians).
export function rotate(p, angleRad) {
  const c = Math.cos(angleRad), s = Math.sin(angleRad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

// Format a length in mm to a user-readable string using the given unit ('cm' | 'mm' | 'm').
export function formatLength(mm, unit = 'cm', precision = null) {
  if (unit === 'mm') {
    const p = precision ?? 0;
    return mm.toFixed(p).replace('.', ',');
  }
  if (unit === 'm') {
    const p = precision ?? 2;
    return (mm / 1000).toFixed(p).replace('.', ',');
  }
  // cm default
  const p = precision ?? 1;
  return (mm / 10).toFixed(p).replace('.', ',');
}

// Round to a multiple of `step`.
export const snapToStep = (v, step) => Math.round(v / step) * step;

// Clamp value.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Sign function but with a defined behavior on zero.
export const sign = (v) => (v >= 0 ? 1 : -1);

// Polygon centroid (assumes simple polygon).
export function polygonCentroid(pts) {
  if (pts.length === 0) return { x: 0, y: 0 };
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
    const f = p1.x * p2.y - p2.x * p1.y;
    cx += (p1.x + p2.x) * f;
    cy += (p1.y + p2.y) * f;
    a += f;
  }
  if (Math.abs(a) < 1e-9) {
    return pts.reduce((s, p) => ({ x: s.x + p.x / pts.length, y: s.y + p.y / pts.length }), { x: 0, y: 0 });
  }
  a *= 0.5;
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

// Bounding box of a list of points.
export function bboxOfPoints(pts, pad = 0) {
  if (!pts.length) return { min: v(-pad, -pad), max: v(pad, pad) };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    min: { x: minX - pad, y: minY - pad },
    max: { x: maxX + pad, y: maxY + pad },
  };
}
