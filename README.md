# Sambuca Roller – Testversion 3

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Testversion 3 ist weiterhin eine reine Fahr-Testversion ohne Aufgaben, ohne Punkte, ohne Konto und ohne Server-Backend.

Online spielen: https://thorstenscherff-lab.github.io/sambuca-roller/

## Was ist neu in Testversion 3
- **Lenkung wie bei einem echten Roller:** Der Roller lenkt jetzt mit dem Vorderrad (Einspurmodell mit 1,3 m Radstand). Vorderrad und Lenker schlagen sichtbar ein. Bei wenig Tempo ist der Einschlag groß (bis 46°, im Schritttempo bis 60°, wie beim Wenden mit den Füßen), bei hohem Tempo wird er begrenzt. Zieht man den Stick in die Gegenrichtung, bremst der Roller ab und wendet eng. Das klappt auch in 3–4 m breiten Gassen. Während einer gewollten Wende richtet die Hauswand den Roller nicht mehr zurück.
- **Dächer im Stil des Designs v4.5:** Jeder OSM-Gebäudeblock wird in schmale Hausparzellen geteilt. Jede Parzelle hat ein eigenes Dach: graubraune Hohlziegel, verblasste Terrakotta oder ein graues Flachdach. Die Dächer haben dunkle Konturen, zwei Dachhälften in Hell und Dunkel, helle Firstlinien, Ziegelreihen und kurze Schatten der höheren Nachbarhäuser. Auf Flachdächern stehen Wassertanks und Antennen.
- **Steuerung rechts:** Der Stick liegt im Hoch- und im Querformat unten rechts. Das Touchfeld ist die rechte Bildschirmseite (hochkant 60 %, quer die Hälfte). Es hält Abstand zum Rand und zum Home-Indikator (Safe Area).
- Die Stick-Steuerung funktioniert sonst wie in Testversion 2. Die Stickrichtung ist die Fahrtrichtung auf der Karte, der Ausschlag bestimmt das Tempo, und beim Loslassen rollt der Roller aus. Gleiten an Wänden, Kamera und Gassen sind ebenfalls unverändert.

## Steuerung
| | PC (Tastatur) | Handy (Touch) |
|---|---|---|
| Fahren | ↑/W Gas, ←/→ bzw. A/D lenken (Vorderrad) | Stick (rechts) in Fahrtrichtung ziehen, Ausschlag = Tempo |
| Bremse / rückwärts | ↓, S oder Leertaste | Stick loslassen (rollt aus) |
| Wenden | Lenken bei wenig Tempo | Stick in die Gegenrichtung ziehen |
| Zurück zum Start | R | Knopf ↺ oben links |
| Minikarte an/aus | M | – |

## Lokal starten
Entweder `index.html` im Browser öffnen (das läuft ohne Server) oder `python3 -m http.server 8767` starten und dann http://127.0.0.1:8767/ öffnen.

## Daten und Lizenz
- Kartendaten: **© OpenStreetMap-Mitwirkende**, **ODbL 1.0** (https://www.openstreetmap.org/copyright), Abruf vom 27.10.2026. Der Hinweis steht im Spiel dauerhaft am unteren Rand. `daten/sambuca.js` und `werkzeuge/osm_auszug_2026-10-27.json` sind aus OSM abgeleitete Datenbanken unter ODbL 1.0.
- Die Grafik ist vollständig mit eigenem Code gezeichnet. Es werden keine Luftbilder, Fotos oder fremden Grafiken verwendet.
- Dächer: OSM enthält keine Dachdaten. Die Hausparzellen sind eine Stilisierung innerhalb der OSM-Umrisse und keine echten Grundstücksgrenzen. Die Hausbreite ist 4,5–8,5 m, im Neubaugebiet 5,5–9,5 m, tiefe Blöcke sind zusätzlich in Reihen von 7–11 m geteilt. Dachart, Form, Höhe und Farbton jeder Parzelle sind geschätzt und werden per Pseudozufall je OSM-ID verteilt. Die Anteile Ziegel/flach sind: Quartiere Saraceno 75/25, Corso 60/40, übrige Altstadt 60/40, Neubaugebiete 30/70. Unter den Ziegeldächern sind 10–12 % Terrakotta, im Neubaugebiet 50 %. Farben und Zeichenweise folgen dem Design v4.5; Flachdächer sind grau.
- Es werden keine Geschäfte oder Betriebe angezeigt.
- Daten neu erzeugen: `python3 werkzeuge/baue_daten.py` (braucht `shapely`). Das Ergebnis ist byte-identisch reproduzierbar.

## Bekannte Mängel
1. Die Parzellen, die Dachanteile und die Ortsteilgrenzen sind geschätzt. Welches Haus welches Dach hat, stimmt nicht mit der Wirklichkeit überein.
2. Wo eine OSM-Gasse über Hausumrisse läuft (z. B. Vicolo Saraceno Terzo), kommt man nur langsam durch.
3. Es gibt keine Gebäudehöhen und keinen Hang. Die KI-Autos sind einfach, und es gibt keinen Ton.
4. Auf echten Handys ist das Spiel noch nicht getestet.

## Selbsttest
```bash
python3 -m http.server 8767 --bind 127.0.0.1 &                    # im Ordner der Testversion 3
(cd ../v2 && python3 -m http.server 8766 --bind 127.0.0.1 &)        # Testversion 2 zum Vergleich
cd test && npm i && npx playwright install chromium && TEST_AUSGABE=./ergebnis node selbsttest_v3.js
```
