// Speichern, Laden, Exporte (SVG, PNG).

import { createEmptyPlan } from './model.js';
import { bboxOfPoints } from './geometry.js';

export function serialize(state) {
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

export function deserialize(json) {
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

export function saveToFile(state) {
  const json = serialize(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.name || 'plan'}.cadplan`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function loadFromFile(fileInput) {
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
export function saveLocal(state) {
  try {
    localStorage.setItem('cad-plan-autosave', serialize(state));
    return true;
  } catch (e) { return false; }
}

export function loadLocal() {
  try {
    const s = localStorage.getItem('cad-plan-autosave');
    if (!s) return null;
    return deserialize(s);
  } catch (e) { return null; }
}

// ---------------------------------------------------------------------------
// PNG-Export: bestehendes Canvas-Rendering rasterisieren.
export function exportPNG(canvas, name = 'plan') {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.png`;
  a.click();
}

// ---------------------------------------------------------------------------
// SVG-Export: Geometrien als SVG schreiben (eigene Renderpipeline).
export function exportSVG(state, name = 'plan') {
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
