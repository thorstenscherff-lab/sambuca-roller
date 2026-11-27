# Sambuca Roller – Testversion 2 (lokal, nicht veröffentlicht)

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Version 2 ist weiterhin eine reine Fahr-Testversion ohne Aufgaben, ohne Punkte, ohne Konto und ohne Server-Backend.

Veröffentlicht ist nur Testversion 1 (https://thorstenscherff-lab.github.io/sambuca-roller/). Diese Version 2 liegt nur lokal.

## Was ist neu gegenüber Testversion 1
- **Fahren nur mit dem Stick (Handy):** Gas und Bremse gibt es nicht mehr. Daumen irgendwo im unteren Bildschirmbereich aufsetzen und in die gewünschte Fahrtrichtung ziehen. Die Stickrichtung ist die Fahrtrichtung auf der Karte (oben = Norden), der Ausschlag bestimmt das Tempo. Beim Loslassen rollt der Roller zügig aus.
- **Gleiten an Hauswänden:** Wer schräg gegen eine Wand fährt, gleitet daran entlang, statt hängen zu bleiben. Kleine Vorsprünge im Hausumriss sind für die Kollision geglättet.
- **Näher dran:** Die Kamera zeigt auf der kürzeren Bildschirmseite etwa 48 m statt 160 m (bei Tempo bis zu 30 % mehr). Roller und Gassen sind dadurch deutlich größer.
- **Gassen:** Gassen werden von Fassade zu Fassade als Pflaster gezeichnet; die Breite ergibt sich aus den OSM-Hausumrissen. Asphalt gibt es nur noch auf Hauptstraßen.
- **Dächer:** Die Dachtypen hängen vom Ortsteil ab (geschätzt, siehe unten). Alte Hohlziegel-Dächer (coppi siciliani) sind verwittert und fleckig, mit Mörtel am First. Der First liegt parallel zur Straße. Kleine Altstadthäuser haben Pultdächer, große Umrisse sind in mehrere Dachstreifen geteilt. Neubauten haben rote Ziegeldächer, auch Walmdächer, oder graue Flachdächer mit Wassertank.
- **Querformat:** Es gibt nur noch einen kleineren Stick (92 px, ca. 1/4 der Höhe) in der linken Hälfte.

## Steuerung
| | PC (Tastatur) | Handy (Touch) |
|---|---|---|
| Fahren | ↑/W Gas, ←/→ bzw. A/D lenken | Stick in Fahrtrichtung ziehen, Ausschlag = Tempo |
| Bremse / rückwärts | ↓, S oder Leertaste | Stick loslassen (rollt aus) oder in Gegenrichtung ziehen |
| Zurück zum Start | R | Knopf ↺ oben links |
| Minikarte an/aus | M | – |

## Lokal starten
`index.html` im Browser öffnen (läuft ohne Server) oder `python3 -m http.server 8766` und dann http://127.0.0.1:8766/ öffnen.

## Daten und Lizenz
- Kartendaten: **© OpenStreetMap-Mitwirkende**, **ODbL 1.0** (https://www.openstreetmap.org/copyright), Abruf vom 27.10.2026. Der Hinweis steht im Spiel dauerhaft am unteren Rand. `daten/sambuca.js` und `werkzeuge/osm_auszug_2026-10-27.json` sind aus OSM abgeleitete Datenbanken unter ODbL 1.0.
- Die Grafik ist vollständig mit eigenem Code gezeichnet. Es werden keine Luftbilder, Fotos oder fremden Grafiken verwendet.
- Dächer: OSM enthält keine Dachdaten. Die Dachart wird je Ortsteil geschätzt und per Pseudozufall je OSM-ID verteilt (Hohlziegel/flach: Quartiere Saraceno 75/25, Corso 60/40, übrige Altstadt 60/40, Neubaugebiete 30/70). Die Ortsteile sind grob nach OSM-Straßen abgegrenzt. Grundlage ist eine Recherche zur Bauweise in Sambuca und auf Sizilien (Hohlziegel, Neigung etwa 30–35 %, Traufe zur Straße).
- Es werden keine Geschäfte oder Betriebe angezeigt.
- Daten neu erzeugen: `python3 werkzeuge/baue_daten.py` (braucht `shapely`). Das Ergebnis ist byte-identisch reproduzierbar.

## Bekannte Mängel
1. Dachanteile und Ortsteilgrenzen sind geschätzt.
2. Wo eine OSM-Gasse über Hausumrisse läuft (z. B. Vicolo Saraceno Terzo), kommt man nur langsam durch.
3. Keine Gebäudehöhen und kein Hang. KI-Autos sind einfach, es gibt keinen Ton.
4. Auf echten Handys noch nicht getestet.

## Selbsttest
```bash
python3 -m http.server 8766 --bind 127.0.0.1 &          # im Ordner v2
(cd ../v1 && python3 -m http.server 8765 --bind 127.0.0.1 &)   # V1 zum Vergleich
cd test && npm i && npx playwright install chromium && TEST_AUSGABE=./ergebnis node selbsttest_v2.js
```
