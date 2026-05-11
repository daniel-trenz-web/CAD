// Anwendungs-Bootstrap. Bindet alle Module zusammen.

import { Store, createEmptyPlan } from './model.js';
import { View } from './view.js';
import { Snap } from './snap.js';
import { Renderer } from './renderer.js';
import { ToolManager } from './tools.js';
import { UI } from './ui.js';
import {
  serialize, deserialize, saveToFile, loadFromFile,
  saveLocal, loadLocal, exportPNG, exportSVG,
} from './persistence.js';
import { bboxOfPoints } from './geometry.js';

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
