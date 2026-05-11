// UI-Bindings: Werkzeugleiste, Eigenschafts-Panel, Top-Bar, Status.

import { cmd, compose, wallLength, wallDirection } from './model.js';
import { dist, formatLength } from './geometry.js';

export class UI {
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
