// Auto-generated bundle. Do not edit; rebuild from src/.
(function () {
"use strict";
// === geometry.js ===
// 2D-Vektor- und Geometriehelfer. Alle Koordinaten sind in Weltkoordinaten (mm).

const v = (x, y) => ({ x, y });
const clone = (a) => ({ x: a.x, y: a.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
const neg = (a) => ({ x: -a.x, y: -a.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const len2 = (a) => a.x * a.x + a.y * a.y;
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const dist2 = (a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return dx * dx + dy * dy;
};
const norm = (a) => {
  const l = Math.hypot(a.x, a.y);
  return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};
// 90° CCW rotation. Used as wall normal direction.
const perp = (a) => ({ x: -a.y, y: a.x });
const angle = (a) => Math.atan2(a.y, a.x);
const eq = (a, b, eps = 1e-6) =>
  Math.abs(a.x - b.x) < eps && Math.abs(a.y - b.y) < eps;
const lerp = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

// Project point p onto segment [a, b]. Returns {t, point, distance}.
// t is clamped to [0, 1].
function projectOnSegment(p, a, b) {
  const ab = sub(b, a);
  const len2ab = dot(ab, ab);
  if (len2ab < 1e-9) return { t: 0, point: clone(a), distance: dist(p, a) };
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / len2ab));
  const point = add(a, mul(ab, t));
  return { t, point, distance: dist(p, point) };
}

// Project point p onto infinite line through a in direction d.
function projectOnLine(p, a, d) {
  const dd = dot(d, d);
  if (dd < 1e-9) return { t: 0, point: clone(a) };
  const t = dot(sub(p, a), d) / dd;
  return { t, point: add(a, mul(d, t)) };
}

// Intersection of two infinite lines defined by (point, direction).
// Returns the intersection point or null if parallel.
function lineLineIntersect(p1, d1, p2, d2) {
  const denom = cross(d1, d2);
  if (Math.abs(denom) < 1e-9) return null;
  const diff = sub(p2, p1);
  const t = cross(diff, d2) / denom;
  return add(p1, mul(d1, t));
}

// Segment-segment intersection. Returns {point, t, u} or null.
function segSegIntersect(a, b, c, d) {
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
function rotate(p, angleRad) {
  const c = Math.cos(angleRad), s = Math.sin(angleRad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

// Format a length in mm to a user-readable string using the given unit ('cm' | 'mm' | 'm').
function formatLength(mm, unit = 'cm', precision = null) {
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
const snapToStep = (v, step) => Math.round(v / step) * step;

// Clamp value.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Sign function but with a defined behavior on zero.
const sign = (v) => (v >= 0 ? 1 : -1);

// Polygon centroid (assumes simple polygon).
function polygonCentroid(pts) {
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
function bboxOfPoints(pts, pad = 0) {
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

// === view.js ===
// Kamera und Koordinatensystem.
// Welt: mm, y nach oben (mathematisch). Bildschirm: px, y nach unten.

class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.cx = 0;     // Weltzentrum-X (mm)
    this.cy = 0;     // Weltzentrum-Y (mm)
    this.zoom = 0.2; // px pro mm (1m = 200px)
    this.dpr = window.devicePixelRatio || 1;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.viewWidth = rect.width;
    this.viewHeight = rect.height;
  }

  // Weltkoordinaten → Bildschirmkoordinaten (CSS-Pixel).
  worldToScreen(p) {
    return {
      x: this.viewWidth / 2 + (p.x - this.cx) * this.zoom,
      y: this.viewHeight / 2 - (p.y - this.cy) * this.zoom,
    };
  }

  screenToWorld(p) {
    return {
      x: this.cx + (p.x - this.viewWidth / 2) / this.zoom,
      y: this.cy - (p.y - this.viewHeight / 2) / this.zoom,
    };
  }

  // Liefert Weltlänge eines Bildschirmpixels.
  screenDistance(pxDist) { return pxDist / this.zoom; }

  zoomAt(screenPoint, factor) {
    const world = this.screenToWorld(screenPoint);
    this.zoom *= factor;
    this.zoom = Math.min(Math.max(this.zoom, 0.001), 5);
    // Halte den Punkt unter dem Cursor stabil.
    const newWorld = this.screenToWorld(screenPoint);
    this.cx += world.x - newWorld.x;
    this.cy += world.y - newWorld.y;
  }

  panBy(dxScreen, dyScreen) {
    this.cx -= dxScreen / this.zoom;
    this.cy += dyScreen / this.zoom;
  }

  fitBounds(min, max, padding = 80) {
    if (!isFinite(min.x) || !isFinite(max.x)) return;
    const w = Math.max(max.x - min.x, 1);
    const h = Math.max(max.y - min.y, 1);
    const sx = (this.viewWidth - padding * 2) / w;
    const sy = (this.viewHeight - padding * 2) / h;
    this.zoom = Math.min(Math.max(Math.min(sx, sy), 0.001), 5);
    this.cx = (min.x + max.x) / 2;
    this.cy = (min.y + max.y) / 2;
  }
}

// === model.js ===
// Datenmodell und Befehlsverwaltung mit Undo/Redo.
// Alle Längenangaben in mm. Winkel in Radiant.


let _id = 0;
const uid = (prefix = 'e') => `${prefix}_${++_id}`;

const DEFAULT_WALL_THICKNESS = 240; // 24 cm
const DEFAULT_DOOR_WIDTH = 900;
const DEFAULT_WINDOW_WIDTH = 1200;

function createEmptyPlan() {
  return {
    name: 'Unbenannt',
    walls: new Map(),
    openings: new Map(), // doors and windows attached to walls
    shapes: new Map(),   // freie Polylinien, Rechtecke, Kreise
    texts: new Map(),
    dimensions: new Map(), // manuelle Bemaßungen
  };
}

// ---------------------------------------------------------------------------
// Store: hält Zustand, abonniert Listener, verwaltet Befehlsstapel.

class Store {
  constructor(initial = createEmptyPlan()) {
    this.state = initial;
    this.listeners = new Set();
    this.history = [];
    this.future = [];
    this.selection = new Set();
    this.maxHistory = 100;
  }

  // Subscribers receive (state, event).
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  notify(event = 'change') {
    for (const fn of this.listeners) fn(this.state, event);
  }

  // Ausführung einer Mutation mit Undo-Aufzeichnung.
  // mutator(state) -> returns inverse function (state) => void.
  execute(label, mutator) {
    const inverse = mutator(this.state);
    if (typeof inverse !== 'function') {
      throw new Error(`Command "${label}" did not return inverse function`);
    }
    this.history.push({ label, inverse });
    if (this.history.length > this.maxHistory) this.history.shift();
    this.future.length = 0;
    this.notify(label);
  }

  // Direkte Mutation ohne Undo (z. B. Auswahl).
  mutate(label, mutator) {
    mutator(this.state);
    this.notify(label);
  }

  undo() {
    const last = this.history.pop();
    if (!last) return;
    // Capture redo by running the inverse and storing its returned inverse
    const redo = last.inverse(this.state);
    this.future.push({ label: last.label, inverse: redo });
    this.notify('undo');
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    const undo = next.inverse(this.state);
    this.history.push({ label: next.label, inverse: undo });
    this.notify('redo');
  }

  // Selection helpers
  setSelection(ids) {
    this.selection = new Set(ids);
    this.notify('selection');
  }
  addToSelection(id) { this.selection.add(id); this.notify('selection'); }
  toggleSelection(id) {
    if (this.selection.has(id)) this.selection.delete(id);
    else this.selection.add(id);
    this.notify('selection');
  }
  clearSelection() {
    if (this.selection.size === 0) return;
    this.selection.clear();
    this.notify('selection');
  }
  isSelected(id) { return this.selection.has(id); }
}

// ---------------------------------------------------------------------------
// Befehle: Jeder Befehl gibt seine Inverse zurück, sodass Undo/Redo funktioniert.

const cmd = {
  addWall(wall) {
    return (state) => {
      state.walls.set(wall.id, wall);
      return () => {
        state.walls.delete(wall.id);
        return cmd.addWall(wall);
      };
    };
  },

  removeWall(id) {
    return (state) => {
      const wall = state.walls.get(id);
      if (!wall) return () => cmd.removeWall(id);
      state.walls.delete(id);
      // Verknüpfte Öffnungen auch entfernen
      const removedOpenings = [];
      for (const [oid, opening] of state.openings) {
        if (opening.wallId === id) {
          removedOpenings.push(opening);
          state.openings.delete(oid);
        }
      }
      return () => {
        state.walls.set(id, wall);
        for (const o of removedOpenings) state.openings.set(o.id, o);
        return cmd.removeWall(id);
      };
    };
  },

  updateWall(id, patch) {
    return (state) => {
      const wall = state.walls.get(id);
      if (!wall) return () => {};
      const before = { ...wall, p1: { ...wall.p1 }, p2: { ...wall.p2 } };
      Object.assign(wall, patch);
      if (patch.p1) wall.p1 = { ...patch.p1 };
      if (patch.p2) wall.p2 = { ...patch.p2 };
      return () => {
        const cur = state.walls.get(id);
        const inverse = { ...cur, p1: { ...cur.p1 }, p2: { ...cur.p2 } };
        Object.assign(cur, before);
        cur.p1 = { ...before.p1 };
        cur.p2 = { ...before.p2 };
        return cmd.updateWall(id, inverse);
      };
    };
  },

  addOpening(opening) {
    return (state) => {
      state.openings.set(opening.id, opening);
      return () => {
        state.openings.delete(opening.id);
        return cmd.addOpening(opening);
      };
    };
  },

  removeOpening(id) {
    return (state) => {
      const opening = state.openings.get(id);
      if (!opening) return () => cmd.removeOpening(id);
      state.openings.delete(id);
      return () => {
        state.openings.set(id, opening);
        return cmd.removeOpening(id);
      };
    };
  },

  updateOpening(id, patch) {
    return (state) => {
      const o = state.openings.get(id);
      if (!o) return () => {};
      const before = { ...o };
      Object.assign(o, patch);
      return () => {
        const cur = state.openings.get(id);
        const inverse = { ...cur };
        Object.assign(cur, before);
        return cmd.updateOpening(id, inverse);
      };
    };
  },

  addShape(shape) {
    return (state) => {
      state.shapes.set(shape.id, shape);
      return () => {
        state.shapes.delete(shape.id);
        return cmd.addShape(shape);
      };
    };
  },

  removeShape(id) {
    return (state) => {
      const shape = state.shapes.get(id);
      if (!shape) return () => cmd.removeShape(id);
      state.shapes.delete(id);
      return () => {
        state.shapes.set(id, shape);
        return cmd.removeShape(id);
      };
    };
  },

  updateShape(id, patch) {
    return (state) => {
      const s = state.shapes.get(id);
      if (!s) return () => {};
      const before = JSON.parse(JSON.stringify(s));
      Object.assign(s, patch);
      return () => {
        const cur = state.shapes.get(id);
        const inv = JSON.parse(JSON.stringify(cur));
        Object.keys(cur).forEach(k => { if (!(k in before)) delete cur[k]; });
        Object.assign(cur, before);
        return cmd.updateShape(id, inv);
      };
    };
  },

  addText(text) {
    return (state) => {
      state.texts.set(text.id, text);
      return () => {
        state.texts.delete(text.id);
        return cmd.addText(text);
      };
    };
  },

  removeText(id) {
    return (state) => {
      const t = state.texts.get(id);
      if (!t) return () => cmd.removeText(id);
      state.texts.delete(id);
      return () => {
        state.texts.set(id, t);
        return cmd.removeText(id);
      };
    };
  },

  updateText(id, patch) {
    return (state) => {
      const t = state.texts.get(id);
      if (!t) return () => {};
      const before = { ...t };
      Object.assign(t, patch);
      return () => {
        const cur = state.texts.get(id);
        const inv = { ...cur };
        Object.assign(cur, before);
        return cmd.updateText(id, inv);
      };
    };
  },

  addDimension(dim) {
    return (state) => {
      state.dimensions.set(dim.id, dim);
      return () => {
        state.dimensions.delete(dim.id);
        return cmd.addDimension(dim);
      };
    };
  },

  removeDimension(id) {
    return (state) => {
      const d = state.dimensions.get(id);
      if (!d) return () => cmd.removeDimension(id);
      state.dimensions.delete(id);
      return () => {
        state.dimensions.set(id, d);
        return cmd.removeDimension(id);
      };
    };
  },

  // Composite: lösche Element nach Id (Typ wird automatisch ermittelt).
  removeAny(id) {
    return (state) => {
      if (state.walls.has(id)) return cmd.removeWall(id)(state);
      if (state.openings.has(id)) return cmd.removeOpening(id)(state);
      if (state.shapes.has(id)) return cmd.removeShape(id)(state);
      if (state.texts.has(id)) return cmd.removeText(id)(state);
      if (state.dimensions.has(id)) return cmd.removeDimension(id)(state);
      return () => cmd.removeAny(id);
    };
  },
};

// Kombiniert mehrere Befehle zu einer einzelnen, undobaren Transaktion.
function compose(commands) {
  return (state) => {
    const inverses = commands.map(c => c(state));
    return composeUndo(inverses);
  };
}

function composeUndo(inverses) {
  return (state) => {
    const redos = new Array(inverses.length);
    for (let i = inverses.length - 1; i >= 0; i--) {
      redos[i] = inverses[i](state);
    }
    return composeRedo(redos);
  };
}

function composeRedo(forwards) {
  return (state) => {
    const inverses = forwards.map(f => f(state));
    return composeUndo(inverses);
  };
}

// ---------------------------------------------------------------------------
// Hilfsfunktionen für Wand-Öffnungen.

function wallLength(wall) {
  return dist(wall.p1, wall.p2);
}

function wallDirection(wall) {
  return norm(sub(wall.p2, wall.p1));
}

function wallNormal(wall) {
  return perp(wallDirection(wall));
}

// Position einer Öffnung im Weltraum (Mittelpunkt der Öffnung auf der Wandachse).
function openingCenter(opening, wall) {
  const d = wallDirection(wall);
  const t = clamp(opening.t, 0, 1);
  return add(wall.p1, mul(sub(wall.p2, wall.p1), t));
}

// Liefert die Endpunkte der Öffnung entlang der Wandachse.
function openingEnds(opening, wall) {
  const len = wallLength(wall);
  if (len < 1e-6) return { start: { ...wall.p1 }, end: { ...wall.p1 }, t1: 0, t2: 0 };
  const half = opening.width / 2 / len;
  const t1 = clamp(opening.t - half, 0, 1);
  const t2 = clamp(opening.t + half, 0, 1);
  const d = sub(wall.p2, wall.p1);
  return {
    start: add(wall.p1, mul(d, t1)),
    end: add(wall.p1, mul(d, t2)),
    t1, t2,
  };
}

// Projiziert eine Position auf eine Wand und liefert (t, distance).
function projectOntoWall(point, wall) {
  return projectOnSegment(point, wall.p1, wall.p2);
}

// Liefert alle Wände, deren Endpunkt sich an `point` befindet (innerhalb tol).
function wallsConnectedAt(state, point, tol = 1, excludeId = null) {
  const result = [];
  for (const w of state.walls.values()) {
    if (w.id === excludeId) continue;
    if (dist(w.p1, point) < tol) result.push({ wall: w, endpoint: 'p1' });
    else if (dist(w.p2, point) < tol) result.push({ wall: w, endpoint: 'p2' });
  }
  return result;
}

// Liefert die Öffnungen einer Wand, nach Position sortiert.
function openingsOnWall(state, wallId) {
  const list = [];
  for (const o of state.openings.values()) {
    if (o.wallId === wallId) list.push(o);
  }
  list.sort((a, b) => a.t - b.t);
  return list;
}

// ---------------------------------------------------------------------------
// Factories für neue Elemente.

function makeWall(p1, p2, thickness = DEFAULT_WALL_THICKNESS) {
  return {
    id: uid('w'),
    type: 'wall',
    p1: { ...p1 },
    p2: { ...p2 },
    thickness,
  };
}

function makeOpening(kind, wallId, t, width) {
  const opening = {
    id: uid(kind === 'door' ? 'd' : 'win'),
    type: kind, // 'door' | 'window'
    wallId,
    t,
    width: width ?? (kind === 'door' ? DEFAULT_DOOR_WIDTH : DEFAULT_WINDOW_WIDTH),
  };
  if (kind === 'door') {
    opening.hinge = 'left';  // 'left' | 'right' relative to wall direction
    opening.swing = 'in';    // 'in' | 'out' relative to +normal direction
  } else {
    opening.sillHeight = 900;
    opening.height = 1300;
  }
  return opening;
}

function makeShape(kind, props) {
  return {
    id: uid('s'),
    type: kind, // 'polyline' | 'rectangle' | 'circle'
    strokeColor: '#1f2328',
    fillColor: 'none',
    lineWidth: 1,
    ...props,
  };
}

function makeText(point, text) {
  return {
    id: uid('t'),
    type: 'text',
    point: { ...point },
    text,
    size: 200, // 20 cm Schrifthöhe (Weltraum)
    color: '#1f2328',
    angle: 0,
  };
}

function makeDimension(p1, p2, offset = 600) {
  return {
    id: uid('dim'),
    type: 'dimension',
    p1: { ...p1 },
    p2: { ...p2 },
    offset, // Abstand der Maßlinie vom Bezug, senkrecht
  };
}

// === snap.js ===
// Fangmodul: Raster, Endpunkte, auf Wand, Orthogonal, Schnittpunkte.


const GRID_SIZE = 100; // 10 cm Raster
const SNAP_PX = 14;     // Fangtoleranz in Bildschirmpixel

class Snap {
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
function applyOrtho(from, candidate) {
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

// === dimensions.js ===
// Automatische Bemaßung nach DIN-Konvention für Bauwerksbemaßungen.
// Pro Wand wird eine Bemaßungskette außerhalb der Wand erstellt:
// Abstände von Wandanfang zu Öffnungskanten und Öffnungsbreiten.



const AUTO_OFFSET = 600; // 60 cm Abstand der Maßlinie zur Wandachse

function computeAutoDimensions(state) {
  const dims = [];
  for (const wall of state.walls.values()) {
    const len = wallLength(wall);
    if (len < 100) continue;
    const d = wallDirection(wall);
    const n = perp(d);

    // Bevorzugte Seite: Außenseite des Plans → bestimmt durch Schwerpunkt aller Wände.
    const side = preferredSide(state, wall, n);
    const offDir = side; // +1 oder -1

    // Öffnungen entlang Wand
    const openings = openingsOnWall(state, wall.id);

    // Punkte entlang Wandachse (Anfang, Öffnungskanten, Ende)
    const points = [{ t: 0, point: { ...wall.p1 } }];
    for (const o of openings) {
      const half = o.width / 2 / len;
      const t1 = Math.max(0, o.t - half);
      const t2 = Math.min(1, o.t + half);
      points.push({ t: t1, point: add(wall.p1, mul(sub(wall.p2, wall.p1), t1)) });
      points.push({ t: t2, point: add(wall.p1, mul(sub(wall.p2, wall.p1), t2)) });
    }
    points.push({ t: 1, point: { ...wall.p2 } });

    // Kette: pro aufeinanderfolgendem Paar eine Bemaßung.
    if (points.length === 2) {
      // Nur Wandlänge
      dims.push(makeDimEntry(points[0].point, points[1].point, n, offDir, AUTO_OFFSET));
    } else {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i].point, b = points[i + 1].point;
        if (dist(a, b) < 30) continue;
        dims.push(makeDimEntry(a, b, n, offDir, AUTO_OFFSET));
      }
      // Zusätzlich Gesamtlänge in zweiter Reihe
      dims.push(makeDimEntry(points[0].point, points[points.length - 1].point, n, offDir, AUTO_OFFSET + 400));
    }
  }
  return dims;
}

function makeDimEntry(p1, p2, normal, offDir, offset) {
  // anchor: ein Punkt auf der Wandseite, damit die Maßlinie auf der GEGENÜBERLIEGENDEN Seite gezeichnet wird.
  const anchor = add({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, mul(normal, offDir * -1));
  return { p1, p2, offset, anchor };
}

// Heuristik: welche Wandseite zeigt nach "außen"?
function preferredSide(state, wall, normal) {
  // Verbinde Wandmitte mit Schwerpunkt aller Wände.
  // Außenseite ist die Seite, die VOM Schwerpunkt WEG zeigt.
  let cx = 0, cy = 0, n = 0;
  for (const w of state.walls.values()) {
    cx += (w.p1.x + w.p2.x) / 2;
    cy += (w.p1.y + w.p2.y) / 2;
    n++;
  }
  if (n === 0) return -1;
  cx /= n; cy /= n;
  const mid = { x: (wall.p1.x + wall.p2.x) / 2, y: (wall.p1.y + wall.p2.y) / 2 };
  // Welche Richtung von Mitte zeigt von Schwerpunkt weg?
  const toMid = sub(mid, { x: cx, y: cy });
  // Wenn das Skalarprodukt mit der Normalen positiv ist, liegt +n nach außen.
  return sign(dot(toMid, normal));
}

// === renderer.js ===
// Canvas-Renderer. Zeichnet Plan, Vorschauen, Auswahl, Fanghinweise.




const COLORS = {
  wall: '#1f2328',
  wallFill: '#ffffff',
  wallHatch: '#9aa1ab',
  doorLeaf: '#1f2328',
  doorArc: '#5b6470',
  window: '#1f2328',
  windowGlass: '#bcd6f5',
  shape: '#1f2328',
  text: '#1f2328',
  dimension: '#2563eb',
  selection: '#2563eb',
  selectionFill: 'rgba(37, 99, 235, 0.12)',
  snap: '#dc2626',
  snapWeak: '#f59e0b',
  preview: 'rgba(37, 99, 235, 0.6)',
};

class Renderer {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.ctx = canvas.getContext('2d');
  }

  render(state, selection, snapInfo, hover, preview, options) {
    const { ctx, view, canvas } = this;
    const dpr = view.dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, view.viewWidth, view.viewHeight);

    // Hintergrund
    ctx.fillStyle = '#fafbfc';
    ctx.fillRect(0, 0, view.viewWidth, view.viewHeight);

    // Raster
    this.drawGrid();

    // Wände (mit Gehrungen und Öffnungs-Aussparungen)
    this.drawWalls(state, selection);

    // Öffnungen (Tür/Fenster-Symbole)
    this.drawOpenings(state, selection);

    // Freie Formen
    this.drawShapes(state, selection);

    // Texte
    this.drawTexts(state, selection);

    // Manuelle Bemaßungen
    for (const dim of state.dimensions.values()) {
      this.drawDimension(dim, selection.has(dim.id));
    }

    // Automatische Bemaßungen
    if (options.autoDim) {
      const autoDims = computeAutoDimensions(state);
      for (const dim of autoDims) this.drawDimensionInline(dim);
    }

    // Auswahl-Hervorhebung (zusätzliche Marker)
    this.drawSelectionMarkers(state, selection);

    // Vorschau (laufendes Werkzeug)
    if (preview) this.drawPreview(preview);

    // Hover-Hervorhebung
    if (hover) this.drawHover(state, hover);

    // Snap-Indikator
    if (snapInfo && snapInfo.snapped) this.drawSnap(snapInfo);
  }

  // -------------------------------------------------------------------------
  drawGrid() {
    const { ctx, view } = this;
    const GRID = 100;     // 10 cm
    const MAJOR = 1000;   // 1 m
    const minWorld = view.screenToWorld({ x: 0, y: view.viewHeight });
    const maxWorld = view.screenToWorld({ x: view.viewWidth, y: 0 });
    const startX = Math.floor(minWorld.x / GRID) * GRID;
    const endX = Math.ceil(maxWorld.x / GRID) * GRID;
    const startY = Math.floor(minWorld.y / GRID) * GRID;
    const endY = Math.ceil(maxWorld.y / GRID) * GRID;

    // Bei sehr kleinem Zoom Mikroraster ausblenden
    const minPx = GRID * view.zoom;
    const drawMinor = minPx >= 6;

    ctx.lineWidth = 1;
    ctx.beginPath();
    if (drawMinor) {
      ctx.strokeStyle = '#e3e6eb';
      for (let x = startX; x <= endX; x += GRID) {
        if (x % MAJOR === 0) continue;
        const s = view.worldToScreen({ x, y: 0 });
        ctx.moveTo(Math.round(s.x) + 0.5, 0);
        ctx.lineTo(Math.round(s.x) + 0.5, view.viewHeight);
      }
      for (let y = startY; y <= endY; y += GRID) {
        if (y % MAJOR === 0) continue;
        const s = view.worldToScreen({ x: 0, y });
        ctx.moveTo(0, Math.round(s.y) + 0.5);
        ctx.lineTo(view.viewWidth, Math.round(s.y) + 0.5);
      }
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.strokeStyle = '#c5cad3';
    for (let x = Math.floor(minWorld.x / MAJOR) * MAJOR; x <= maxWorld.x; x += MAJOR) {
      const s = view.worldToScreen({ x, y: 0 });
      ctx.moveTo(Math.round(s.x) + 0.5, 0);
      ctx.lineTo(Math.round(s.x) + 0.5, view.viewHeight);
    }
    for (let y = Math.floor(minWorld.y / MAJOR) * MAJOR; y <= maxWorld.y; y += MAJOR) {
      const s = view.worldToScreen({ x: 0, y });
      ctx.moveTo(0, Math.round(s.y) + 0.5);
      ctx.lineTo(view.viewWidth, Math.round(s.y) + 0.5);
    }
    ctx.stroke();

    // Ursprung
    const o = view.worldToScreen({ x: 0, y: 0 });
    ctx.strokeStyle = '#9aa1ab';
    ctx.beginPath();
    ctx.moveTo(o.x - 6, o.y); ctx.lineTo(o.x + 6, o.y);
    ctx.moveTo(o.x, o.y - 6); ctx.lineTo(o.x, o.y + 6);
    ctx.stroke();
  }

  // -------------------------------------------------------------------------
  // Wandvisualisierung mit Gehrung und Öffnungs-Aussparung.
  drawWalls(state, selection) {
    const { ctx, view } = this;
    // Vorberechnen: Gehrungs-Eckpunkte für jeden Endpunkt jeder Wand.
    const miters = computeMiters(state);

    for (const wall of state.walls.values()) {
      const pieces = computeWallPieces(state, wall, miters);
      const isSelected = selection.has(wall.id);

      for (const piece of pieces) {
        this.drawWallPiece(piece, isSelected);
      }
    }
  }

  drawWallPiece(piece, selected) {
    const { ctx, view } = this;
    const sCorners = piece.corners.map(p => view.worldToScreen(p));
    ctx.beginPath();
    ctx.moveTo(sCorners[0].x, sCorners[0].y);
    for (let i = 1; i < sCorners.length; i++) ctx.lineTo(sCorners[i].x, sCorners[i].y);
    ctx.closePath();
    ctx.fillStyle = COLORS.wallFill;
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.selection : COLORS.wall;
    ctx.lineWidth = selected ? 2 : 1.5;
    ctx.stroke();

    // Auswahl-Füllung leicht einfärben
    if (selected) {
      ctx.fillStyle = COLORS.selectionFill;
      ctx.fill();
    }
  }

  // -------------------------------------------------------------------------
  drawOpenings(state, selection) {
    for (const opening of state.openings.values()) {
      const wall = state.walls.get(opening.wallId);
      if (!wall) continue;
      const isSelected = selection.has(opening.id);
      if (opening.type === 'door') this.drawDoor(opening, wall, isSelected);
      else this.drawWindow(opening, wall, isSelected);
    }
  }

  drawDoor(door, wall, selected) {
    const { ctx, view } = this;
    const d = wallDirection(wall);
    const n = perp(d);
    const t = wall.thickness;
    const { start, end } = openingEnds(door, wall);

    // Türrahmen (zwei kleine Striche an Wandseiten)
    const sa1 = view.worldToScreen(add(start, mul(n,  t/2)));
    const sa2 = view.worldToScreen(add(start, mul(n, -t/2)));
    const sb1 = view.worldToScreen(add(end,   mul(n,  t/2)));
    const sb2 = view.worldToScreen(add(end,   mul(n, -t/2)));
    ctx.strokeStyle = selected ? COLORS.selection : COLORS.wall;
    ctx.lineWidth = selected ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(sa1.x, sa1.y); ctx.lineTo(sa2.x, sa2.y);
    ctx.moveTo(sb1.x, sb1.y); ctx.lineTo(sb2.x, sb2.y);
    ctx.stroke();

    // Türsymbol: Türblatt + Schwenkbogen.
    // Scharnier: 'left' = an `start` (Wandrichtung d), 'right' = an `end`.
    const hingeAtStart = door.hinge !== 'right';
    const hinge = hingeAtStart ? start : end;
    // Schwenkrichtung relativ zur Wand: 'in' = +n, 'out' = -n.
    const swingDir = door.swing === 'out' ? -1 : 1;
    const leafDir = hingeAtStart ? d : mul(d, -1);
    // Türblatt liegt offen senkrecht zur Wand, in Schwenkrichtung.
    const leafEnd = add(hinge, mul(n, swingDir * door.width));
    const hs = view.worldToScreen(hinge);
    const ls = view.worldToScreen(leafEnd);

    ctx.strokeStyle = selected ? COLORS.selection : COLORS.doorLeaf;
    ctx.lineWidth = selected ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(hs.x, hs.y);
    ctx.lineTo(ls.x, ls.y);
    ctx.stroke();

    // Bogen vom Türblattende zur gegenüberliegenden Türöffnung.
    const closedEnd = hingeAtStart ? end : start;
    this.drawArcPolyline(hinge, leafEnd, closedEnd, COLORS.doorArc);

    // Mittelpunkt-Anfasser bei Auswahl
    if (selected) {
      const c = view.worldToScreen({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      });
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.selection;
      ctx.fill();
    }
  }

  // Zeichnet einen Bogen als Polylinie. Direkter Pfad von leafEnd → closedEnd um hinge.
  drawArcPolyline(center, fromPoint, toPoint, color) {
    const { ctx, view } = this;
    const radius = dist(center, fromPoint);
    const a1 = Math.atan2(fromPoint.y - center.y, fromPoint.x - center.x);
    const a2 = Math.atan2(toPoint.y - center.y, toPoint.x - center.x);
    let delta = a2 - a1;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    const steps = 24;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = a1 + (delta * i) / steps;
      const wp = { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) };
      const sp = view.worldToScreen(wp);
      if (i === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawWindow(win, wall, selected) {
    const { ctx, view } = this;
    const d = wallDirection(wall);
    const n = perp(d);
    const t = wall.thickness;
    const { start, end } = openingEnds(win, wall);

    // Außenrahmen des Fensters: Rechteck im Wandquerschnitt.
    const corners = [
      add(start, mul(n,  t/2)),
      add(end,   mul(n,  t/2)),
      add(end,   mul(n, -t/2)),
      add(start, mul(n, -t/2)),
    ].map(p => view.worldToScreen(p));

    // Glasfläche
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fillStyle = '#eaf3fb';
    ctx.fill();

    // Glaslinie (3 parallele Linien quer durch Wandstärke ist Standard,
    // hier zwei Linien für Doppelverglasung)
    ctx.strokeStyle = selected ? COLORS.selection : COLORS.window;
    ctx.lineWidth = selected ? 2 : 1.2;

    const inner1 = [
      add(start, mul(n,  t/6)),
      add(end,   mul(n,  t/6)),
    ].map(p => view.worldToScreen(p));
    const inner2 = [
      add(start, mul(n, -t/6)),
      add(end,   mul(n, -t/6)),
    ].map(p => view.worldToScreen(p));
    ctx.beginPath();
    ctx.moveTo(inner1[0].x, inner1[0].y); ctx.lineTo(inner1[1].x, inner1[1].y);
    ctx.moveTo(inner2[0].x, inner2[0].y); ctx.lineTo(inner2[1].x, inner2[1].y);
    ctx.stroke();

    // Außenkontur des Fensters
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.stroke();

    // Endkappen (Brüstungsenden)
    const sa1 = view.worldToScreen(add(start, mul(n,  t/2)));
    const sa2 = view.worldToScreen(add(start, mul(n, -t/2)));
    const sb1 = view.worldToScreen(add(end,   mul(n,  t/2)));
    const sb2 = view.worldToScreen(add(end,   mul(n, -t/2)));
    ctx.lineWidth = selected ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(sa1.x, sa1.y); ctx.lineTo(sa2.x, sa2.y);
    ctx.moveTo(sb1.x, sb1.y); ctx.lineTo(sb2.x, sb2.y);
    ctx.stroke();

    if (selected) {
      const c = view.worldToScreen({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      });
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.selection;
      ctx.fill();
    }
  }

  // -------------------------------------------------------------------------
  drawShapes(state, selection) {
    const { ctx, view } = this;
    for (const s of state.shapes.values()) {
      const selected = selection.has(s.id);
      ctx.strokeStyle = selected ? COLORS.selection : s.strokeColor;
      ctx.lineWidth = selected ? Math.max(2, s.lineWidth) : s.lineWidth;
      ctx.fillStyle = s.fillColor === 'none' ? 'transparent' : s.fillColor;

      if (s.type === 'polyline') {
        if (!s.points || s.points.length < 2) continue;
        ctx.beginPath();
        const p0 = view.worldToScreen(s.points[0]);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < s.points.length; i++) {
          const p = view.worldToScreen(s.points[i]);
          ctx.lineTo(p.x, p.y);
        }
        if (s.closed) ctx.closePath();
        if (s.fillColor !== 'none') ctx.fill();
        ctx.stroke();
      } else if (s.type === 'rectangle') {
        const a = view.worldToScreen(s.p1);
        const b = view.worldToScreen(s.p2);
        ctx.beginPath();
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        if (s.fillColor !== 'none') ctx.fill();
        ctx.stroke();
      } else if (s.type === 'circle') {
        const c = view.worldToScreen(s.center);
        const r = s.radius * view.zoom;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        if (s.fillColor !== 'none') ctx.fill();
        ctx.stroke();
      }
    }
  }

  drawTexts(state, selection) {
    const { ctx, view } = this;
    for (const t of state.texts.values()) {
      const selected = selection.has(t.id);
      const p = view.worldToScreen(t.point);
      const size = Math.max(8, t.size * view.zoom);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (t.angle) ctx.rotate(-t.angle);
      ctx.fillStyle = selected ? COLORS.selection : t.color;
      ctx.font = `${size}px sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
      if (selected) {
        const metrics = ctx.measureText(t.text);
        ctx.strokeStyle = COLORS.selection;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(p.x - 2, p.y - size / 2 - 2, metrics.width + 4, size + 4);
        ctx.setLineDash([]);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Manuelle Bemaßung: Maßlinie zwischen p1 und p2, Offset senkrecht.
  drawDimension(dim, selected) {
    this.drawDimensionInline({
      p1: dim.p1,
      p2: dim.p2,
      offset: dim.offset,
      selected,
      manual: true,
    });
  }

  drawDimensionInline({ p1, p2, offset = 600, selected = false, manual = false, label, anchor }) {
    const { ctx, view } = this;
    if (dist(p1, p2) < 1e-6) return;

    const d = norm(sub(p2, p1));
    const n = perp(d);
    // Maßlinie an Offset
    const offDir = anchor ? sign(dot(sub(anchor, p1), n)) * -1 : 1;
    const baseOff = mul(n, offset * offDir);
    const a = add(p1, baseOff);
    const b = add(p2, baseOff);

    const sa = view.worldToScreen(a);
    const sb = view.worldToScreen(b);
    const sp1 = view.worldToScreen(p1);
    const sp2 = view.worldToScreen(p2);

    ctx.strokeStyle = selected ? COLORS.selection : COLORS.dimension;
    ctx.lineWidth = selected ? 1.5 : 1;
    ctx.fillStyle = ctx.strokeStyle;

    // Hilfslinien (Maßhilfslinien) etwas über/unter Maßlinie hinaus
    const overshoot = 6; // Pixel
    const undershoot = 4;
    const dirScreen = norm(sub(sa, sp1));
    const extA1 = { x: sp1.x + dirScreen.x * undershoot, y: sp1.y + dirScreen.y * undershoot };
    const extA2 = { x: sa.x + dirScreen.x * overshoot, y: sa.y + dirScreen.y * overshoot };
    const dirScreen2 = norm(sub(sb, sp2));
    const extB1 = { x: sp2.x + dirScreen2.x * undershoot, y: sp2.y + dirScreen2.y * undershoot };
    const extB2 = { x: sb.x + dirScreen2.x * overshoot, y: sb.y + dirScreen2.y * overshoot };

    ctx.beginPath();
    ctx.moveTo(extA1.x, extA1.y); ctx.lineTo(extA2.x, extA2.y);
    ctx.moveTo(extB1.x, extB1.y); ctx.lineTo(extB2.x, extB2.y);
    ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y);
    ctx.stroke();

    // Maßabschluss (Schrägstriche im 45°-Winkel, DIN-Konvention)
    drawTick(ctx, sa, sub(sb, sa), 6);
    drawTick(ctx, sb, sub(sa, sb), 6);

    // Maßzahl
    const lenMm = dist(p1, p2);
    const text = label ?? formatLength(lenMm, 'cm', null);
    const mid = { x: (sa.x + sb.x) / 2, y: (sa.y + sb.y) / 2 };
    const screenAngle = Math.atan2(sb.y - sa.y, sb.x - sa.x);
    // Schrift soll von unten/rechts lesbar sein.
    let txtAngle = screenAngle;
    if (txtAngle > Math.PI / 2) txtAngle -= Math.PI;
    if (txtAngle < -Math.PI / 2) txtAngle += Math.PI;
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(txtAngle);
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    // Hintergrund hinter Text für Lesbarkeit
    const metrics = ctx.measureText(text);
    const pad = 3;
    ctx.fillStyle = 'rgba(250, 251, 252, 0.92)';
    ctx.fillRect(-metrics.width / 2 - pad, -16, metrics.width + pad * 2, 14);
    ctx.fillStyle = selected ? COLORS.selection : COLORS.dimension;
    ctx.fillText(text, 0, -3);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  drawSelectionMarkers(state, selection) {
    const { ctx, view } = this;
    // Wand-Endpunkte und -Mitte als Anfasser markieren
    for (const id of selection) {
      const wall = state.walls.get(id);
      if (!wall) continue;
      const p1 = view.worldToScreen(wall.p1);
      const p2 = view.worldToScreen(wall.p2);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      drawHandle(ctx, p1);
      drawHandle(ctx, p2);
      drawHandle(ctx, mid, true);
    }
    for (const id of selection) {
      const s = state.shapes.get(id);
      if (!s) continue;
      if (s.type === 'polyline') {
        for (const p of s.points) drawHandle(ctx, view.worldToScreen(p));
      } else if (s.type === 'rectangle') {
        drawHandle(ctx, view.worldToScreen(s.p1));
        drawHandle(ctx, view.worldToScreen(s.p2));
      } else if (s.type === 'circle') {
        drawHandle(ctx, view.worldToScreen(s.center));
        drawHandle(ctx, view.worldToScreen({ x: s.center.x + s.radius, y: s.center.y }), true);
      }
    }
  }

  // -------------------------------------------------------------------------
  drawHover(state, hover) {
    const { ctx, view } = this;
    if (hover.kind === 'wall') {
      const w = state.walls.get(hover.id);
      if (!w) return;
      const sa = view.worldToScreen(w.p1);
      const sb = view.worldToScreen(w.p2);
      ctx.strokeStyle = COLORS.selection;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawSnap(snapInfo) {
    const { ctx, view } = this;
    const s = view.worldToScreen(snapInfo.point);
    ctx.strokeStyle = snapInfo.kind === 'endpoint' ? COLORS.snap : COLORS.snapWeak;
    ctx.lineWidth = 1.5;
    if (snapInfo.kind === 'endpoint') {
      ctx.strokeRect(s.x - 5, s.y - 5, 10, 10);
    } else if (snapInfo.kind === 'wall') {
      // Dreieck
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y + 4);
      ctx.lineTo(s.x + 5, s.y + 4);
      ctx.lineTo(s.x, s.y - 5);
      ctx.closePath();
      ctx.stroke();
    } else if (snapInfo.kind === 'grid') {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (snapInfo.kind === 'ortho') {
      ctx.beginPath();
      ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x + 4, s.y);
      ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x, s.y + 4);
      ctx.stroke();
    }
  }

  // -------------------------------------------------------------------------
  // Werkzeug-Vorschau (Wand/Polylinie/Rechteck/Kreis im Entstehen).
  drawPreview(preview) {
    const { ctx, view } = this;
    ctx.strokeStyle = COLORS.preview;
    ctx.fillStyle = 'rgba(37,99,235,0.05)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 4]);

    if (preview.type === 'wall') {
      const a = view.worldToScreen(preview.p1);
      const b = view.worldToScreen(preview.p2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Längenanzeige
      const len = dist(preview.p1, preview.p2);
      if (len > 0) {
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const txt = formatLength(len, 'cm', 1) + ' cm';
        ctx.font = '12px sans-serif';
        const m = ctx.measureText(txt);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(mid.x - m.width / 2 - 4, mid.y - 18, m.width + 8, 16);
        ctx.fillStyle = COLORS.preview;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(txt, mid.x, mid.y - 4);
      }
    } else if (preview.type === 'polyline') {
      if (!preview.points || preview.points.length < 1) return;
      ctx.beginPath();
      const p0 = view.worldToScreen(preview.points[0]);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < preview.points.length; i++) {
        const p = view.worldToScreen(preview.points[i]);
        ctx.lineTo(p.x, p.y);
      }
      if (preview.cursor) {
        const c = view.worldToScreen(preview.cursor);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
    } else if (preview.type === 'rectangle') {
      const a = view.worldToScreen(preview.p1);
      const b = view.worldToScreen(preview.p2);
      ctx.beginPath();
      ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.fill(); ctx.stroke();
    } else if (preview.type === 'circle') {
      const c = view.worldToScreen(preview.center);
      const r = preview.radius * view.zoom;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else if (preview.type === 'selection-rect') {
      const a = view.worldToScreen(preview.p1);
      const b = view.worldToScreen(preview.p2);
      ctx.fillStyle = 'rgba(37,99,235,0.08)';
      ctx.strokeStyle = '#2563eb';
      ctx.setLineDash([4, 3]);
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (preview.type === 'dimension') {
      const a = view.worldToScreen(preview.p1);
      const b = view.worldToScreen(preview.p2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

// ===========================================================================
// Wand-Geometrie: Gehrungen und Stücke.

function drawTick(ctx, point, awayDir, size = 6) {
  const dirN = norm(awayDir);
  // 45°-Strich
  const ang = Math.atan2(dirN.y, dirN.x) + Math.PI / 4;
  const dx = Math.cos(ang) * size;
  const dy = Math.sin(ang) * size;
  ctx.beginPath();
  ctx.moveTo(point.x - dx, point.y - dy);
  ctx.lineTo(point.x + dx, point.y + dy);
  ctx.stroke();
}

function drawHandle(ctx, p, mid = false) {
  ctx.fillStyle = mid ? '#ffffff' : COLORS.selection;
  ctx.strokeStyle = COLORS.selection;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.rect(p.x - 3.5, p.y - 3.5, 7, 7);
  ctx.fill(); ctx.stroke();
}

// Berechnet pro Wand-Endpunkt die zwei Eckpunkte (auf +n/-n Seite).
// Liefert eine Map id → { p1: {plus, minus}, p2: {plus, minus} }.
function computeMiters(state) {
  const out = new Map();
  for (const w of state.walls.values()) {
    out.set(w.id, {
      p1: computeEndpointCorners(state, w, 'p1'),
      p2: computeEndpointCorners(state, w, 'p2'),
    });
  }
  return out;
}

function computeEndpointCorners(state, wall, endpointKey) {
  const A = wall[endpointKey];
  // Globale Wandrichtung und -normale (konsistent für beide Endpunkte).
  const dGlobal = norm(sub(wall.p2, wall.p1));
  const nGlobal = perp(dGlobal);
  const t1 = wall.thickness;
  // Richtung vom Endpunkt A weg vom anderen Wandende (für Gehrungslogik).
  const dFromA = endpointKey === 'p1'
    ? dGlobal
    : { x: -dGlobal.x, y: -dGlobal.y };

  const fallback = {
    plus: add(A, mul(nGlobal,  t1 / 2)),
    minus: add(A, mul(nGlobal, -t1 / 2)),
  };

  const connected = wallsConnectedAt(state, A, 1.0, wall.id);
  if (connected.length !== 1) return fallback;

  const other = connected[0];
  const otherA = other.wall[other.endpoint];
  const otherB = other.endpoint === 'p1' ? other.wall.p2 : other.wall.p1;
  const d2 = norm(sub(otherB, otherA));
  const n2 = perp(d2);
  const t2 = other.wall.thickness;

  if (Math.abs(cross(dFromA, d2)) < 0.02) return fallback;

  const s = sign(dot(dFromA, n2));
  const miterPoint = add(A, mul(n2, -s * t2 / 2));
  const miterDir = d2;

  const edgePlus = add(A, mul(nGlobal,  t1 / 2));
  const edgeMinus = add(A, mul(nGlobal, -t1 / 2));
  const plus = lineLineIntersect(edgePlus, dGlobal, miterPoint, miterDir);
  const minus = lineLineIntersect(edgeMinus, dGlobal, miterPoint, miterDir);
  if (!plus || !minus) return fallback;
  return { plus, minus };
}

// Wand in Stücke aufteilen (zwischen Öffnungen). Liefert Liste von { corners[4] }.
function computeWallPieces(state, wall, miters) {
  const len = wallLength(wall);
  if (len < 1e-3) return [];
  const d = wallDirection(wall);
  const n = perp(d);
  const t = wall.thickness;

  // Öffnungs-Intervalle in t-Koordinaten
  const ops = openingsOnWall(state, wall.id);
  const cuts = [];
  for (const o of ops) {
    const half = o.width / 2 / len;
    const a = Math.max(0, o.t - half);
    const b = Math.min(1, o.t + half);
    if (b > a) cuts.push([a, b]);
  }
  // Wandstücke berechnen
  const segs = [];
  let cur = 0;
  for (const [a, b] of cuts) {
    if (a > cur + 1e-6) segs.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < 1 - 1e-6) segs.push([cur, 1]);

  const m = miters.get(wall.id);
  return segs.map(([ta, tb]) => {
    const cStart = add(wall.p1, mul(sub(wall.p2, wall.p1), ta));
    const cEnd = add(wall.p1, mul(sub(wall.p2, wall.p1), tb));
    // Linker (+n) und rechter (-n) Versatz
    let startPlus = add(cStart, mul(n,  t / 2));
    let startMinus = add(cStart, mul(n, -t / 2));
    let endPlus = add(cEnd, mul(n,  t / 2));
    let endMinus = add(cEnd, mul(n, -t / 2));

    if (ta < 1e-6) {
      startPlus = m.p1.plus;
      startMinus = m.p1.minus;
    }
    if (tb > 1 - 1e-6) {
      endPlus = m.p2.plus;
      endMinus = m.p2.minus;
    }
    return { corners: [startPlus, endPlus, endMinus, startMinus] };
  });
}

// === tools.js ===
// Werkzeugsystem. Behandelt Pointer-/Tastatur-Eingaben, liefert Vorschauen.



// ---------------------------------------------------------------------------
// Hit-Testing: liefert das oberste Element unter dem Punkt oder null.

function hitTest(state, view, worldPoint) {
  const tol = view.screenDistance(8); // 8 Pixel Toleranz

  // Reihenfolge: Öffnungen → Texte → Formen → Wände → Bemaßungen
  for (const o of state.openings.values()) {
    const wall = state.walls.get(o.wallId);
    if (!wall) continue;
    const { start, end } = openingEnds(o, wall);
    const center = midpoint(start, end);
    if (dist(worldPoint, center) < o.width / 2 + Math.max(tol, wall.thickness / 2)) {
      return { kind: o.type, id: o.id };
    }
  }

  for (const t of state.texts.values()) {
    if (dist(worldPoint, t.point) < t.size + tol) {
      return { kind: 'text', id: t.id };
    }
  }

  for (const s of state.shapes.values()) {
    if (hitTestShape(s, worldPoint, tol)) return { kind: s.type, id: s.id };
  }

  for (const w of state.walls.values()) {
    const pr = projectOnSegment(worldPoint, w.p1, w.p2);
    if (pr.distance < w.thickness / 2 + tol) {
      // Endpoint preference
      if (dist(worldPoint, w.p1) < tol * 2) return { kind: 'wall', id: w.id, handle: 'p1' };
      if (dist(worldPoint, w.p2) < tol * 2) return { kind: 'wall', id: w.id, handle: 'p2' };
      return { kind: 'wall', id: w.id };
    }
  }

  for (const dim of state.dimensions.values()) {
    const pr = projectOnSegment(worldPoint, dim.p1, dim.p2);
    if (pr.distance < tol * 1.5) return { kind: 'dimension', id: dim.id };
  }

  return null;
}

function hitTestShape(s, p, tol) {
  if (s.type === 'polyline') {
    for (let i = 0; i < s.points.length - 1; i++) {
      const pr = projectOnSegment(p, s.points[i], s.points[i + 1]);
      if (pr.distance < tol) return true;
    }
    if (s.closed && s.points.length > 2) {
      const pr = projectOnSegment(p, s.points[s.points.length - 1], s.points[0]);
      if (pr.distance < tol) return true;
    }
    return false;
  }
  if (s.type === 'rectangle') {
    const minX = Math.min(s.p1.x, s.p2.x), maxX = Math.max(s.p1.x, s.p2.x);
    const minY = Math.min(s.p1.y, s.p2.y), maxY = Math.max(s.p1.y, s.p2.y);
    // Auf Rand?
    const onBorder =
      Math.abs(p.x - minX) < tol || Math.abs(p.x - maxX) < tol ||
      Math.abs(p.y - minY) < tol || Math.abs(p.y - maxY) < tol;
    if (onBorder && p.x >= minX - tol && p.x <= maxX + tol && p.y >= minY - tol && p.y <= maxY + tol) return true;
    return false;
  }
  if (s.type === 'circle') {
    const d = dist(p, s.center);
    return Math.abs(d - s.radius) < tol;
  }
  return false;
}

const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// ---------------------------------------------------------------------------
// Werkzeug-Basisklasse.

class Tool {
  constructor(app) { this.app = app; }
  activate() {}
  deactivate() {}
  cancel() {}
  onPointerDown(e) {}
  onPointerMove(e) {}
  onPointerUp(e) {}
  onDblClick(e) {}
  onKeyDown(e) {}
  getPreview() { return null; }
  hint() { return ''; }
}

// ---------------------------------------------------------------------------
class SelectTool extends Tool {
  constructor(app) {
    super(app);
    this.mode = 'idle'; // idle | dragMove | dragHandle | dragRect | dragOpening
    this.startWorld = null;
    this.lastWorld = null;
    this.handle = null;     // { id, handle: 'p1'|'p2'|'mid' }
    this.movingIds = null;
    this.startSnapshot = null;
  }

  activate() {
    this.app.setHint('Auswahl: Klicken zum Auswählen, Ziehen zum Verschieben. Shift+Klick: hinzufügen. Entf: Löschen.');
  }

  onPointerDown(e) {
    const wp = this.app.eventToWorld(e);
    const hit = hitTest(this.app.store.state, this.app.view, wp);
    this.startWorld = wp;
    this.lastWorld = wp;

    if (!hit) {
      if (!e.shiftKey) this.app.store.clearSelection();
      this.mode = 'dragRect';
      this.app.redraw();
      return;
    }

    if (hit.kind === 'wall' && hit.handle) {
      // Wandendpunkt-Anfasser
      if (!e.shiftKey && !this.app.store.isSelected(hit.id)) {
        this.app.store.setSelection([hit.id]);
      }
      this.mode = 'dragHandle';
      this.handle = hit;
      this.startSnapshot = this.snapshotWalls(this.app.store.selection);
      return;
    }

    // Auswahl anpassen
    if (e.shiftKey) {
      this.app.store.toggleSelection(hit.id);
    } else if (!this.app.store.isSelected(hit.id)) {
      this.app.store.setSelection([hit.id]);
    }

    // Move-Modus
    if (this.app.store.selection.size > 0) {
      // Wenn nur eine Öffnung gewählt: Sonderbehandlung (entlang Wand)
      const sel = [...this.app.store.selection];
      if (sel.length === 1 && this.app.store.state.openings.has(sel[0])) {
        this.mode = 'dragOpening';
        this.movingIds = sel;
        this.startSnapshot = this.snapshotOpenings(sel);
      } else {
        this.mode = 'dragMove';
        this.movingIds = [...this.app.store.selection];
        this.startSnapshot = this.snapshotAll(this.movingIds);
      }
    }
  }

  onPointerMove(e) {
    const wp = this.app.eventToWorldSnapped(e, { tolerancePx: 10, noOrtho: this.mode !== 'dragHandle' && this.mode !== 'dragRect' }).point;
    this.lastWorld = wp;

    if (this.mode === 'dragRect') {
      this.app.redraw();
      return;
    }
    if (this.mode === 'dragMove') {
      const dx = wp.x - this.startWorld.x;
      const dy = wp.y - this.startWorld.y;
      this.applyMove(dx, dy);
      this.app.redraw();
      return;
    }
    if (this.mode === 'dragHandle') {
      this.applyHandle(wp);
      this.app.redraw();
      return;
    }
    if (this.mode === 'dragOpening') {
      this.applyOpeningDrag(wp);
      this.app.redraw();
      return;
    }
    // Hover
    const hit = hitTest(this.app.store.state, this.app.view, this.app.eventToWorld(e));
    this.app.setHover(hit);
  }

  onPointerUp(e) {
    if (this.mode === 'dragRect') {
      // Auswahl per Rechteck
      const a = this.startWorld, b = this.lastWorld;
      const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
      if (dx > 30 / this.app.view.zoom || dy > 30 / this.app.view.zoom) {
        this.selectInRect(a, b, e.shiftKey);
      }
    } else if (this.mode === 'dragMove' || this.mode === 'dragHandle' || this.mode === 'dragOpening') {
      this.commitTransform();
    }
    this.mode = 'idle';
    this.movingIds = null;
    this.startSnapshot = null;
    this.handle = null;
    this.app.redraw();
  }

  onKeyDown(e) {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const ids = [...this.app.store.selection];
      if (ids.length === 0) return;
      this.app.store.execute('löschen', compose(ids.map(id => cmd.removeAny(id))));
      this.app.store.clearSelection();
      this.app.redraw();
    } else if (e.key === 'Escape') {
      this.app.store.clearSelection();
      this.mode = 'idle';
      this.app.redraw();
    }
  }

  getPreview() {
    if (this.mode === 'dragRect' && this.startWorld && this.lastWorld) {
      return { type: 'selection-rect', p1: this.startWorld, p2: this.lastWorld };
    }
    return null;
  }

  // -- Hilfsfunktionen --

  snapshotWalls(ids) {
    const snap = new Map();
    for (const id of ids) {
      const w = this.app.store.state.walls.get(id);
      if (w) snap.set(id, { p1: { ...w.p1 }, p2: { ...w.p2 } });
    }
    return snap;
  }
  snapshotOpenings(ids) {
    const snap = new Map();
    for (const id of ids) {
      const o = this.app.store.state.openings.get(id);
      if (o) snap.set(id, { t: o.t });
    }
    return snap;
  }
  snapshotAll(ids) {
    const out = { walls: new Map(), openings: new Map(), shapes: new Map(), texts: new Map() };
    for (const id of ids) {
      const s = this.app.store.state;
      if (s.walls.has(id)) {
        const w = s.walls.get(id);
        out.walls.set(id, { p1: { ...w.p1 }, p2: { ...w.p2 } });
      } else if (s.openings.has(id)) {
        const o = s.openings.get(id);
        out.openings.set(id, { t: o.t });
      } else if (s.shapes.has(id)) {
        const sh = s.shapes.get(id);
        out.shapes.set(id, JSON.parse(JSON.stringify(sh)));
      } else if (s.texts.has(id)) {
        const t = s.texts.get(id);
        out.texts.set(id, { point: { ...t.point } });
      }
    }
    return out;
  }

  applyMove(dx, dy) {
    const state = this.app.store.state;
    const snap = this.startSnapshot;
    for (const [id, original] of snap.walls) {
      const w = state.walls.get(id);
      if (!w) continue;
      w.p1 = { x: original.p1.x + dx, y: original.p1.y + dy };
      w.p2 = { x: original.p2.x + dx, y: original.p2.y + dy };
    }
    for (const [id, original] of snap.shapes) {
      const sh = state.shapes.get(id);
      if (!sh) continue;
      moveShape(sh, original, dx, dy);
    }
    for (const [id, original] of snap.texts) {
      const t = state.texts.get(id);
      if (!t) continue;
      t.point = { x: original.point.x + dx, y: original.point.y + dy };
    }
  }

  applyHandle(world) {
    const state = this.app.store.state;
    const w = state.walls.get(this.handle.id);
    if (!w) return;
    if (this.handle.handle === 'p1') w.p1 = { ...world };
    else if (this.handle.handle === 'p2') w.p2 = { ...world };
  }

  applyOpeningDrag(world) {
    const state = this.app.store.state;
    const id = this.movingIds[0];
    const o = state.openings.get(id);
    if (!o) return;
    const wall = state.walls.get(o.wallId);
    if (!wall) return;
    const pr = projectOnSegment(world, wall.p1, wall.p2);
    const len = wallLength(wall);
    const halfT = o.width / 2 / len;
    o.t = clamp(pr.t, halfT, 1 - halfT);
  }

  commitTransform() {
    // Aktuelle Werte erfassen, Zustand auf Original zurücksetzen,
    // dann als zusammengesetzten Befehl ausführen.
    const state = this.app.store.state;
    const snap = this.startSnapshot;
    if (!snap) return;

    const commands = [];

    if (snap.walls) {
      const finalWalls = new Map();
      for (const id of snap.walls.keys()) {
        const w = state.walls.get(id);
        if (w) finalWalls.set(id, { p1: { ...w.p1 }, p2: { ...w.p2 } });
      }
      for (const [id, orig] of snap.walls) {
        const w = state.walls.get(id);
        if (w) { w.p1 = { ...orig.p1 }; w.p2 = { ...orig.p2 }; }
      }
      for (const [id, fin] of finalWalls) {
        commands.push(cmd.updateWall(id, fin));
      }
    }
    if (snap.shapes) {
      const finals = new Map();
      for (const id of snap.shapes.keys()) {
        const s = state.shapes.get(id);
        if (s) finals.set(id, JSON.parse(JSON.stringify(s)));
      }
      for (const [id, orig] of snap.shapes) {
        const s = state.shapes.get(id);
        if (s) {
          Object.keys(s).forEach(k => { if (!(k in orig)) delete s[k]; });
          Object.assign(s, JSON.parse(JSON.stringify(orig)));
        }
      }
      for (const [id, fin] of finals) {
        commands.push(cmd.updateShape(id, fin));
      }
    }
    if (snap.texts) {
      const finals = new Map();
      for (const id of snap.texts.keys()) {
        const t = state.texts.get(id);
        if (t) finals.set(id, { point: { ...t.point } });
      }
      for (const [id, orig] of snap.texts) {
        const t = state.texts.get(id);
        if (t) t.point = { ...orig.point };
      }
      for (const [id, fin] of finals) {
        commands.push(cmd.updateText(id, fin));
      }
    }
    if (snap.openings) {
      const finals = new Map();
      for (const id of snap.openings.keys()) {
        const o = state.openings.get(id);
        if (o) finals.set(id, { t: o.t });
      }
      for (const [id, orig] of snap.openings) {
        const o = state.openings.get(id);
        if (o) o.t = orig.t;
      }
      for (const [id, fin] of finals) {
        commands.push(cmd.updateOpening(id, fin));
      }
    }

    if (commands.length === 0) return;
    this.app.store.execute('verschieben', compose(commands));
  }

  selectInRect(a, b, additive) {
    const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
    const inside = (p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
    const ids = [];
    const state = this.app.store.state;
    for (const w of state.walls.values()) {
      if (inside(w.p1) && inside(w.p2)) ids.push(w.id);
    }
    for (const o of state.openings.values()) {
      const wall = state.walls.get(o.wallId);
      if (!wall) continue;
      const c = openingCenter(o, wall);
      if (inside(c)) ids.push(o.id);
    }
    for (const s of state.shapes.values()) {
      if (s.type === 'polyline' && s.points.every(inside)) ids.push(s.id);
      else if (s.type === 'rectangle' && inside(s.p1) && inside(s.p2)) ids.push(s.id);
      else if (s.type === 'circle' && inside(s.center)) ids.push(s.id);
    }
    for (const t of state.texts.values()) {
      if (inside(t.point)) ids.push(t.id);
    }
    if (additive) {
      ids.forEach(id => this.app.store.addToSelection(id));
    } else {
      this.app.store.setSelection(ids);
    }
  }
}

function moveShape(shape, snapshot, dx, dy) {
  if (shape.type === 'polyline') {
    shape.points = snapshot.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
  } else if (shape.type === 'rectangle') {
    shape.p1 = { x: snapshot.p1.x + dx, y: snapshot.p1.y + dy };
    shape.p2 = { x: snapshot.p2.x + dx, y: snapshot.p2.y + dy };
  } else if (shape.type === 'circle') {
    shape.center = { x: snapshot.center.x + dx, y: snapshot.center.y + dy };
  }
}

// ---------------------------------------------------------------------------
class WallTool extends Tool {
  constructor(app) {
    super(app);
    this.startPoint = null;
    this.preview = null;
  }
  activate() {
    this.app.setHint('Wand: zwei Punkte klicken. Weitere Klicks setzen Kette fort. Esc beendet.');
    this.startPoint = null;
    this.app.snap.setFrom(null);
  }
  deactivate() { this.cancel(); }
  cancel() {
    this.startPoint = null;
    this.preview = null;
    this.app.snap.setFrom(null);
  }
  onPointerDown(e) {
    const snap = this.app.eventToWorldSnapped(e);
    const p = snap.point;
    if (!this.startPoint) {
      this.startPoint = p;
      this.app.snap.setFrom(p);
    } else {
      if (dist(this.startPoint, p) < 50) return; // zu kurze Wand
      const thickness = this.app.options.wallThickness;
      const wall = makeWall(this.startPoint, p, thickness);
      this.app.store.execute('Wand zeichnen', cmd.addWall(wall));
      this.startPoint = p;
      this.app.snap.setFrom(p);
    }
    this.app.redraw();
  }
  onPointerMove(e) {
    if (this.startPoint) {
      const snap = this.app.eventToWorldSnapped(e);
      this.preview = { type: 'wall', p1: this.startPoint, p2: snap.point };
      this.app.redraw();
    } else {
      // Trotzdem snappen für Indikator
      this.app.eventToWorldSnapped(e);
      this.app.redraw();
    }
  }
  onKeyDown(e) {
    if (e.key === 'Escape' || e.key === 'Enter') {
      this.cancel();
      this.app.redraw();
    }
  }
  getPreview() { return this.startPoint ? this.preview : null; }
}

// ---------------------------------------------------------------------------
class OpeningTool extends Tool {
  constructor(app, kind) {
    super(app);
    this.kind = kind; // 'door' | 'window'
  }
  activate() {
    this.app.setHint(`${this.kind === 'door' ? 'Tür' : 'Fenster'}: auf eine Wand klicken. Breite in den Eigenschaften anpassbar.`);
  }
  onPointerMove(e) {
    // Wand-Hover anzeigen
    const wp = this.app.eventToWorld(e);
    const nearest = nearestWall(this.app.store.state, wp, this.app.view.screenDistance(20));
    this.app.setHover(nearest ? { kind: 'wall', id: nearest.id } : null);
    this.app.redraw();
  }
  onPointerDown(e) {
    const wp = this.app.eventToWorld(e);
    const nearest = nearestWall(this.app.store.state, wp, this.app.view.screenDistance(40));
    if (!nearest) {
      this.app.setHint(`${this.kind === 'door' ? 'Tür' : 'Fenster'}: bitte auf eine Wand klicken.`);
      return;
    }
    const width = this.kind === 'door' ? this.app.options.doorWidth : this.app.options.windowWidth;
    const wallLen = wallLength(nearest);
    const halfT = width / 2 / wallLen;
    const tRaw = nearest.pr.t;
    const t = clamp(tRaw, halfT, 1 - halfT);
    const opening = makeOpening(this.kind, nearest.id, t, width);
    this.app.store.execute(`${this.kind === 'door' ? 'Tür' : 'Fenster'} einfügen`, cmd.addOpening(opening));
    this.app.store.setSelection([opening.id]);
    this.app.redraw();
  }
}

function nearestWall(state, point, maxDist) {
  let best = null;
  for (const w of state.walls.values()) {
    const pr = projectOnSegment(point, w.p1, w.p2);
    if (pr.distance < maxDist && (!best || pr.distance < best.pr.distance)) {
      best = { id: w.id, pr, ...w };
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
class PolylineTool extends Tool {
  constructor(app) { super(app); this.points = []; this.cursor = null; }
  activate() {
    this.app.setHint('Linie: Punkte klicken. Doppelklick oder Enter beendet. Esc bricht ab.');
    this.points = [];
  }
  cancel() { this.points = []; this.cursor = null; this.app.snap.setFrom(null); }
  onPointerDown(e) {
    const snap = this.app.eventToWorldSnapped(e);
    this.points.push(snap.point);
    this.app.snap.setFrom(snap.point);
    this.app.redraw();
  }
  onPointerMove(e) {
    const snap = this.app.eventToWorldSnapped(e);
    this.cursor = snap.point;
    this.app.redraw();
  }
  onDblClick(e) { this.commit(); }
  onKeyDown(e) {
    if (e.key === 'Enter') this.commit();
    else if (e.key === 'Escape') { this.cancel(); this.app.redraw(); }
  }
  commit() {
    if (this.points.length >= 2) {
      const shape = makeShape('polyline', { points: this.points.map(p => ({ ...p })), closed: false });
      this.app.store.execute('Linie zeichnen', cmd.addShape(shape));
    }
    this.cancel();
    this.app.redraw();
  }
  getPreview() {
    if (this.points.length === 0) return null;
    return { type: 'polyline', points: this.points, cursor: this.cursor };
  }
}

// ---------------------------------------------------------------------------
class RectangleTool extends Tool {
  constructor(app) { super(app); this.p1 = null; this.p2 = null; }
  activate() { this.app.setHint('Rechteck: Ecke klicken, ziehen, Ecke klicken.'); }
  cancel() { this.p1 = null; this.p2 = null; this.app.snap.setFrom(null); }
  onPointerDown(e) {
    const snap = this.app.eventToWorldSnapped(e);
    if (!this.p1) {
      this.p1 = snap.point;
      this.app.snap.setFrom(snap.point);
    } else {
      this.p2 = snap.point;
      if (dist(this.p1, this.p2) > 30) {
        const shape = makeShape('rectangle', { p1: this.p1, p2: this.p2 });
        this.app.store.execute('Rechteck zeichnen', cmd.addShape(shape));
      }
      this.cancel();
    }
    this.app.redraw();
  }
  onPointerMove(e) {
    if (this.p1) {
      const snap = this.app.eventToWorldSnapped(e);
      this.p2 = snap.point;
      this.app.redraw();
    }
  }
  onKeyDown(e) { if (e.key === 'Escape') { this.cancel(); this.app.redraw(); } }
  getPreview() {
    if (this.p1 && this.p2) return { type: 'rectangle', p1: this.p1, p2: this.p2 };
    return null;
  }
}

// ---------------------------------------------------------------------------
class CircleTool extends Tool {
  constructor(app) { super(app); this.center = null; this.radius = 0; }
  activate() { this.app.setHint('Kreis: Mittelpunkt klicken, Radius ziehen, Klick zum Bestätigen.'); }
  cancel() { this.center = null; this.radius = 0; this.app.snap.setFrom(null); }
  onPointerDown(e) {
    const snap = this.app.eventToWorldSnapped(e);
    if (!this.center) {
      this.center = snap.point;
      this.app.snap.setFrom(snap.point);
    } else {
      const r = dist(this.center, snap.point);
      if (r > 30) {
        const shape = makeShape('circle', { center: this.center, radius: r });
        this.app.store.execute('Kreis zeichnen', cmd.addShape(shape));
      }
      this.cancel();
    }
    this.app.redraw();
  }
  onPointerMove(e) {
    if (this.center) {
      const snap = this.app.eventToWorldSnapped(e);
      this.radius = dist(this.center, snap.point);
      this.app.redraw();
    }
  }
  onKeyDown(e) { if (e.key === 'Escape') { this.cancel(); this.app.redraw(); } }
  getPreview() {
    if (this.center) return { type: 'circle', center: this.center, radius: this.radius };
    return null;
  }
}

// ---------------------------------------------------------------------------
class TextTool extends Tool {
  activate() { this.app.setHint('Text: an Position klicken, dann eintippen.'); }
  onPointerDown(e) {
    const wp = this.app.eventToWorld(e);
    const txt = prompt('Text eingeben:');
    if (!txt) return;
    const text = makeText(wp, txt);
    this.app.store.execute('Text einfügen', cmd.addText(text));
    this.app.store.setSelection([text.id]);
    this.app.redraw();
  }
}

// ---------------------------------------------------------------------------
class DimensionTool extends Tool {
  constructor(app) { super(app); this.p1 = null; this.p2 = null; }
  activate() { this.app.setHint('Maß: zwei Punkte klicken. Maßlinie wird automatisch erzeugt.'); }
  cancel() { this.p1 = null; this.p2 = null; this.app.snap.setFrom(null); }
  onPointerDown(e) {
    const snap = this.app.eventToWorldSnapped(e);
    if (!this.p1) {
      this.p1 = snap.point;
      this.app.snap.setFrom(snap.point);
    } else {
      this.p2 = snap.point;
      if (dist(this.p1, this.p2) > 30) {
        const dim = makeDimension(this.p1, this.p2, 800);
        this.app.store.execute('Bemaßung', cmd.addDimension(dim));
      }
      this.cancel();
    }
    this.app.redraw();
  }
  onPointerMove(e) {
    if (this.p1) {
      const snap = this.app.eventToWorldSnapped(e);
      this.p2 = snap.point;
      this.app.redraw();
    }
  }
  onKeyDown(e) { if (e.key === 'Escape') { this.cancel(); this.app.redraw(); } }
  getPreview() {
    if (this.p1 && this.p2) return { type: 'dimension', p1: this.p1, p2: this.p2 };
    return null;
  }
}

// ---------------------------------------------------------------------------
class EraseTool extends Tool {
  activate() { this.app.setHint('Löschen: auf Element klicken.'); }
  onPointerDown(e) {
    const wp = this.app.eventToWorld(e);
    const hit = hitTest(this.app.store.state, this.app.view, wp);
    if (!hit) return;
    this.app.store.execute('löschen', cmd.removeAny(hit.id));
    this.app.redraw();
  }
  onPointerMove(e) {
    const wp = this.app.eventToWorld(e);
    const hit = hitTest(this.app.store.state, this.app.view, wp);
    this.app.setHover(hit);
  }
}

// ---------------------------------------------------------------------------
class ToolManager {
  constructor(app) {
    this.app = app;
    this.tools = {
      select: new SelectTool(app),
      wall: new WallTool(app),
      door: new OpeningTool(app, 'door'),
      window: new OpeningTool(app, 'window'),
      polyline: new PolylineTool(app),
      rectangle: new RectangleTool(app),
      circle: new CircleTool(app),
      text: new TextTool(app),
      dimension: new DimensionTool(app),
      erase: new EraseTool(app),
    };
    this.current = this.tools.select;
    this.currentName = 'select';
    this.current.activate();
  }

  setTool(name) {
    if (this.currentName === name) return;
    this.current.deactivate();
    this.current.cancel();
    this.current = this.tools[name] ?? this.tools.select;
    this.currentName = name in this.tools ? name : 'select';
    this.current.activate();
    this.app.onToolChanged?.(this.currentName);
    this.app.redraw();
  }

  onPointerDown(e) { this.current.onPointerDown(e); }
  onPointerMove(e) { this.current.onPointerMove(e); }
  onPointerUp(e)   { this.current.onPointerUp(e); }
  onDblClick(e)    { this.current.onDblClick(e); }
  onKeyDown(e)     { this.current.onKeyDown(e); }
  getPreview()     { return this.current.getPreview(); }
}

// === persistence.js ===
// Speichern, Laden, Exporte (SVG, PNG).



function serialize(state) {
  return JSON.stringify({
    version: 1,
    name: state.name,
    walls: [...state.walls.values()],
    openings: [...state.openings.values()],
    shapes: [...state.shapes.values()],
    texts: [...state.texts.values()],
    dimensions: [...state.dimensions.values()],
  }, null, 2);
}

function deserialize(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  const state = createEmptyPlan();
  state.name = data.name ?? 'Unbenannt';
  for (const w of data.walls ?? []) state.walls.set(w.id, w);
  for (const o of data.openings ?? []) state.openings.set(o.id, o);
  for (const s of data.shapes ?? []) state.shapes.set(s.id, s);
  for (const t of data.texts ?? []) state.texts.set(t.id, t);
  for (const d of data.dimensions ?? []) state.dimensions.set(d.id, d);
  return state;
}

function saveToFile(state) {
  const json = serialize(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.name || 'plan'}.cadplan`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function loadFromFile(fileInput) {
  return new Promise((resolve, reject) => {
    fileInput.value = '';
    fileInput.onchange = () => {
      const f = fileInput.files?.[0];
      if (!f) return reject('Keine Datei');
      const r = new FileReader();
      r.onload = () => {
        try { resolve(deserialize(r.result)); }
        catch (e) { reject(e); }
      };
      r.onerror = () => reject(r.error);
      r.readAsText(f);
    };
    fileInput.click();
  });
}

// Laden aus localStorage (Auto-Speicher).
function saveLocal(state) {
  try {
    localStorage.setItem('cad-plan-autosave', serialize(state));
    return true;
  } catch (e) { return false; }
}

function loadLocal() {
  try {
    const s = localStorage.getItem('cad-plan-autosave');
    if (!s) return null;
    return deserialize(s);
  } catch (e) { return null; }
}

// ---------------------------------------------------------------------------
// PNG-Export: bestehendes Canvas-Rendering rasterisieren.
function exportPNG(canvas, name = 'plan') {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.png`;
  a.click();
}

// ---------------------------------------------------------------------------
// SVG-Export: Geometrien als SVG schreiben (eigene Renderpipeline).
function exportSVG(state, name = 'plan') {
  const bbox = computeBBox(state);
  const pad = 1000;
  const minX = bbox.min.x - pad;
  const minY = bbox.min.y - pad;
  const w = (bbox.max.x - bbox.min.x) + pad * 2;
  const h = (bbox.max.y - bbox.min.y) + pad * 2;
  if (w <= 0 || h <= 0) return;

  const lines = [];
  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${-minY - h} ${w} ${h}" width="${w/10}cm" height="${h/10}cm">`);
  lines.push(`<g transform="scale(1,-1)" stroke-linecap="square" stroke-linejoin="miter">`);

  // Wände (vereinfacht: Rechtecke)
  for (const wall of state.walls.values()) {
    const corners = wallQuad(wall);
    const d = corners.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
    lines.push(`<path d="${d}" fill="#ffffff" stroke="#1f2328" stroke-width="20"/>`);
  }

  // Öffnungen ausschneiden ist im SVG aufwendig — wir markieren sie zusätzlich
  for (const o of state.openings.values()) {
    const wall = state.walls.get(o.wallId);
    if (!wall) continue;
    const corners = openingQuad(o, wall);
    const d = corners.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
    if (o.type === 'door') {
      lines.push(`<path d="${d}" fill="#ffffff" stroke="none"/>`);
      // Türsymbol
      const arc = doorArcSVG(o, wall);
      lines.push(arc);
    } else {
      lines.push(`<path d="${d}" fill="#eaf3fb" stroke="#1f2328" stroke-width="10"/>`);
    }
  }

  // Freie Formen
  for (const s of state.shapes.values()) {
    if (s.type === 'polyline') {
      const pts = s.points.map(p => `${p.x},${p.y}`).join(' ');
      lines.push(`<polyline points="${pts}" fill="${s.fillColor==='none'?'none':s.fillColor}" stroke="${s.strokeColor}" stroke-width="${s.lineWidth*10}"/>`);
    } else if (s.type === 'rectangle') {
      const x = Math.min(s.p1.x, s.p2.x), y = Math.min(s.p1.y, s.p2.y);
      const w = Math.abs(s.p2.x - s.p1.x), h = Math.abs(s.p2.y - s.p1.y);
      lines.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${s.fillColor==='none'?'none':s.fillColor}" stroke="${s.strokeColor}" stroke-width="${s.lineWidth*10}"/>`);
    } else if (s.type === 'circle') {
      lines.push(`<circle cx="${s.center.x}" cy="${s.center.y}" r="${s.radius}" fill="${s.fillColor==='none'?'none':s.fillColor}" stroke="${s.strokeColor}" stroke-width="${s.lineWidth*10}"/>`);
    }
  }

  // Texte
  for (const t of state.texts.values()) {
    lines.push(`<g transform="translate(${t.point.x},${t.point.y}) scale(1,-1)"><text x="0" y="0" font-size="${t.size}" fill="${t.color}">${escapeXml(t.text)}</text></g>`);
  }

  lines.push(`</g>`);
  lines.push(`</svg>`);

  const blob = new Blob([lines.join('\n')], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function computeBBox(state) {
  const pts = [];
  for (const w of state.walls.values()) { pts.push(w.p1, w.p2); }
  for (const s of state.shapes.values()) {
    if (s.type === 'polyline') pts.push(...s.points);
    else if (s.type === 'rectangle') pts.push(s.p1, s.p2);
    else if (s.type === 'circle') pts.push({ x: s.center.x - s.radius, y: s.center.y - s.radius }, { x: s.center.x + s.radius, y: s.center.y + s.radius });
  }
  for (const t of state.texts.values()) pts.push(t.point);
  for (const d of state.dimensions.values()) { pts.push(d.p1, d.p2); }
  return bboxOfPoints(pts);
}

function wallQuad(wall) {
  const dx = wall.p2.x - wall.p1.x, dy = wall.p2.y - wall.p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [wall.p1, wall.p1, wall.p1, wall.p1];
  const nx = -dy / len, ny = dx / len;
  const t = wall.thickness / 2;
  return [
    { x: wall.p1.x + nx * t, y: wall.p1.y + ny * t },
    { x: wall.p2.x + nx * t, y: wall.p2.y + ny * t },
    { x: wall.p2.x - nx * t, y: wall.p2.y - ny * t },
    { x: wall.p1.x - nx * t, y: wall.p1.y - ny * t },
  ];
}

function openingQuad(o, wall) {
  const dx = wall.p2.x - wall.p1.x, dy = wall.p2.y - wall.p1.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const cx = wall.p1.x + ux * len * o.t;
  const cy = wall.p1.y + uy * len * o.t;
  const half = o.width / 2;
  const t = wall.thickness / 2;
  return [
    { x: cx - ux * half + nx * t, y: cy - uy * half + ny * t },
    { x: cx + ux * half + nx * t, y: cy + uy * half + ny * t },
    { x: cx + ux * half - nx * t, y: cy + uy * half - ny * t },
    { x: cx - ux * half - nx * t, y: cy - uy * half - ny * t },
  ];
}

function doorArcSVG(o, wall) {
  const dx = wall.p2.x - wall.p1.x, dy = wall.p2.y - wall.p1.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const half = o.width / 2;
  const cx = wall.p1.x + ux * len * o.t;
  const cy = wall.p1.y + uy * len * o.t;
  const start = { x: cx - ux * half, y: cy - uy * half };
  const end   = { x: cx + ux * half, y: cy + uy * half };
  const hingeAtStart = o.hinge !== 'right';
  const hinge = hingeAtStart ? start : end;
  const swingSign = o.swing === 'out' ? -1 : 1;
  const leafEnd = { x: hinge.x + nx * swingSign * o.width, y: hinge.y + ny * swingSign * o.width };
  return `<path d="M ${hinge.x} ${hinge.y} L ${leafEnd.x} ${leafEnd.y}" stroke="#1f2328" stroke-width="10" fill="none"/>
          <path d="M ${leafEnd.x} ${leafEnd.y} A ${o.width} ${o.width} 0 0 ${swingSign > 0 ? 0 : 1} ${(hingeAtStart?end:start).x} ${(hingeAtStart?end:start).y}" stroke="#5b6470" stroke-width="6" fill="none" stroke-dasharray="40 30"/>`;
}

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;' }[c]));
}

// === ui.js ===
// UI-Bindings: Werkzeugleiste, Eigenschafts-Panel, Top-Bar, Status.



class UI {
  constructor(app) {
    this.app = app;
    this.propsEl = document.getElementById('props-content');
    this.statusCoords = document.getElementById('status-coords');
    this.statusTool = document.getElementById('status-tool');
    this.statusHint = document.getElementById('status-hint');
    this.statusZoom = document.getElementById('status-zoom');
    this.toolButtons = document.querySelectorAll('#toolbar button');

    this.bindToolbar();
    this.bindTopbar();
    this.bindKeyboard();
    app.store.subscribe(() => this.renderProps());
    this.renderProps();
  }

  bindToolbar() {
    this.toolButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        this.app.tools.setTool(tool);
      });
    });
    this.app.onToolChanged = (name) => {
      this.toolButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === name);
      });
      const labels = {
        select: 'Auswahl', wall: 'Wand', door: 'Tür', window: 'Fenster',
        polyline: 'Linie', rectangle: 'Rechteck', circle: 'Kreis',
        text: 'Text', dimension: 'Maß', erase: 'Löschen',
      };
      this.statusTool.textContent = `Werkzeug: ${labels[name] ?? name}`;
      this.app.canvas.className = `tool-${name}`;
    };
  }

  bindTopbar() {
    document.querySelectorAll('#topbar [data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.action;
        this.app.handleAction(a);
      });
    });

    document.getElementById('opt-autodim').addEventListener('change', (e) => {
      this.app.options.autoDim = e.target.checked;
      this.app.redraw();
    });
    document.getElementById('opt-ortho').addEventListener('change', (e) => {
      this.app.snap.options.ortho = e.target.checked;
    });
    document.getElementById('opt-snap-grid').addEventListener('change', (e) => {
      this.app.snap.options.grid = e.target.checked;
    });
    document.getElementById('opt-snap-endpoint').addEventListener('change', (e) => {
      this.app.snap.options.endpoint = e.target.checked;
      this.app.snap.options.wall = e.target.checked; // beide gekoppelt
    });
    document.getElementById('opt-snap-wall').addEventListener('change', (e) => {
      this.app.snap.options.wall = e.target.checked;
    });
    document.getElementById('opt-wall-thickness').addEventListener('change', (e) => {
      const cm = Math.max(5, Math.min(100, parseFloat(e.target.value) || 24));
      this.app.options.wallThickness = cm * 10; // cm → mm
      e.target.value = cm;
    });
  }

  bindKeyboard() {
    const keys = {
      v: 'select', w: 'wall', d: 'door', f: 'window',
      l: 'polyline', r: 'rectangle', c: 'circle', t: 'text',
      m: 'dimension', x: 'erase',
    };
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select')) return;
      // Modifier-Kombinationen
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.app.store.redo(); else this.app.store.undo();
          this.app.redraw();
          return;
        }
        if (e.key === 'y') {
          e.preventDefault();
          this.app.store.redo();
          this.app.redraw();
          return;
        }
        if (e.key === 's') {
          e.preventDefault();
          this.app.handleAction('save');
          return;
        }
        if (e.key === 'o') {
          e.preventDefault();
          this.app.handleAction('load');
          return;
        }
        if (e.key === 'a') {
          e.preventDefault();
          this.selectAll();
          return;
        }
      }
      if (keys[e.key.toLowerCase()]) {
        this.app.tools.setTool(keys[e.key.toLowerCase()]);
        return;
      }
      this.app.tools.onKeyDown(e);
    });
  }

  selectAll() {
    const s = this.app.store.state;
    const ids = [
      ...s.walls.keys(),
      ...s.openings.keys(),
      ...s.shapes.keys(),
      ...s.texts.keys(),
      ...s.dimensions.keys(),
    ];
    this.app.store.setSelection(ids);
  }

  setStatusCoords(world) {
    this.statusCoords.textContent = `${formatLength(world.x, 'cm')} / ${formatLength(world.y, 'cm')} cm`;
  }
  setHint(text) { this.statusHint.textContent = text; }
  setZoom(zoom) {
    const pct = Math.round(zoom * 100 / 0.2); // 0.2 = 100%
    this.statusZoom.textContent = `${pct}%`;
  }

  // -------------------------------------------------------------------------
  renderProps() {
    const sel = [...this.app.store.selection];
    if (sel.length === 0) {
      this.propsEl.innerHTML = `<p class="empty">Kein Element ausgewählt.<br><br>
        <strong>Tipps:</strong><br>
        • <em>W</em> – Wand zeichnen, mehrere Klicks für Kette<br>
        • <em>D/F</em> – Tür/Fenster auf eine Wand klicken<br>
        • <em>V</em> – Auswahl, mit Maus ziehen<br>
        • <em>Mausrad</em> – Zoomen<br>
        • <em>Mittlere Maus</em> oder <em>Leertaste</em> + Maus – Verschieben<br>
        • <em>Strg+Z/Y</em> – Rückgängig/Wiederholen</p>`;
      return;
    }
    if (sel.length > 1) {
      this.propsEl.innerHTML = `<div class="selection-count">${sel.length} Elemente ausgewählt</div>
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>`;
      document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
      return;
    }
    const id = sel[0];
    const state = this.app.store.state;
    if (state.walls.has(id)) this.renderWallProps(state.walls.get(id));
    else if (state.openings.has(id)) this.renderOpeningProps(state.openings.get(id));
    else if (state.shapes.has(id)) this.renderShapeProps(state.shapes.get(id));
    else if (state.texts.has(id)) this.renderTextProps(state.texts.get(id));
    else if (state.dimensions.has(id)) this.renderDimensionProps(state.dimensions.get(id));
  }

  renderWallProps(wall) {
    const len = wallLength(wall);
    this.propsEl.innerHTML = `
      <div class="group">
        <h4>Wand</h4>
        <div class="field"><label>Länge</label><input type="number" id="wall-length" value="${(len/10).toFixed(1)}" step="0.1"> cm</div>
        <div class="field"><label>Stärke</label><input type="number" id="wall-thickness" value="${(wall.thickness/10).toFixed(1)}" step="0.5"> cm</div>
        <div class="field"><label>P1</label><span>${(wall.p1.x/10).toFixed(1)} / ${(wall.p1.y/10).toFixed(1)} cm</span></div>
        <div class="field"><label>P2</label><span>${(wall.p2.x/10).toFixed(1)} / ${(wall.p2.y/10).toFixed(1)} cm</span></div>
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>
      </div>`;
    document.getElementById('wall-length').addEventListener('change', (e) => {
      const newLen = Math.max(50, parseFloat(e.target.value) * 10);
      const dir = wallDirection(wall);
      const newP2 = { x: wall.p1.x + dir.x * newLen, y: wall.p1.y + dir.y * newLen };
      this.updateWall(wall.id, { p2: newP2 });
    });
    document.getElementById('wall-thickness').addEventListener('change', (e) => {
      const t = Math.max(50, parseFloat(e.target.value) * 10);
      this.updateWall(wall.id, { thickness: t });
    });
    document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
  }

  renderOpeningProps(o) {
    const wall = this.app.store.state.walls.get(o.wallId);
    const wlen = wall ? wallLength(wall) : 0;
    const distFromStart = wlen * o.t - o.width / 2;
    this.propsEl.innerHTML = `
      <div class="group">
        <h4>${o.type === 'door' ? 'Tür' : 'Fenster'}</h4>
        <div class="field"><label>Breite</label><input type="number" id="op-width" value="${(o.width/10).toFixed(1)}" min="20" step="0.5"> cm</div>
        <div class="field"><label>Abstand Anfang</label><input type="number" id="op-dist" value="${(distFromStart/10).toFixed(1)}" min="0" step="0.5"> cm</div>
        ${o.type === 'door' ? `
          <div class="field"><label>Anschlag</label>
            <select id="op-hinge">
              <option value="left" ${o.hinge==='left'?'selected':''}>links</option>
              <option value="right" ${o.hinge==='right'?'selected':''}>rechts</option>
            </select>
          </div>
          <div class="field"><label>Öffnung</label>
            <select id="op-swing">
              <option value="in" ${o.swing==='in'?'selected':''}>nach innen</option>
              <option value="out" ${o.swing==='out'?'selected':''}>nach außen</option>
            </select>
          </div>
        ` : `
          <div class="field"><label>Brüstung</label><input type="number" id="op-sill" value="${(o.sillHeight/10).toFixed(1)}" min="0" step="1"> cm</div>
          <div class="field"><label>Höhe</label><input type="number" id="op-height" value="${(o.height/10).toFixed(1)}" min="10" step="1"> cm</div>
        `}
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>
      </div>`;
    document.getElementById('op-width').addEventListener('change', (e) => {
      const w = Math.max(200, parseFloat(e.target.value) * 10);
      this.updateOpening(o.id, { width: w });
    });
    document.getElementById('op-dist').addEventListener('change', (e) => {
      if (!wall) return;
      const distCm = Math.max(0, parseFloat(e.target.value));
      const distMm = distCm * 10;
      const newT = (distMm + o.width / 2) / wlen;
      this.updateOpening(o.id, { t: Math.max(o.width/2/wlen, Math.min(1 - o.width/2/wlen, newT)) });
    });
    if (o.type === 'door') {
      document.getElementById('op-hinge').addEventListener('change', (e) => this.updateOpening(o.id, { hinge: e.target.value }));
      document.getElementById('op-swing').addEventListener('change', (e) => this.updateOpening(o.id, { swing: e.target.value }));
    } else {
      document.getElementById('op-sill').addEventListener('change', (e) => this.updateOpening(o.id, { sillHeight: parseFloat(e.target.value) * 10 }));
      document.getElementById('op-height').addEventListener('change', (e) => this.updateOpening(o.id, { height: parseFloat(e.target.value) * 10 }));
    }
    document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
  }

  renderShapeProps(s) {
    let extra = '';
    if (s.type === 'rectangle') {
      const w = Math.abs(s.p2.x - s.p1.x) / 10;
      const h = Math.abs(s.p2.y - s.p1.y) / 10;
      extra = `<div class="field"><label>Breite</label><span>${w.toFixed(1)} cm</span></div>
               <div class="field"><label>Höhe</label><span>${h.toFixed(1)} cm</span></div>`;
    } else if (s.type === 'circle') {
      extra = `<div class="field"><label>Radius</label><input type="number" id="sh-radius" value="${(s.radius/10).toFixed(1)}" min="1"> cm</div>`;
    } else if (s.type === 'polyline') {
      let total = 0;
      for (let i = 0; i < s.points.length - 1; i++) total += dist(s.points[i], s.points[i+1]);
      extra = `<div class="field"><label>Länge</label><span>${(total/10).toFixed(1)} cm</span></div>
               <div class="field"><label>Punkte</label><span>${s.points.length}</span></div>`;
    }
    this.propsEl.innerHTML = `
      <div class="group">
        <h4>${labelForShape(s.type)}</h4>
        ${extra}
        <div class="field"><label>Linie</label><input type="color" id="sh-stroke" value="${s.strokeColor}"></div>
        <div class="field"><label>Füllung</label>
          <select id="sh-fill-mode">
            <option value="none" ${s.fillColor==='none'?'selected':''}>keine</option>
            <option value="color" ${s.fillColor!=='none'?'selected':''}>Farbe</option>
          </select>
        </div>
        ${s.fillColor !== 'none' ? `<div class="field"><label>Farbe</label><input type="color" id="sh-fill" value="${s.fillColor}"></div>` : ''}
        <div class="field"><label>Strichst.</label><input type="number" id="sh-width" value="${s.lineWidth}" min="0.5" step="0.5"></div>
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>
      </div>`;
    if (s.type === 'circle') {
      document.getElementById('sh-radius').addEventListener('change', (e) => {
        this.updateShape(s.id, { radius: Math.max(10, parseFloat(e.target.value) * 10) });
      });
    }
    document.getElementById('sh-stroke').addEventListener('change', (e) => this.updateShape(s.id, { strokeColor: e.target.value }));
    document.getElementById('sh-fill-mode').addEventListener('change', (e) => {
      if (e.target.value === 'none') this.updateShape(s.id, { fillColor: 'none' });
      else this.updateShape(s.id, { fillColor: '#e3e6eb' });
    });
    const fillInput = document.getElementById('sh-fill');
    if (fillInput) fillInput.addEventListener('change', (e) => this.updateShape(s.id, { fillColor: e.target.value }));
    document.getElementById('sh-width').addEventListener('change', (e) => this.updateShape(s.id, { lineWidth: parseFloat(e.target.value) }));
    document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
  }

  renderTextProps(t) {
    this.propsEl.innerHTML = `
      <div class="group">
        <h4>Text</h4>
        <div class="field"><label>Inhalt</label><input type="text" id="tx-text" value="${escapeHtml(t.text)}"></div>
        <div class="field"><label>Größe</label><input type="number" id="tx-size" value="${(t.size/10).toFixed(1)}" min="1" step="0.5"> cm</div>
        <div class="field"><label>Farbe</label><input type="color" id="tx-color" value="${t.color}"></div>
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>
      </div>`;
    document.getElementById('tx-text').addEventListener('change', (e) => {
      this.app.store.execute('Text ändern', cmd.updateText(t.id, { text: e.target.value }));
      this.app.redraw();
    });
    document.getElementById('tx-size').addEventListener('change', (e) => {
      this.app.store.execute('Textgröße', cmd.updateText(t.id, { size: Math.max(10, parseFloat(e.target.value) * 10) }));
      this.app.redraw();
    });
    document.getElementById('tx-color').addEventListener('change', (e) => {
      this.app.store.execute('Textfarbe', cmd.updateText(t.id, { color: e.target.value }));
      this.app.redraw();
    });
    document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
  }

  renderDimensionProps(d) {
    const len = dist(d.p1, d.p2);
    this.propsEl.innerHTML = `
      <div class="group">
        <h4>Bemaßung</h4>
        <div class="field"><label>Länge</label><span>${(len/10).toFixed(1)} cm</span></div>
        <div class="field"><label>Versatz</label><input type="number" id="dim-offset" value="${(d.offset/10).toFixed(1)}" step="1"> cm</div>
        <div class="btn-row">
          <button id="prop-delete" class="danger">Löschen</button>
        </div>
      </div>`;
    document.getElementById('dim-offset').addEventListener('change', (e) => {
      this.app.store.execute('Maßversatz', (state) => {
        const cur = state.dimensions.get(d.id);
        const old = cur.offset;
        cur.offset = parseFloat(e.target.value) * 10;
        return () => {
          const c = state.dimensions.get(d.id);
          const o = c.offset;
          c.offset = old;
          return () => { c.offset = o; return null; };
        };
      });
      this.app.redraw();
    });
    document.getElementById('prop-delete').addEventListener('click', () => this.deleteSelection());
  }

  updateWall(id, patch) {
    this.app.store.execute('Wand bearbeiten', cmd.updateWall(id, patch));
    this.app.redraw();
  }
  updateOpening(id, patch) {
    this.app.store.execute('Öffnung bearbeiten', cmd.updateOpening(id, patch));
    this.app.redraw();
  }
  updateShape(id, patch) {
    this.app.store.execute('Form bearbeiten', cmd.updateShape(id, patch));
    this.app.redraw();
  }
  deleteSelection() {
    const ids = [...this.app.store.selection];
    if (ids.length === 0) return;
    this.app.store.execute('löschen', compose(ids.map(id => cmd.removeAny(id))));
    this.app.store.clearSelection();
    this.app.redraw();
  }
}

function escapeHtml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;' }[c]));
}

function labelForShape(t) {
  return { polyline: 'Linie', rectangle: 'Rechteck', circle: 'Kreis' }[t] ?? t;
}

// === main.js ===
// Anwendungs-Bootstrap. Bindet alle Module zusammen.









class App {
  constructor() {
    this.canvas = document.getElementById('cad');
    this.view = new View(this.canvas);
    this.options = {
      autoDim: true,
      wallThickness: 240,
      doorWidth: 900,
      windowWidth: 1200,
    };

    // Auto-Save laden, falls vorhanden
    const restored = loadLocal();
    this.store = new Store(restored ?? createEmptyPlan());

    this.snap = new Snap(this.store, this.view, {
      grid: true,
      endpoint: true,
      wall: true,
      ortho: true,
    });
    this.renderer = new Renderer(this.canvas, this.view);
    // UI muss vor Tools existieren, da Tool-Aktivierung setHint nutzt.
    this.uiPlaceholder = { setHint: () => {}, setStatusCoords: () => {}, setZoom: () => {} };
    this.ui = this.uiPlaceholder;
    this.tools = new ToolManager(this);
    this.ui = new UI(this);
    // Initiale Tool-Aktivierung erneut, damit Hint korrekt erscheint
    this.tools.current.activate();

    this.hover = null;
    this.lastSnap = null;
    this._dirty = false;

    this.bindCanvas();
    this.bindFileInput();
    this.bindResize();
    this.bindAutoSave();

    this.view.resize();
    this.redraw();
  }

  bindCanvas() {
    const c = this.canvas;
    let isPanning = false;
    let panStart = null;
    let spaceDown = false;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') spaceDown = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') spaceDown = false;
    });

    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      if (e.button === 1 || (e.button === 0 && spaceDown)) {
        isPanning = true;
        panStart = { x: e.clientX, y: e.clientY };
        c.classList.add('panning');
        return;
      }
      if (e.button === 0) this.tools.onPointerDown(e);
    });
    c.addEventListener('pointermove', (e) => {
      this.ui.setStatusCoords(this.eventToWorld(e));
      if (isPanning) {
        const dx = e.clientX - panStart.x;
        const dy = e.clientY - panStart.y;
        this.view.panBy(dx, dy);
        panStart = { x: e.clientX, y: e.clientY };
        this.redraw();
        return;
      }
      this.tools.onPointerMove(e);
    });
    c.addEventListener('pointerup', (e) => {
      c.releasePointerCapture(e.pointerId);
      if (isPanning) {
        isPanning = false;
        c.classList.remove('panning');
        return;
      }
      if (e.button === 0) this.tools.onPointerUp(e);
    });
    c.addEventListener('dblclick', (e) => this.tools.onDblClick(e));
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = c.getBoundingClientRect();
      const point = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      this.view.zoomAt(point, factor);
      this.ui.setZoom(this.view.zoom);
      this.redraw();
    }, { passive: false });
  }

  bindFileInput() {
    this.fileInput = document.getElementById('file-input');
  }

  bindResize() {
    const ro = new ResizeObserver(() => {
      this.view.resize();
      this.redraw();
    });
    ro.observe(this.canvas.parentElement);
  }

  bindAutoSave() {
    setInterval(() => {
      saveLocal(this.store.state);
    }, 5000);
    window.addEventListener('beforeunload', () => saveLocal(this.store.state));
  }

  eventToWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return this.view.screenToWorld({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  eventToWorldSnapped(e, opts) {
    const world = this.eventToWorld(e);
    const result = this.snap.snap(world, opts);
    this.lastSnap = result;
    return result;
  }

  setHint(text) { this.ui.setHint(text); }
  setHover(hit) {
    if ((this.hover && hit && this.hover.id === hit.id) || (!this.hover && !hit)) return;
    this.hover = hit;
    this.redraw();
  }

  redraw() {
    if (this._dirty) return;
    this._dirty = true;
    requestAnimationFrame(() => {
      this._dirty = false;
      this.renderer.render(
        this.store.state,
        this.store.selection,
        this.lastSnap,
        this.hover,
        this.tools.getPreview(),
        this.options,
      );
      this.ui.setZoom(this.view.zoom);
    });
  }

  handleAction(action) {
    switch (action) {
      case 'new':
        if (confirm('Neuen, leeren Plan beginnen? Aktueller Plan wird verworfen.')) {
          this.store.state = createEmptyPlan();
          this.store.history = [];
          this.store.future = [];
          this.store.clearSelection();
          this.store.notify('new');
          this.redraw();
        }
        break;
      case 'undo': this.store.undo(); this.redraw(); break;
      case 'redo': this.store.redo(); this.redraw(); break;
      case 'save': saveToFile(this.store.state); break;
      case 'load':
        loadFromFile(this.fileInput).then(state => {
          this.store.state = state;
          this.store.history = [];
          this.store.future = [];
          this.store.clearSelection();
          this.store.notify('loaded');
          this.zoomFit();
        }).catch(err => alert('Fehler beim Laden: ' + err));
        break;
      case 'export-svg': exportSVG(this.store.state, this.store.state.name || 'plan'); break;
      case 'export-png': exportPNG(this.canvas, this.store.state.name || 'plan'); break;
      case 'zoom-fit': this.zoomFit(); break;
    }
  }

  zoomFit() {
    const pts = [];
    const s = this.store.state;
    for (const w of s.walls.values()) { pts.push(w.p1, w.p2); }
    for (const sh of s.shapes.values()) {
      if (sh.type === 'polyline') pts.push(...sh.points);
      else if (sh.type === 'rectangle') pts.push(sh.p1, sh.p2);
      else if (sh.type === 'circle') pts.push(
        { x: sh.center.x - sh.radius, y: sh.center.y - sh.radius },
        { x: sh.center.x + sh.radius, y: sh.center.y + sh.radius },
      );
    }
    for (const t of s.texts.values()) pts.push(t.point);
    if (pts.length === 0) {
      this.view.cx = 0; this.view.cy = 0; this.view.zoom = 0.2;
    } else {
      const bb = bboxOfPoints(pts, 2000);
      this.view.fitBounds(bb.min, bb.max);
    }
    this.redraw();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.cad = new App();
});

})();
