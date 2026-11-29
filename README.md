# Sambuca Roller – Testversion 6.2

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Testversion 6.2 beginnt mit Münzensammeln und einer Geldanzeige. Es gibt noch keine Rangliste, keine Aufträge, keine Polizei und kein Server-Backend.

## Was ist neu in Testversion 6.2 (Schritt 1)
- **Münzen:** 60 Münzen liegen nur auf befahrbaren Fahrbahnen im Stadtkern (nicht auf Fußwegen, Plätzen, Dächern oder in Durchgängen). Die Lage folgt `?seed=` über einen eigenen Zufallsstrom; Parken und Verkehr bleiben unverändert. Jede Münze ist vom Start aus über das Straßennetz erreichbar. Beim Überfahren wird sie eingesammelt (1 €, kurzer synthetischer Klang) und erscheint nach 25 s wieder, nie direkt unter dem Roller.
- **Geldanzeige:** Links unter dem Tacho, im DOM als `#euro` und `#geld[data-wert]` lesbar. Sie überdeckt weder Minikarte noch Tempoanzeige.

Die Online-Adresse bleibt unverändert, solange diese Version nicht veröffentlicht ist.

## Was ist neu in Testversion 6
- **Sichtbarkeit:** Menschen sind größer gezeichnet und haben eine dunkle Kontur. Dachszenen sind etwas größer und sitzen auf einer Kontrastplatte. Die Dächer selbst sind unverändert.
- **Zoom:** Im Stand Faktor 1,55 (V5: 1,35), bei Höchsttempo 0,82 (V5: 0,66). Begründung im Ordner `test/zoom_begruendung.md`.
- **Motorengeräusch (Korrektur 6.1):** Synthetischer 50-ccm-Zweitakter aus diskreten Zündimpulsen mit Zeit-Jitter und Auspuff-Resonanzen (`js/roller_sound.js`, CVT-Drehzahlmodell, Leerlauf ca. 1.850/min). Standard ist Variante A. Variante B (kernig, für getunte Roller vorgemerkt) lässt sich mit `?ton=b` wählen. Entscheidung [T t971u, 28.11.2026 12:31]. Keine fremde Aufnahme. Quellen in `test/quellen_rollersound.md`.
- **Orte:** Zusätzlich eine neutrale Stecknadel „Polizia Municipale“ und eine zweite „Werkstatt“ (Gattungsnamen, kein Wappen, keine Firma). Die Lage folgt zwei OSM-Gebäuden.
- **Viale Antonio Gramsci:** wie der Corso dichtere Parker und mehr Verkehr (die Straße entspricht in der Lage der SP 69, der Name SP 69 steht nicht in OSM und wird nicht ins Spiel geschrieben).
- **Korridor vom Start zur Piazza Baldi Centellis:** über Via Accursio Miraglia, Strada Comunale Madrice, Piazza Duomo und Via Belvedere stehen keine Zufallsparker.
- **Laufzeit:** Kachelbudget und Pixelverhältnis sind begrenzt, damit es auf dem Gerät weniger ruckelt.
- **Korrektur 6.1 nach Selbsttest 13:49:** Dächer sind überall undurchdringlich (auch neben Durchgängen; Kollision folgt dem gezeichneten Umriss und der ganzen Rollerlänge). An Personen, Parkern und in Ecken bleibt der Roller nicht mehr kleben. Personen stehen nur noch in geschlossenen Reihen dicht an glatten Hauswänden oder frei auf Plätzen, nie im Parkstreifen (derzeit 7 statt 20). Parker lassen über ihre ganze Länge mindestens 3,0 m Restbreite.
- **Testparameter (lokal):** `?pos=x,y[,kurs]` setzt den Roller auf Weltmeter, `?pos=lat,lon[,kurs]` auf WGS84 (Kurs in Grad, 0 = Osten, 90 = Süden). Mit `?pos` oder `?fps=1` steht unten rechts eine kleine Positionsanzeige (x, y, lat, lon, Kurs). Weitere Messschalter: `?seed=N`, `?verkehr=0`, `?parker=0`, `?ohne=veg,pers,szen`, `?rand=k`, `?ton=b`.

Die Online-Adresse bleibt unverändert, solange diese Version nicht veröffentlicht ist.

---

# Sambuca Roller – Testversion 5

Ein kleines Browserspiel: Mit einem Roller von oben durch das echte Straßennetz von **Sambuca di Sicilia** fahren. Testversion 5 war eine reine Fahr-Testversion ohne Aufgaben, ohne Punkte, ohne Konto und ohne Server-Backend.

Online spielen: https://thorstenscherff-lab.github.io/sambuca-roller/

## Was ist neu in Testversion 5
- **Spielfeld = Stadtkern:** Gefahren wird nur noch im Ortskern. Die Grenze ist aus den OSM-Gebäuden abgeleitet: alle Gebäude um 30 m erweitert und vereinigt, die größte Fläche genommen, dann um 18 m verkleinert, Löcher gefüllt und auf 4 m vereinfacht. Dazu kommt ein 25-m-Streifen um die Startstraße. Das ergibt etwa 0,66 km². Außerhalb ist das Bild abgedunkelt, und eine gestrichelte Linie zeigt den Rand. Der Rand wirkt wie eine Wand.
- **Parkende Autos:** Vor Bars, Cafés, Restaurants und Geschäften (nur die Lage aus OSM, keine Namen und keine Schilder) steht je ein festes Auto. Dazu kommen bei jedem Neustart zufällig verteilte Autos. Auf dem Corso Umberto I steht etwa eines je 25 m, sonst eines je 140 m.
- **Gassen können zugeparkt sein (Pacman-Prinzip):** In engen Gassen (frei höchstens 3,9 m) steht zufällig ein Auto in der Mitte, und der Roller kommt nicht vorbei. Dann muss man außen herum fahren. Bei jeder Verteilung prüft das Spiel, dass der Start und alle Ziele erreichbar bleiben: die Werkstatt, die Bars und Geschäfte sowie die Plätze.
- **Maßstab:** Ein Auto ist 3,9 × 1,7 m groß (Kleinwagen), der Roller etwa 2,1 × 0,9 m. Der Roller ist damit kleiner gezeichnet als in Testversion 4 (dort 4,2 m). Ein heller Ring markiert ihn. Der Kollisionsradius bleibt 0,6 m.
- **Verkehr:** Generische Autos und Roller fahren auf dem OSM-Straßennetz, aber nur auf breiten Straßen und nicht in Gassen. Sie halten an für den Spieler, das Vorderfahrzeug und parkende Autos. In Sackgassen und am Spielfeldrand wenden sie. Ein Zusammenstoß wirkt wie eine Wand, ohne Schaden. Mit `?verkehr=0` lässt sich der Verkehr abschalten.
- **Corso Umberto I:** Er ist jetzt eine dunkle Asphaltstraße mit Gehwegkante, einspurig und ohne Mittellinie. Die Breite stammt aus den bisherigen OSM-Daten. Laut OSM ist er keine Einbahnstraße. Begegnen sich zwei Fahrzeuge, fahren beide langsam rechts heran. Wird es zu eng, wartet eines.
- **Menschen vor Bars:** Vor Bars, Cafés und Restaurants stehen 2–4 generische Figuren, statisch.
- **Dachszenen:** Auf grauen Flachdächern gibt es 8 Szenen, je 4 Mal: Sonnenliege, Grill, Party, Wäscheleine, Tauben, Nonna, Tomaten und Kräuter, Wassertank mit Katze. Sie sind statisch und mit festem Seed verteilt.
- **Grün statt „Wüste“:** Auf Freiflächen wachsen Wiese, Büsche, Oliven, Pinien, Feigen und Zitrus. Sie sind generiert, mit festem Seed. Die 87 Einzelbäume aus OSM (natural=tree) stehen an ihrer echten Lage. Außerhalb des Spielfelds sind Weinreben und Olivenhaine angedeutet, ebenfalls generiert. Es wurden keine Luftbilder verwendet.
- **Zoom:** Im Stand ist das Bild näher (Faktor 1,35), bei Höchsttempo weiter weg (Faktor 0,66). Dazwischen geht es weich über. Testversion 4 hatte 1,0 und 0,70.
- Neustart mit ↺ oder R verteilt die Zufallsautos neu. `?seed=N` macht eine Verteilung wiederholbar.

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
Entweder `index.html` im Browser öffnen (das läuft ohne Server) oder `python3 -m http.server 8769` starten und dann http://127.0.0.1:8769/ öffnen.

## Daten und Lizenz
- Kartendaten: **© OpenStreetMap-Mitwirkende**, **ODbL 1.0** (https://www.openstreetmap.org/copyright), Abruf vom 27.10.2026. Der Hinweis steht im Spiel dauerhaft am unteren Rand. `daten/sambuca.js` und `werkzeuge/osm_auszug_2026-10-27.json` sind aus OSM abgeleitete Datenbanken unter ODbL 1.0.
- Die Grafik ist vollständig mit eigenem Code gezeichnet. Es werden keine Luftbilder, Fotos oder fremden Grafiken verwendet.
- Dächer: OSM enthält keine Dachdaten. Die Hausparzellen sind eine Stilisierung innerhalb der OSM-Umrisse und keine echten Grundstücksgrenzen. Die Hausbreite ist 4,5–8,5 m, im Neubaugebiet 5,5–9,5 m, tiefe Blöcke sind zusätzlich in Reihen von 7–11 m geteilt. Dachart, Form, Höhe und Farbton jeder Parzelle sind geschätzt und werden per Pseudozufall je OSM-ID verteilt. Die Anteile Ziegel/flach sind: Quartiere Saraceno 75/25, Corso 60/40, übrige Altstadt 60/40, Neubaugebiete 30/70. Unter den Ziegeldächern sind 10–12 % Terrakotta, im Neubaugebiet 50 %. Die Zeichenweise folgt dem Design v4.5. Ab Testversion 4 sind die Ziegel einzeln gezeichnet und haben Tonfarben. Diese Stilisierung ist eine Schätzung und nicht aus Luftbildern abgeleitet. Flachdächer sind grau.
- Es werden keine Geschäfte mit Namen, Schriftzug oder Logo angezeigt. Die einzige Ausnahme in der Funktion ist eine Roller-Werkstatt als neutrale Stecknadel „Werkstatt“. Ihre Lage stammt aus der bestätigten Ortsliste (eine von zwei genannten Werkstätten), der Betriebsname steht nicht im Spiel. Polizeistation und zweite Werkstatt fehlen, weil es keine belegte Lage gibt.
- Der Ton wird im Browser synthetisiert. Es gibt keine Tondateien und keine fremden Aufnahmen.
- Daten neu erzeugen: `python3 werkzeuge/baue_daten.py` (braucht `shapely`). Das Ergebnis ist byte-identisch reproduzierbar.
- V5-Zusatzdaten: `python3 werkzeuge/baue_v5.py` erzeugt `daten/sambuca_v5.js` aus `daten/sambuca.js` und `werkzeuge/osm_ergaenzung_2026-11-28.json`. Diese Datei ist ein OSM-API-Abruf vom 28.11.2026 und enthält nur Lage und Gattung von Bars, Cafés, Restaurants und Geschäften sowie natural=tree. Das Ergebnis ist byte-identisch reproduzierbar. Ein Belegbild des Spielfelds erzeugt `python3 werkzeuge/bild_spielfeld_v5.py bild.png`.

## Bekannte Mängel
1. Die Parzellen, die Dachanteile und die Ortsteilgrenzen sind geschätzt. Welches Haus welches Dach hat, stimmt nicht mit der Wirklichkeit überein.
2. Wo eine OSM-Gasse über Hausumrisse läuft (z. B. Vicolo Saraceno Terzo), kommt man nur langsam durch.
3. Es gibt keine Gebäudehöhen und keinen Hang. Die KI-Autos sind einfach und haben keinen eigenen Ton.
4. Auf echten Handys ist das Spiel noch nicht getestet.
5. Im Test sinkt die Bildrate bei 57 km/h kurz auf 45 Bilder/s, im Schnitt liegt sie bei 56,7 (Testversion 3 bei 49 km/h: Minimum 49, Schnitt 58,6). Der Grund ist vermutlich, dass bei höherem Tempo mehr neue Kacheln gezeichnet werden müssen und die Ziegelkacheln aufwendiger sind (Schätzung).
6. Polizeistation und zweite Werkstatt fehlen, weil ihre Lage nicht eindeutig belegt ist.
7. Die SP 69 gibt es in den OSM-Daten nicht. Deshalb ist nur der Corso Umberto I belebt (mehr Parker und Verkehr).
8. Das Spielfeld, die Dichten, die Fahrzeugzahl und die Vegetation sind geschätzt [A]. Die Vegetation ist generiert, nur die 87 OSM-Bäume stehen an echter Lage.
9. Der Verkehr ist einfach gehalten. Er fährt den Straßengraph ab, ohne Blinker und ohne Vorfahrtsregeln.

## Selbsttest
```bash
python3 -m http.server 8769 --bind 127.0.0.1 &                    # im Ordner der Testversion 5
(cd ../v4 && python3 -m http.server 8768 --bind 127.0.0.1 &)        # Testversion 4 zum Vergleich
cd test && npm i && npx playwright install chromium
TEST_AUSGABE=./ergebnis node selbsttest_v5.js                        # Fahren, Wenden, Tempo, fps, Knopf/Ton – Vergleich V4
TEST_AUSGABE=./ergebnis node verkehr_v5.js                           # Verkehr: fps mit/ohne, Dauerlauf 5 Seeds, Durchfahrbarkeit
TEST_AUSGABE=./ergebnis node szenen_v5.js                            # Dachszenen, Menschen, Parker (Bilder)
TEST_AUSGABE=./ergebnis node erreichbarkeit_sammeln_v5.js && python3 erreichbarkeit_v5.py ./ergebnis   # 200 Seeds, Rasterflutung
```
