// Werkzeugsystem. Behandelt Pointer-/Tastatur-Eingaben, liefert Vorschauen.

import {
  v, add, sub, mul, dist, dist2, projectOnSegment, norm, perp, dot, clamp,
} from './geometry.js';
import {
  cmd, compose, makeWall, makeOpening, makeShape, makeText, makeDimension,
  wallLength, wallDirection, openingsOnWall, openingEnds, openingCenter,
  DEFAULT_DOOR_WIDTH, DEFAULT_WINDOW_WIDTH,
} from './model.js';

// ---------------------------------------------------------------------------
// Hit-Testing: liefert das oberste Element unter dem Punkt oder null.

export function hitTest(state, view, worldPoint) {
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
export class ToolManager {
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
