# Sambuca Roller – Testversion 4

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Testversion 4 ist weiterhin eine reine Fahr-Testversion ohne Aufgaben, ohne Punkte, ohne Konto und ohne Server-Backend.

Online spielen: https://thorstenscherff-lab.github.io/sambuca-roller/

## Was ist neu in Testversion 4
- **Tonziegel statt „Wellblech“:** Die Schrägdächer sind jetzt Stück für Stück mit Hohlziegeln (Coppi) gedeckt. Rinnen- und Deckziegel wechseln sich ab. Jeder Ziegel ist etwa 0,5 m lang, leicht konisch und hat einen eigenen Tonton. Die Wölbung hat eine Licht- und eine Schattenseite, und einzelne Ziegel sind verwittert. Die Farben sind die von gebranntem Ton (rotbraun bis ocker), Terrakotta ist kräftiger. Flachdächer bleiben grau.
- **Schneller fahren:** Auf Straßen sind jetzt bis zu 16,5 m/s möglich, also etwa 59 km/h (Testversion 3: 13,5 m/s, etwa 49 km/h). Bis 49 km/h beschleunigt der Roller wie bisher, darüber etwas sanfter. Abseits der Straßen bleibt es bei etwa 25 km/h. Lenkung und Wenden sind unverändert.
- **Rollergeräusch:** Das Geräusch wird im Browser selbst erzeugt (WebAudio, keine Tondatei). Es gibt einen Leerlauf, und die Drehzahl steigt mit Tempo und Gas. Der Ton startet erst nach der ersten Berührung oder dem ersten Tastendruck. Mit T schaltet man den Ton am PC aus und wieder an.
- **Knopf „Motor aufheulen“:** Der Knopf sitzt unten links, im Hoch- und im Querformat, getrennt vom Stick rechts und von der Minikarte. Halten lässt den Motor im Stand hochdrehen, dabei zittert der Roller und qualmt. Am PC macht das die Taste H (halten).
- **Start auf der Strada Comunale Delfino** (OSM-Weg 1077949473, Mitte der Straße, Blick zum Westende). ↺ bzw. R führt dorthin zurück.
- **Werkstatt auf der Karte:** An der bestätigten Lage steht eine Roller-Werkstatt als orangefarbene Stecknadel mit Schraubenschlüssel und dem Schild „Werkstatt“. Sie ist auch als Punkt auf der Minikarte. Sie ist fiktiv dargestellt, ohne Firmennamen, Schriftzug oder Logo.
- **Noch nicht eingebaut, weil die Lage nicht belegt ist:** die Polizeistation und die zweite Werkstatt. Für beide gibt es keine bestätigte Koordinate, und es wurde nichts geraten.

## Steuerung
| | PC (Tastatur) | Handy (Touch) |
|---|---|---|
| Fahren | ↑/W Gas, ←/→ bzw. A/D lenken (Vorderrad) | Stick (rechts) in Fahrtrichtung ziehen, Ausschlag = Tempo |
| Bremse / rückwärts | ↓, S oder Leertaste | Stick loslassen (rollt aus) |
| Wenden | Lenken bei wenig Tempo | Stick in die Gegenrichtung ziehen |
| Zurück zum Start (Strada Comunale Delfino) | R | Knopf ↺ oben links |
| Motor aufheulen | H halten | Knopf unten links halten |
| Ton aus/an | T | – |
| Minikarte an/aus | M | – |

## Lokal starten
Entweder `index.html` im Browser öffnen (das läuft ohne Server) oder `python3 -m http.server 8768` starten und dann http://127.0.0.1:8768/ öffnen.

## Daten und Lizenz
- Kartendaten: **© OpenStreetMap-Mitwirkende**, **ODbL 1.0** (https://www.openstreetmap.org/copyright), Abruf vom 27.10.2026. Der Hinweis steht im Spiel dauerhaft am unteren Rand. `daten/sambuca.js` und `werkzeuge/osm_auszug_2026-10-27.json` sind aus OSM abgeleitete Datenbanken unter ODbL 1.0.
- Die Grafik ist vollständig mit eigenem Code gezeichnet. Es werden keine Luftbilder, Fotos oder fremden Grafiken verwendet.
- Dächer: OSM enthält keine Dachdaten. Die Hausparzellen sind eine Stilisierung innerhalb der OSM-Umrisse und keine echten Grundstücksgrenzen. Die Hausbreite ist 4,5–8,5 m, im Neubaugebiet 5,5–9,5 m, tiefe Blöcke sind zusätzlich in Reihen von 7–11 m geteilt. Dachart, Form, Höhe und Farbton jeder Parzelle sind geschätzt und werden per Pseudozufall je OSM-ID verteilt. Die Anteile Ziegel/flach sind: Quartiere Saraceno 75/25, Corso 60/40, übrige Altstadt 60/40, Neubaugebiete 30/70. Unter den Ziegeldächern sind 10–12 % Terrakotta, im Neubaugebiet 50 %. Die Zeichenweise folgt dem Design v4.5. Ab Testversion 4 sind die Ziegel einzeln gezeichnet und haben Tonfarben. Diese Stilisierung ist eine Schätzung und nicht aus Luftbildern abgeleitet. Flachdächer sind grau.
- Es werden keine Geschäfte mit Namen, Schriftzug oder Logo angezeigt. Die einzige Ausnahme in der Funktion ist eine Roller-Werkstatt als neutrale Stecknadel „Werkstatt“. Ihre Lage stammt aus der bestätigten Ortsliste (eine von zwei genannten Werkstätten), der Betriebsname steht nicht im Spiel. Polizeistation und zweite Werkstatt fehlen, weil es keine belegte Lage gibt.
- Der Ton wird im Browser synthetisiert. Es gibt keine Tondateien und keine fremden Aufnahmen.
- Daten neu erzeugen: `python3 werkzeuge/baue_daten.py` (braucht `shapely`). Das Ergebnis ist byte-identisch reproduzierbar.

## Bekannte Mängel
1. Die Parzellen, die Dachanteile und die Ortsteilgrenzen sind geschätzt. Welches Haus welches Dach hat, stimmt nicht mit der Wirklichkeit überein.
2. Wo eine OSM-Gasse über Hausumrisse läuft (z. B. Vicolo Saraceno Terzo), kommt man nur langsam durch.
3. Es gibt keine Gebäudehöhen und keinen Hang. Die KI-Autos sind einfach und haben keinen eigenen Ton.
4. Auf echten Handys ist das Spiel noch nicht getestet.
5. Im Test sinkt die Bildrate bei 57 km/h kurz auf 45 Bilder/s, im Schnitt liegt sie bei 56,7 (Testversion 3 bei 49 km/h: Minimum 49, Schnitt 58,6). Der Grund ist vermutlich, dass bei höherem Tempo mehr neue Kacheln gezeichnet werden müssen und die Ziegelkacheln aufwendiger sind (Schätzung).
6. Polizeistation und zweite Werkstatt fehlen, weil ihre Lage nicht belegt ist.

## Selbsttest
```bash
python3 -m http.server 8768 --bind 127.0.0.1 &                    # im Ordner der Testversion 4
(cd ../v3 && python3 -m http.server 8767 --bind 127.0.0.1 &)        # Testversion 3 zum Vergleich
cd test && npm i && npx playwright install chromium && TEST_AUSGABE=./ergebnis node selbsttest_v4.js
python3 auswertung_bilder_v4.py ./ergebnis <Ordner Design v4.5>      # Dachvergleich, Kontaktbogen
node hoerprobe.js hoerprobe.wav                                      # Hörprobe (9 s) mit derselben Synthese
```
