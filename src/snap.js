// Fangmodul: Raster, Endpunkte, auf Wand, Orthogonal, Schnittpunkte.

import {
  dist, dist2, sub, add, mul, norm, perp, dot, projectOnSegment,
  snapToStep, clamp,
} from './geometry.js';

export const GRID_SIZE = 100; // 10 cm Raster
export const SNAP_PX = 14;     // Fangtoleranz in Bildschirmpixel

export class Snap {
  constructor(store, view, options) {
    this.store = store;
    this.view = view;
    this.options = options; // { grid, endpoint, wall, ortho }
    this.fromPoint = null;   // letzter Setzpunkt (für Ortho/Längenfang)
    this.lastSnap = null;    // letztes Snap-Ergebnis (zur Visualisierung)
  }

  setFrom(point) { this.fromPoint = point ? { ...point } : null; }

  // Liefert {point, snapped, kind, ref} für eine Weltposition.
  // Priorität: Endpunkt > Wand > Raster > Ortho > frei.
  snap(worldPoint, opts = {}) {
    const tol = this.view.screenDistance(opts.tolerancePx ?? SNAP_PX);

    // 1) Endpunkt-Fang (höchste Priorität): Wand-Endpunkte, Polylinien-Vertices
    let bestEnd = null;
    if (this.options.endpoint && !opts.noEndpoint) {
      for (const w of this.store.state.walls.values()) {
        for (const ep of ['p1', 'p2']) {
          const d = dist(worldPoint, w[ep]);
          if (d < tol && (!bestEnd || d < bestEnd.distance)) {
            bestEnd = { point: { ...w[ep] }, snapped: true, kind: 'endpoint', distance: d, ref: { wallId: w.id, endpoint: ep } };
          }
        }
      }
      for (const s of this.store.state.shapes.values()) {
        if (s.type === 'polyline' || s.type === 'rectangle') {
          const pts = s.type === 'rectangle' ? rectCorners(s) : s.points;
          for (const p of pts) {
            const d = dist(worldPoint, p);
            if (d < tol && (!bestEnd || d < bestEnd.distance)) {
              bestEnd = { point: { ...p }, snapped: true, kind: 'endpoint', distance: d, ref: { shapeId: s.id } };
            }
          }
        }
      }
    }
    if (bestEnd) { this.lastSnap = bestEnd; return bestEnd; }

    // 2) Auf-Wand-Fang
    let bestWall = null;
    if (this.options.wall && !opts.noWall) {
      for (const w of this.store.state.walls.values()) {
        const pr = projectOnSegment(worldPoint, w.p1, w.p2);
        if (pr.distance < tol && (!bestWall || pr.distance < bestWall.distance)) {
          bestWall = { point: pr.point, snapped: true, kind: 'wall', distance: pr.distance, ref: { wallId: w.id, t: pr.t } };
        }
      }
    }
    if (bestWall) { this.lastSnap = bestWall; return bestWall; }

    // 3) Raster-Fang
    if (this.options.grid) {
      const gridSize = GRID_SIZE;
      const snapped = {
        x: snapToStep(worldPoint.x, gridSize),
        y: snapToStep(worldPoint.y, gridSize),
      };
      const d = dist(worldPoint, snapped);
      if (d < tol) {
        const res = { point: snapped, snapped: true, kind: 'grid', distance: d, ref: null };
        this.lastSnap = res;
        return res;
      }
    }

    // 4) Ortho relativ zum Bezugspunkt (z. B. erster Wandpunkt)
    if (this.options.ortho && this.fromPoint && !opts.noOrtho) {
      const orthoPoint = applyOrtho(this.fromPoint, worldPoint);
      const res = { point: orthoPoint, snapped: true, kind: 'ortho', distance: 0, ref: null };
      this.lastSnap = res;
      return res;
    }

    const res = { point: worldPoint, snapped: false, kind: 'free', distance: Infinity, ref: null };
    this.lastSnap = res;
    return res;
  }

  // Schnellfang ohne Speicherung (für ständige Mausverfolgung).
  getPoint(worldPoint, opts) { return this.snap(worldPoint, opts); }
}

// Erzeugt einen ortho-eingeschränkten Endpunkt: Bewegung entlang horizontaler oder vertikaler Achse.
export function applyOrtho(from, candidate) {
  const dx = candidate.x - from.x;
  const dy = candidate.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    return { x: candidate.x, y: from.y };
  }
  return { x: from.x, y: candidate.y };
}

function rectCorners(rect) {
  // rectangle shape stored as {p1, p2}
  const { p1, p2 } = rect;
  return [
    { x: p1.x, y: p1.y },
    { x: p2.x, y: p1.y },
    { x: p2.x, y: p2.y },
    { x: p1.x, y: p2.y },
  ];
}
