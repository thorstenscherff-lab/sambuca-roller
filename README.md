# Sambuca Roller – Testversion 1

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Version 1 ist eine reine Fahr-Testversion ohne Aufgaben, ohne Punkte, ohne Konto und ohne Server-Backend.

**Spielen:** https://thorstenscherff-lab.github.io/sambuca-roller/ (Handy im Hochformat oder PC)

## Steuerung
| | PC (Tastatur) | Handy (Touch) |
|---|---|---|
| Gas | ↑ oder W | Taste **GAS** (rechts) oder Stick nach oben |
| Bremse / rückwärts | ↓, S oder Leertaste (im Stand halten = langsam rückwärts) | Taste **BREMSE** |
| Lenken | ← → oder A D | Stick links |
| Zurück zum Start (Piazza della Vittoria) | R | Knopf ↺ oben links |
| Minikarte an/aus | M | – |

Bis ca. 49 km/h auf Straßen und Plätzen, ca. 25 km/h abseits. Gebäude sind feste Hindernisse. Durchfahrten unter Gebäuden (z. B. Corso Umberto I am Municipio) sind befahrbar und gestrichelt markiert. Die Kamera folgt dem Roller; die kürzere Bildschirmseite zeigt etwa 160 m.

## Lokal starten
`index.html` im Browser öffnen (läuft auch ohne Server). Oder:
```bash
python3 -m http.server 8765    # dann http://127.0.0.1:8765/   (?fps zeigt die Bildrate)
```
Keine Laufzeit-Abhängigkeiten, kein CDN; 4 Dateien, ca. 307 KB.

## Aufbau
```
index.html, css/spiel.css, js/spiel.js   Spiel (eigener Code, Canvas 2D)
daten/sambuca.js                          Kartendaten, aus OpenStreetMap erzeugt
werkzeuge/baue_daten.py                   erzeugt daten/sambuca.js (reproduzierbar, byte-identisch)
werkzeuge/osm_auszug_2026-10-27.json      OSM-Auszug (nur Wege, Gebäudeumrisse, Flächen, Straßennamen)
test/                                     automatischer Selbsttest (Playwright)
```
Daten neu erzeugen: `python3 werkzeuge/baue_daten.py` (braucht `shapely`).

## Daten und Lizenz
- Kartendaten: **© OpenStreetMap-Mitwirkende**, lizenziert unter der **Open Database License (ODbL) 1.0**, https://www.openstreetmap.org/copyright. Stand des Abrufs: 27.10.2026. Der Hinweis „© OpenStreetMap-Mitwirkende (ODbL)“ steht im Spiel dauerhaft am unteren Rand. `daten/sambuca.js` und `werkzeuge/osm_auszug_2026-10-27.json` sind aus OSM abgeleitete Datenbanken und stehen ebenfalls unter ODbL 1.0.
- Grafik: vollständig per eigenem Code gezeichnet. Es werden keine Luftbilder, Fotos oder fremden Grafiken verwendet.
- Hervorgehobene Bauten (Namen aus OSM): Chiesa Madre, Santa Caterina, Municipio, Ex Ospedale, Chiesa del Carmine, San Giuseppe, San Michele, Purgatorio, Palazzo Panitteri, Chiesa del Rosario, Chiesa della Concezione, Chiesa dei Vassalli. Kuppel und Türme werden aus dem OSM-Umriss abgeleitet (Kuppel über der breitesten Stelle des Kreuzgrundrisses, Türme an OSM-Eckpunkten bzw. am OSM-Vorsprung); Größen sind geschätzt.
- Es werden keine Geschäfte oder Betriebe angezeigt, nur Straßen-, Platz- und Kirchennamen.

## Bekannte Mängel
1. Dachfarben sind nicht echt: OSM enthält keine Dachdaten, die Verteilung von Ziegel-, Terrakotta- und grauen Flachdächern ist geschätzt.
2. OSM ist im Osten des Quartiere Saraceno lückenhaft; dort fehlen Häuser.
3. Keine Gebäudehöhen und kein Hang.
4. Die Roller-Grafik ist zur besseren Sichtbarkeit vergrößert (Kollision bleibt maßstäblich).
5. KI-Autos sind einfach (keine Einbahnstraßen, keine Vorfahrt), keine Fußgänger, kein Ton.
6. Gassen zwischen Häusern sind auch dort befahrbar, wo OSM keine Straße kennt.
7. Auf echten Handys noch wenig getestet.

## Selbsttest
```bash
cd test && npm i && npx playwright install chromium
(cd .. && python3 -m http.server 8765 --bind 127.0.0.1 &)
TEST_AUSGABE=./ergebnis node selbsttest.js
```
