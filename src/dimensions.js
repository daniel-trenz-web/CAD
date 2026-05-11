// Automatische Bemaßung nach DIN-Konvention für Bauwerksbemaßungen.
// Pro Wand wird eine Bemaßungskette außerhalb der Wand erstellt:
// Abstände von Wandanfang zu Öffnungskanten und Öffnungsbreiten.

import { add, sub, mul, perp, norm, dist, dot, sign } from './geometry.js';
import { wallLength, wallDirection, openingsOnWall } from './model.js';

const AUTO_OFFSET = 600; // 60 cm Abstand der Maßlinie zur Wandachse

export function computeAutoDimensions(state) {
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
