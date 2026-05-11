// Kamera und Koordinatensystem.
// Welt: mm, y nach oben (mathematisch). Bildschirm: px, y nach unten.

export class View {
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
