// Canvas-Renderer. Zeichnet Plan, Vorschauen, Auswahl, Fanghinweise.

import {
  v, add, sub, mul, norm, perp, dist, dot, cross, sign, angle,
  lineLineIntersect, formatLength, lerp,
} from './geometry.js';
import {
  wallLength, wallDirection, wallNormal, openingsOnWall, openingEnds,
  wallsConnectedAt,
} from './model.js';
import { computeAutoDimensions } from './dimensions.js';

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

export class Renderer {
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
