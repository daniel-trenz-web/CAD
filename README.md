# CAD Raumplaner

Ein vollständig eigenständiges 2D-CAD-System für Raum- und Wohnungsgrundrisse,
das komplett im Browser läuft – ohne Build, ohne Backend.

## Funktionen

- **Wände zeichnen** mit konfigurierbarer Stärke (Standard 24 cm)
- **Türen und Fenster** als parametrische Öffnungen auf Wänden
  - Breite, Position, Anschlag (links/rechts), Öffnungsrichtung anpassbar
  - Per Drag entlang der Wand verschiebbar
- **Automatische Bemaßung** nach DIN-Konvention
  - Pro Wand eine Kette von Maßen mit Abständen zu Öffnungskanten
  - Gesamtmaß zusätzlich
- **Freie Elemente**: Polylinien, Rechtecke, Kreise, Texte
- **Manuelle Bemaßung** zwischen beliebigen Punkten
- **Snap-System**: Endpunkt-, Wand-, Raster-, Ortho-Fang
- **Undo/Redo**: vollständige Historie
- **Speichern/Laden** als JSON (`.cadplan`)
- **Export** als SVG (vektoriell) und PNG (raster)
- **Auto-Speicherung** im Browser (localStorage)

## Bedienung

### Werkzeuge

| Werkzeug | Taste | Beschreibung |
|---|---|---|
| Auswahl | `V` | Elemente klicken/ziehen, Mehrfachauswahl mit Shift |
| Wand | `W` | Zwei Punkte klicken; Folgeklicks setzen Kette fort |
| Tür | `D` | Auf eine Wand klicken |
| Fenster | `F` | Auf eine Wand klicken |
| Linie | `L` | Punkte klicken, Doppelklick/Enter beendet |
| Rechteck | `R` | Zwei Eckpunkte klicken |
| Kreis | `C` | Mittelpunkt + Radiuspunkt klicken |
| Text | `T` | Position klicken, Text eingeben |
| Maß | `M` | Zwei Punkte für manuelle Bemaßung |
| Löschen | `X` | Element zum Löschen anklicken |

### Navigation

- **Mausrad**: Zoomen (am Cursor)
- **Mittlere Maustaste** oder **Leertaste + Maus**: Verschieben
- **Strg + Z / Y**: Rückgängig / Wiederholen
- **Strg + S / O**: Speichern / Laden
- **Strg + A**: Alles auswählen
- **Entf**: Auswahl löschen

### Eigenschaften

Rechte Seitenleiste zeigt die Eigenschaften des gewählten Elements
und erlaubt direkte Bearbeitung (Wandlänge/-stärke, Türbreite, Anschlag, …).

## Datei starten

Einfach `index.html` per Doppelklick im Browser öffnen. Kein Server, keine
Installation. `cad.js` (das fertige Bundle) und `styles.css` müssen
neben `index.html` liegen.

## Quelle bearbeiten

Die `src/`-Module sind die bearbeitbare Quelle. Nach Änderungen Bundle neu bauen:

```bash
node build.js   # erzeugt cad.js neu
```

## Technik

- Reines HTML5 + ES Modules, keine Abhängigkeiten
- Rendering über HTML5 Canvas
- Architekturmodule:
  - `geometry.js` – Vektor- und Linenrechnung
  - `model.js` – Datenmodell, Befehle, Undo/Redo
  - `view.js` – Kamera (Zoom, Pan, Welt↔Bildschirm)
  - `snap.js` – Fangverhalten
  - `renderer.js` – Canvas-Rendering inkl. Gehrung
  - `dimensions.js` – DIN-Bemaßung
  - `tools.js` – Werkzeuge mit Pointer-Statemachines
  - `ui.js` – Werkzeugleiste, Eigenschaften-Panel
  - `persistence.js` – Speichern, Laden, Export
  - `main.js` – App-Bootstrap

Alle Längen werden intern in Millimetern verwaltet und in Zentimetern angezeigt.
