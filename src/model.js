// Datenmodell und Befehlsverwaltung mit Undo/Redo.
// Alle Längenangaben in mm. Winkel in Radiant.

import { v, dist, sub, norm, perp, add, mul, projectOnSegment, clamp } from './geometry.js';

let _id = 0;
export const uid = (prefix = 'e') => `${prefix}_${++_id}`;

export const DEFAULT_WALL_THICKNESS = 240; // 24 cm
export const DEFAULT_DOOR_WIDTH = 900;
export const DEFAULT_WINDOW_WIDTH = 1200;

export function createEmptyPlan() {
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

export class Store {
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

export const cmd = {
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
export function compose(commands) {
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

export function wallLength(wall) {
  return dist(wall.p1, wall.p2);
}

export function wallDirection(wall) {
  return norm(sub(wall.p2, wall.p1));
}

export function wallNormal(wall) {
  return perp(wallDirection(wall));
}

// Position einer Öffnung im Weltraum (Mittelpunkt der Öffnung auf der Wandachse).
export function openingCenter(opening, wall) {
  const d = wallDirection(wall);
  const t = clamp(opening.t, 0, 1);
  return add(wall.p1, mul(sub(wall.p2, wall.p1), t));
}

// Liefert die Endpunkte der Öffnung entlang der Wandachse.
export function openingEnds(opening, wall) {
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
export function projectOntoWall(point, wall) {
  return projectOnSegment(point, wall.p1, wall.p2);
}

// Liefert alle Wände, deren Endpunkt sich an `point` befindet (innerhalb tol).
export function wallsConnectedAt(state, point, tol = 1, excludeId = null) {
  const result = [];
  for (const w of state.walls.values()) {
    if (w.id === excludeId) continue;
    if (dist(w.p1, point) < tol) result.push({ wall: w, endpoint: 'p1' });
    else if (dist(w.p2, point) < tol) result.push({ wall: w, endpoint: 'p2' });
  }
  return result;
}

// Liefert die Öffnungen einer Wand, nach Position sortiert.
export function openingsOnWall(state, wallId) {
  const list = [];
  for (const o of state.openings.values()) {
    if (o.wallId === wallId) list.push(o);
  }
  list.sort((a, b) => a.t - b.t);
  return list;
}

// ---------------------------------------------------------------------------
// Factories für neue Elemente.

export function makeWall(p1, p2, thickness = DEFAULT_WALL_THICKNESS) {
  return {
    id: uid('w'),
    type: 'wall',
    p1: { ...p1 },
    p2: { ...p2 },
    thickness,
  };
}

export function makeOpening(kind, wallId, t, width) {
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

export function makeShape(kind, props) {
  return {
    id: uid('s'),
    type: kind, // 'polyline' | 'rectangle' | 'circle'
    strokeColor: '#1f2328',
    fillColor: 'none',
    lineWidth: 1,
    ...props,
  };
}

export function makeText(point, text) {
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

export function makeDimension(p1, p2, offset = 600) {
  return {
    id: uid('dim'),
    type: 'dimension',
    p1: { ...p1 },
    p2: { ...p2 },
    offset, // Abstand der Maßlinie vom Bezug, senkrecht
  };
}
