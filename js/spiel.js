/* Sambuca Roller, Testversion 6.2. Eigener Code, keine Fremdbibliothek.
   Karte: © OpenStreetMap-Mitwirkende, ODbL (daten/sambuca.js, erzeugt mit werkzeuge/baue_daten.py). */
'use strict';
(function () {
const T0 = performance.now();
const VERSION = 'v6.2-test';
const FARBE = {
  feld: '#a7a466', feldDunkel: '#8f9152', baum: '#4f5a2b', baumHell: '#66733a', // V5 (t943u): Wiese statt „Wüste“ [A]
  ortsgrund: '#a99a7e', ortsgrundFuge: '#9a8b70', pflaster: '#b3a486', park: '#6f7b3d', platz: '#d8c8a0', platzFuge: '#c2b08a',
  parkplatz: '#6b6966', friedhof: '#7b8056',
  rand: '#1f1c1e', asphalt: '#5d5a55', asphaltHell: '#67645e', mittellinie: '#d8d0b4',
  fussweg: '#bfae8a', treppe: '#a8987a', feldweg: '#9b8458',
  schatten: 'rgba(24,18,16,0.55)', kante: '#2a2420',
  // Dächer nach Fachprüfung 27.11.2026 [A]: alte Hohlziegel verwittert (4 Töne je Haus), Neubau-Ziegel rot, Flachdach grau (Bauvorgabe 26.11.)
  ziegelAlt: ['#9a6a50', '#a8785a', '#8a6b55', '#968677', '#a36e52'],
  ziegelNeu: ['#c0553a', '#b84f36', '#c96245'],
  moertel: '#d9cbb0', flechte: 'rgba(120,118,108,.55)',
  dach: [ ['#a65f3f', '#7a4630', '#c48a64'],
          ['#c0553a', '#8f3e2a', '#d97a5c'],
          ['#99978f', '#7f7d76', '#b3b1a9'],   // Flachdach grau
          ['#c8865a', '#a86a44', '#dc9a6c'] ], // Wahrzeichen
  wzKante: '#f4e3b2'
};
const KAMERA_SICHT_M = 48;       // V2 (R2/R3): kürzere Bildschirmseite zeigt ~48 m (V1: 160 m) [A]
const ROLLER_R = 0.6;            // Kollisionsradius m (V1: 0,9) [A]
const ROLLER_KREISE = [[0, ROLLER_R], [.75, .5], [1.05, .2], [-.55, .5]]; // V6.1 Korr. 13:49: Hauskollision entlang der Grafik [A] (Abstand vom Mittelpunkt, Radius)
const ROLLER_GRAFIK = 1.0;       // V5 (t946u): maßstäblich zum Auto, Grafik ca. 2,1 m lang, 0,9 m breit (V4: 2,0 = 4,2 m) [A]; Kollisionsradius unverändert
const $ = (id) => document.getElementById(id);
const cv = $('welt'), ctx = cv.getContext('2d', { alpha: false });
let D, W, H, dpr = 1, vw = 0, vh = 0;
let geb = [], str = [], fl = [], wz = [], passagen = [];
let V5 = null, kern = [], kernBB = [0, 0, 0, 0];  // V5: Spielfeld = Stadtkern [A]
let gitterGeb, gitterStr, ZELLE = 32;
const spiel = window.__spiel = { version: VERSION, bereit: false, fps: 0, frames: 0, kollisionen: 0, ladeMs: 0, fehler: [] };

// ---------- Hilfen ----------
function hash(i) { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967295; }
function bboxVon(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
function neuesGitter() { return { z: new Map() }; }
function insGitter(g, bb, idx, rand = 0) {
  const x0 = Math.floor((bb[0] - rand) / ZELLE), y0 = Math.floor((bb[1] - rand) / ZELLE), x1 = Math.floor((bb[2] + rand) / ZELLE), y1 = Math.floor((bb[3] + rand) / ZELLE);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x * 100000 + y; let a = g.z.get(k); if (!a) g.z.set(k, a = []); a.push(idx); }
}
function ausGitter(g, x0, y0, x1, y1) {
  const s = new Set(); const a0 = Math.floor(x0 / ZELLE), b0 = Math.floor(y0 / ZELLE), a1 = Math.floor(x1 / ZELLE), b1 = Math.floor(y1 / ZELLE);
  for (let x = a0; x <= a1; x++) for (let y = b0; y <= b1; y++) { const a = g.z.get(x * 100000 + y); if (a) for (const i of a) s.add(i); }
  return s;
}
function punktInPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function abstandSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const qx = ax + t * dx, qy = ay + t * dy; return [Math.hypot(px - qx, py - qy), qx, qy]; }
function ll2w(lat, lon) { const m = D.meta; return [(lon - m.lon0) * m.mlon - m.x0, -(lat - m.lat0) * m.mlat - m.y0]; }
function w2ll(x, y) { const m = D.meta; return [m.lat0 - (y + m.y0) / m.mlat, m.lon0 + (x + m.x0) / m.mlon]; }
spiel.ll2w = (a, b) => ll2w(a, b); spiel.w2ll = (a, b) => w2ll(a, b);

// ---------- Daten vorbereiten ----------
function vorbereiten() {
  W = D.meta.breite; H = D.meta.hoehe;
  corsoN = D.namen.indexOf('Corso Umberto I'); BELEBT_N = new Set([corsoN, D.namen.indexOf('Viale Antonio Gramsci')].filter((n) => n >= 0));
  gitterGeb = neuesGitter(); gitterStr = neuesGitter();
  geb = D.gebaeude.map((b, i) => { const bb = bboxVon(b.p); insGitter(gitterGeb, bb, i, 4);
    const d = (b.d || []).map((q, j) => { const qb = bboxVon(q.p); return { ...q, j, bb: qb, rahmen: dachRahmen({ p: q.p, a: q.r }, qb) }; }).sort((u, v) => u.h - v.h);
    return { ...b, bb, k: b.p, rahmen: dachRahmen(b, bb), d }; }); // V6.1 Korr. 13:49: Kollision = gezeichneter OSM-Umriss p (vorher vereinfachtes k bei 281 Häusern: 402,8 m² Dach lagen außerhalb der Kollision)
  str = D.strassen.map((s, i) => { const bb = bboxVon(s.p); insGitter(gitterStr, bb, i, s.b); return { ...s, bb, name: s.n >= 0 ? D.namen[s.n] : '' }; });
  fl = D.flaechen.map((f) => ({ ...f, bb: bboxVon(f.p), name: f.n >= 0 ? D.namen[f.n] : '' }));
  wz = D.wahrzeichen;
  passagen = str.filter((s) => s.d);
  // Straßen im Ort: Mittelpunkt eines Abschnitts < 12 m von einem Gebäude -> Gassenboden bis zu den Fassaden (V2, R3)
  // V6.1: Ortsgrund (heller Pflasterboden) nur dort, wo die Straße wirklich im Ort liegt (Stücke à ≤4 m, Mitte < 12 m von einem Gebäude);
  // vorher zog sich der 18-m-Streifen über die ganze Straße bis ins Umland (Madrice) und wirkte wie eine riesige Fahrbahn.
  for (const s of str) { s.ogP = []; let cur = null;
    for (let k = 0; k < s.p.length - 2; k += 2) { const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 4));
      for (let j = 0; j < n; j++) { const x0 = ax + (bx - ax) * j / n, y0 = ay + (by - ay) * j / n, x1 = ax + (bx - ax) * (j + 1) / n, y1 = ay + (by - ay) * (j + 1) / n, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let nah = false;
        for (const i of ausGitter(gitterGeb, mx - 12, my - 12, mx + 12, my + 12)) { const b = geb[i].bb; if (mx > b[0] - 12 && mx < b[2] + 12 && my > b[1] - 12 && my < b[3] + 12) { nah = true; break; } }
        if (nah) { if (!cur) { cur = [x0, y0]; s.ogP.push(cur); } cur.push(x1, y1); } else cur = null; } } }
  for (const s of str) { s.imOrt = false; for (let k = 0; k < s.p.length - 2 && !s.imOrt; k += 2) { const mx = (s.p[k] + s.p[k + 2]) / 2, my = (s.p[k + 1] + s.p[k + 3]) / 2; for (const i of ausGitter(gitterGeb, mx - 12, my - 12, mx + 12, my + 12)) { const b = geb[i].bb; if (mx > b[0] - 12 && mx < b[2] + 12 && my > b[1] - 12 && my < b[3] + 12) { s.imOrt = true; break; } } } }
  V5 = window.SAMBUCA_V61 || window.SAMBUCA_V6 || window.SAMBUCA_V5 || { kern: [], slots: [], poi_autos: [], menschen: [], verkehr: [], baeume_osm: [], baeume_gen: [], dachszenen: [], orte: [] };
  // Nur für die Kostenmessung: ?ohne=veg,pers,szen schaltet Vegetation, Personen bzw. Dachszenen ab (Standard: alles an)
  { const o = new Set(((location.search.match(/[?&]ohne=([^&]*)/) || [])[1] || '').split(',')); if (o.has('veg')) V5 = { ...V5, baeume_gen: [], baeume_osm: [] }; if (o.has('szen')) V5 = { ...V5, dachszenen: [] }; if (o.has('pers')) V5 = { ...V5, menschen: [] }; }
  kern = V5.kern; kernBB = bboxVon(kern);
  // V6.1 Korr. 13:49: Kollisionsumrisse je Haus (kr). An echten Durchgängen: Haus minus Röhre der gezeichneten Bogenbreite (baue_v61.py, kgeb)
  for (const b of geb) b.kr = [b.k]; for (const [gi, teile] of (V5.kgeb || [])) if (geb[gi]) geb[gi].kr = teile;
  SZENEN_DACH = new Set((V5.dachszenen || []).filter((d) => d.j !== undefined).map((d) => d.geb * 100 + d.j));
  // V6-Orte (Polizia, Werkstatt Via Catena) an die bestehende Ortsliste hängen; Schild ist Gattungsname [T] t950u/t951u
  if (V5.orte && V5.orte.length) {
    const alt = D.orte || [];
    D.orte = alt.concat(V5.orte.filter((o) => !alt.some((a) => Math.hypot(a.c[0] - o.c[0], a.c[1] - o.c[1]) < 4)));
  }
  baeumeSaeen();
  muenzenKandBauen();
}
// Dachrahmen: Umriss gedreht auf die Traufrichtung a (x entlang First, y quer), Bereich in Metern
function dachRahmen(b, bb) {
  const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, c = Math.cos(b.a), s = Math.sin(b.a);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < b.p.length; i += 2) { const dx = b.p[i] - cx, dy = b.p[i + 1] - cy; const u = dx * c + dy * s, v = -dx * s + dy * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  return { cx, cy, x0, x1, y0, y1 };
}
// Bäume nur außerhalb des Ortes, eigene Grafik, Lage zufällig [A]
let baeume = [], gitterBaum;
function baeumeSaeen() {
  // V5 (t943u/t944u/t945u): Bäume im Kern aus OSM (natural=tree, echte Lage) und generiert (Seed fest, werkzeuge/baue_v5.py) [A].
  // Außerhalb des Kerns zeichnet zeichneUmland() Weinreben und Olivenhaine (generiert nach [T] t944u). Kein Luftbild.
  gitterBaum = neuesGitter(); baeume = [];
  for (const b of V5.baeume_osm) baeume.push([b.c[0], b.c[1], Math.min(3.0 + hash(b.id % 100000) * 1.4, b.rm ?? 99), 'osm']); // V6.1: Krone endet 0,6 m vor der Straßenfläche (rm aus baue_v61.py)
  for (const b of V5.baeume_gen) baeume.push([b.c[0], b.c[1], b.r, b.t]);
  baeume.forEach((b, i) => insGitter(gitterBaum, [b[0], b[1], b[0], b[1]], i, b[2] + 2));
}
function frei(x, y, abG, abS) {
  for (const i of ausGitter(gitterGeb, x - abG, y - abG, x + abG, y + abG)) { const b = geb[i].bb; if (x > b[0] - abG && x < b[2] + abG && y > b[1] - abG && y < b[3] + abG) return false; }
  for (const i of ausGitter(gitterStr, x - abS, y - abS, x + abS, y + abS)) { const s = str[i]; for (let k = 0; k < s.p.length - 2; k += 2) if (abstandSeg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3])[0] < abS + s.b / 2) return false; }
  for (const f of fl) if (x > f.bb[0] && x < f.bb[2] && y > f.bb[1] && y < f.bb[3] && punktInPoly(x, y, f.p)) return false;
  return true;
}

// ---------- Kachel-Renderer (Karte wird einmal je Kachel gezeichnet) ----------
const KACHEL_PX = 512; let kachelSkala = 5; const kacheln = new Map(); let kachelWarteschlange = [];
const OPT = !/[?&]opt=0(?:&|$)/.test(location.search); // V6: Leistungsoptionen, abschaltbar für Vorher-Messung
const KACHEL_MAX = OPT ? 72 : 40;
function kachelM() { return KACHEL_PX / kachelSkala; }
function pfad(c, p, s, ox, oy) { c.moveTo((p[0] - ox) * s, (p[1] - oy) * s); for (let i = 2; i < p.length; i += 2) c.lineTo((p[i] - ox) * s, (p[i + 1] - oy) * s); }
let SZENEN_DACH = new Set();
let corsoN = -1, BELEBT_N = new Set();
function zeichneKachel(tx, ty) {
  const s = kachelSkala, km = kachelM(), ox = tx * km, oy = ty * km;
  const c = document.createElement('canvas'); c.width = c.height = KACHEL_PX; const g = c.getContext('2d');
  const q = (rand) => [ox - rand, oy - rand, ox + km + rand, oy + km + rand];
  const im = (bb, r) => { const a = q(r); return bb[2] >= a[0] && bb[0] <= a[2] && bb[3] >= a[1] && bb[1] <= a[3]; };
  // 1 Grund (Feld) mit leichter Struktur
  g.fillStyle = FARBE.feld; g.fillRect(0, 0, KACHEL_PX, KACHEL_PX);
  g.fillStyle = FARBE.feldDunkel; for (let i = 0; i < 60; i++) { const h1 = hash(tx * 7919 + ty * 104729 + i * 31); const h2 = hash(h1 * 1e9 + 3); g.globalAlpha = .25; g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, 3 + hash(i + h1 * 1e6) * 14 * s / 5, 2 * s / 5 + 1); } g.globalAlpha = 1;
  zeichneUmland(g, tx, ty, s, ox, oy, km);
  const bs = [...ausGitter(gitterGeb, ...q(10))].sort((a, b) => a - b).map((i) => geb[i]).filter((b) => im(b.bb, 10));
  const ss = [...ausGitter(gitterStr, ...q(12))].sort((a, b) => a - b).map((i) => str[i]).filter((t) => im(t.bb, 12));
  // 2 Ortsgrund: heller Pflasterboden um die Häuser (Gassen und Höfe von Fassade zu Fassade, wie im Ort) [A]
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = FARBE.ortsgrund; g.lineWidth = 12 * s;
  g.beginPath(); for (const b of bs) { pfad(g, b.p, s, ox, oy); g.closePath(); } g.fill(); g.stroke();
  g.strokeStyle = FARBE.ortsgrund; g.beginPath(); for (const t of ss) { if (!t.imOrt || t.c === 'footway' || t.c === 'path' || t.c === 'steps' || t.c === 'track') continue; for (const q of t.ogP) pfad(g, q, s, ox, oy); } g.lineWidth = 18 * s; g.stroke();
  g.fillStyle = FARBE.ortsgrundFuge; g.globalAlpha = .35; for (let i = 0; i < 260; i++) { const h1 = hash(tx * 3571 + ty * 6007 + i * 17), h2 = hash(h1 * 1e9 + 7); g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, .5 * s, .35 * s); } g.globalAlpha = 1;
  // 3 Flächen
  for (const f of fl) { if (!im(f.bb, 2)) continue; g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath();
    g.fillStyle = f.t === 'platz' ? FARBE.platz : f.t === 'parking' ? FARBE.parkplatz : f.t === 'cemetery' ? FARBE.friedhof : FARBE.park; g.fill();
    if (f.t === 'platz') { g.save(); g.clip(); g.strokeStyle = FARBE.platzFuge; g.lineWidth = Math.max(1, .12 * s); const st = 1.6 * s; g.beginPath(); for (let x = -((ox * s) % st); x < KACHEL_PX; x += st) { g.moveTo(x, 0); g.lineTo(x, KACHEL_PX); } for (let y = -((oy * s) % st); y < KACHEL_PX; y += st) { g.moveTo(0, y); g.lineTo(KACHEL_PX, y); } g.stroke(); g.restore(); g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath(); g.strokeStyle = FARBE.rand; g.lineWidth = .35 * s; g.stroke(); }
  }
  // 4 Straßen: erst Ränder, dann Beläge
  const ordnung = ['track', 'path', 'footway', 'steps', 'pedestrian', 'service', 'residential', 'living_street', 'unclassified', 'tertiary', 'secondary'];
  // V6.1 (C): Corso und Viale Gramsci werden zuletzt gezeichnet; Nebenstraßen überlagern sie nie
  const belebt = (t) => t.n >= 0 && BELEBT_N.has(t.n);
  const sortiert = ss.slice().sort((a, b) => (belebt(a) - belebt(b)) || (ordnung.indexOf(a.c) - ordnung.indexOf(b.c)));
  // V2 (R3): Gassen im Ort als Pflaster ohne schwarzen Rand, nur Hauptstraßen asphaltiert; Breite der Gasse = OSM-Abstand der Fassaden
  const gasse = (t) => t.c === 'residential' || t.c === 'living_street' || t.c === 'service' || t.c === 'pedestrian';
  for (const t of sortiert) { if (t.d || gasse(t)) continue; g.beginPath(); pfad(g, t.p, s, ox, oy); g.strokeStyle = 'rgba(31,28,30,.55)'; g.lineWidth = (t.b + (t.c === 'footway' || t.c === 'path' || t.c === 'track' ? .4 : .8)) * s; g.stroke(); }
  for (const t of sortiert) { if (t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy);
    if (t.n === corsoN) { // V5b [T] t947u: Corso als dunkle Asphaltstraße, einspurig (keine Mittellinie); Gehwegkante innerhalb der OSM-Breite
      g.strokeStyle = FARBE.pflaster; g.lineWidth = t.b * s; g.stroke(); g.strokeStyle = '#d6cdb6'; g.lineWidth = (t.b - 0.9) * s; g.stroke(); g.strokeStyle = '#47443f'; g.lineWidth = (t.b - 1.2) * s; g.stroke(); continue; }
    g.strokeStyle = t.c === 'footway' || t.c === 'path' ? FARBE.fussweg : gasse(t) ? FARBE.pflaster : t.c === 'steps' ? FARBE.treppe : t.c === 'track' ? FARBE.feldweg : FARBE.asphalt;
    g.lineWidth = t.b * s; g.stroke();
    if (t.c === 'steps') { g.setLineDash([.25 * s, .35 * s]); g.strokeStyle = '#8a7b60'; g.stroke(); g.setLineDash([]); }
    if (t.c === 'secondary' || t.c === 'tertiary') { g.setLineDash([2.5 * s, 3 * s]); g.strokeStyle = FARBE.mittellinie; g.lineWidth = .15 * s; g.stroke(); g.setLineDash([]); }
  }
  // 5 Bäume und Büsche (V5: OSM-Bäume an echter Lage + generierte Vegetation, Arten sizilientypisch [A])
  for (const i of [...ausGitter(gitterBaum, ...q(5))].sort((a, b) => a - b)) zeichneBaum(g, baeume[i], s, ox, oy);
  // 6 Schatten der Häuser (Licht oben links)
  g.fillStyle = FARBE.schatten; g.beginPath(); for (const b of bs) { const h = b.m === 3 ? 2.6 : 1.4; pfad(g, b.p.map((v, k) => v + (k % 2 ? h * 1.1 : h * .8)), s, ox, oy); g.closePath(); } g.fill();
  // 7 Dächer: Wahrzeichen wie V2, alle anderen als Hausparzellen im Stil von Design v4.5 (V3)
  for (const b of bs) { if (b.m === 3 || !b.d.length) zeichneDach(g, b, s, ox, oy); else zeichneParzellen(g, b, s, ox, oy); }
  // 7b V5: Dachszenen (Easter Eggs) auf grauen Flachdächern, statisch, fester Seed [A]
  for (const d of V5.dachszenen) if (d.c[0] > ox - 8 && d.c[0] < ox + km + 8 && d.c[1] > oy - 8 && d.c[1] < oy + km + 8) zeichneDachszene(g, d, s, ox, oy);
  // 8 Durchgänge (OSM tunnel=building_passage): V6.1 (H) Straße hat Vorrang, das Dach ist an der Stelle ausgeschnitten: dunkle Torbogenwände, Straßenbelag, Schatten im Gang
  g.lineCap = 'butt';
  for (const t of ss) { if (!t.d) continue; const w = Math.min(t.b, 3.6), corso = t.n === corsoN;
    g.beginPath(); pfad(g, t.p, s, ox, oy); g.strokeStyle = 'rgba(22,18,16,.92)'; g.lineWidth = (w + .7) * s; g.stroke();
    g.strokeStyle = corso ? '#47443f' : FARBE.pflaster; g.lineWidth = w * s; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = w * .6 * s; g.stroke();
    for (const e of [0, t.p.length - 2]) { const k = e === 0 ? 0 : t.p.length - 4, ax = t.p[e], ay = t.p[e + 1], bx = t.p[k === 0 ? 2 : k], by = t.p[k === 0 ? 3 : k + 1]; const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      g.beginPath(); g.moveTo((ax - ox + nx * w / 2) * s, (ay - oy + ny * w / 2) * s); g.lineTo((ax - ox - nx * w / 2) * s, (ay - oy - ny * w / 2) * s); g.strokeStyle = 'rgba(22,18,16,.9)'; g.lineWidth = .45 * s; g.stroke(); } }
  g.lineCap = 'round';
  // 9 Wahrzeichen-Zusätze (Kuppel, Turm)
  for (const w of wz) { if (w.kuppel) kuppel(g, w.kuppel, s, ox, oy); if (w.turm) turm(g, w.turm, s, ox, oy); }
  // 10 V5: außerhalb des Spielfelds abgedunkelt, Rand gestrichelt
  if (kern.length && !(kernBB[0] < ox && kernBB[2] > ox + km && kernBB[1] < oy && kernBB[3] > oy + km && allesImKern(ox, oy, km))) {
    g.beginPath(); g.rect(0, 0, KACHEL_PX, KACHEL_PX); pfad(g, kern, s, ox, oy); g.closePath(); g.fillStyle = 'rgba(40,28,16,.30)'; g.fill('evenodd');
    g.beginPath(); pfad(g, kern, s, ox, oy); g.closePath(); g.strokeStyle = 'rgba(31,28,30,.55)'; g.lineWidth = .9 * s; g.stroke();
    g.setLineDash([1.6 * s, 1.2 * s]); g.strokeStyle = '#f2e6c4'; g.lineWidth = .45 * s; g.stroke(); g.setLineDash([]);
  }
  for (const q of (V5.rand_sperren || [])) if (q[0] > ox - 8 && q[0] < ox + km + 8 && q[1] > oy - 8 && q[1] < oy + km + 8) zeichneSperre(g, q, s, ox, oy);
  return c;
}
// V3: Dachstil nach Design v4.5 (Palette, Tusche-Konturen, Zweiton-Schattierung, Firstlinien, Hohlziegel-Reihen, Wassertanks),
// gezeichnet auf Hausparzellen aus OSM-Umrissen (werkzeuge/baue_daten.py). Kein Luftbild. Flachdächer grau (Bauvorgabe t884u).
const DACH = {
  tinte: '#1a1618',
  ziegel: ['#968674', '#8c7e6e', '#a0907c', '#84786a', '#92806c'],     // v4.5 ZIEGEL (graubraun, verwittert)
  terra: ['#ba7e62', '#b0765c', '#c2886a', '#b47a5e', '#bc8266'],      // v4.5 TERRA (Terrakotta, verblasst)
  flach: ['#a29e96', '#9a968f', '#aaa69d', '#938f89', '#9e9a91'],      // grau statt hell (Bauvorgabe 26.11. t884u), leicht warm [A]
  weiss: ['#f4f1ea', '#efece4', '#f7f4ee'],
  first: '#e2d6be', bruestung: '#c6c3bb', flechte: 'rgba(118,116,104,.55)',
  // V4: Tonziegel (coppi siciliani), gebrannter Ton in Ocker- bis Rotbrauntönen, alt und verwittert bzw. neuere Terrakotta [A]
  tonZ: ['#b77650', '#a9694a', '#c08658', '#9d6145', '#b27052', '#c5905f', '#a7734f'], tonRinne: '#7a4a34',
  terraZ: ['#c8693f', '#d07548', '#bd5f38', '#c97a4c', '#b9653f'], terraRinne: '#8a4128',
  verwittert: '#8f8170'
};
const LICHT = [-.7, -.7];  // Licht von oben links (Schatten nach unten rechts wie v4.5)
function zeichneParzellen(g, b, s, ox, oy) {
  const lw = (m, min = 1) => Math.max(min, m * s);
  for (const q of b.d) {
    // Stufenschatten: höhere Parzelle wirft kurzen Schatten auf die niedrigeren Nachbarn (nur innerhalb des Blocks)
    if (q.h > 0) { g.save(); g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath(); g.clip();
      const dx = q.h * .32, dy = q.h * .42; g.fillStyle = 'rgba(24,18,16,.42)'; g.beginPath(); pfad(g, q.p.map((v, k) => v + (k % 2 ? dy : dx)), s, ox, oy); g.closePath(); g.fill(); g.restore(); }
    const szDach = q.t === 2 && SZENEN_DACH.has(b.i * 100 + q.j);  // V6.1 (G): Dach mit Szene weiß
    const pal = szDach ? DACH.weiss : q.t === 2 ? DACH.flach : q.t === 1 ? [DACH.terraRinne] : [DACH.tonRinne];
    g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.fillStyle = pal[q.c % pal.length]; g.fill();
    const R0 = q.rahmen; g.save(); g.clip();
    g.translate((R0.cx - ox) * s, (R0.cy - oy) * s); g.rotate(q.r);
    const X0 = R0.x0 * s - 2, X1 = R0.x1 * s + 2, Y0 = R0.y0 * s - 2, Y1 = R0.y1 * s + 2, ym = (R0.y0 + R0.y1) / 2 * s;
    const ca = Math.cos(q.r), sa = Math.sin(q.r);
    const licht = (vx, vy) => (vx * ca - vy * sa) * LICHT[0] + (vx * sa + vy * ca) * LICHT[1];
    const ton = (w) => w > 0 ? 'rgba(255,236,206,.10)' : 'rgba(30,10,0,.20)';
    const hid = b.i * 131 + q.c * 7 + Math.round(R0.cx * 10);
    if (q.t === 2) { // Flachdach grau: Plattenfugen, Brüstung, Wassertank, Antenne
      g.strokeStyle = szDach ? 'rgba(120,114,100,.14)' : 'rgba(70,68,64,.16)'; g.lineWidth = lw(.05); g.beginPath(); for (let x = X0; x < X1; x += 1.1 * s) { g.moveTo(x, Y0); g.lineTo(x, Y1); } for (let y = Y0; y < Y1; y += 1.1 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
      g.restore();
      g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.strokeStyle = szDach ? '#d9d5c8' : DACH.bruestung; g.lineWidth = lw(.5); g.stroke();
      const fl = (R0.x1 - R0.x0) * (R0.y1 - R0.y0), u = hash(hid);
      if (!szDach && fl > 14 && u < .5) { const tx = (R0.cx + ca * R0.x0 * .45 - ox) * s, ty = (R0.cy + sa * R0.x0 * .45 - oy) * s, r = .55 * s;
        g.fillStyle = 'rgba(24,18,16,.5)'; g.beginPath(); g.arc(tx + .3 * s, ty + .4 * s, r, 0, 7); g.fill();
        g.fillStyle = u < .2 ? '#eceae4' : u < .38 ? '#96c4e2' : '#84888c'; g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.08); g.stroke(); }
      if (fl > 30 && hash(hid + 5) < .3) { const ax = (R0.cx - ox) * s, ay = (R0.cy - oy) * s, L = 1.1 * s; g.strokeStyle = '#1e1e1e'; g.lineWidth = lw(.06); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + L * .8, ay + L * .6); for (let j = 0; j < 4; j++) { g.moveTo(ax + L * .2 * j - .25 * s, ay + L * .15 * j + .25 * s); g.lineTo(ax + L * .2 * j + .25 * s, ay + L * .15 * j - .25 * s); } g.stroke(); }
    } else {
      // V4 (t937u „sieht aus wie Wellblech“): echte Tonziegel (coppi siciliani) Stück für Stück. Abwechselnd Rinnenziegel (unten, dunkler)
      // und Deckziegel (oben, heller, gewölbt), je Ziegel ca. 0,5 m lang, versetzt, jeder Ziegel mit eigenem Tonton, unteres Ende mit Schattenkante,
      // einzelne verwitterte bzw. graue Ziegel. Gebündelt je Farbe in Path2D (schnell). Stilisierung, Maße [A].
      const pal2 = q.t === 1 ? DACH.terraZ : DACH.tonZ, rinne = q.t === 1 ? DACH.terraRinne : DACH.tonRinne;
      const pfade = pal2.map(() => new Path2D()), pfR = new Path2D(), pfS = new Path2D(), pfH = new Path2D(), pfW = new Path2D();
      const teil = .26 * s, zl = .48 * s, kb = .24 * s; let col = 0; const pfD = new Path2D();
      // V6.1 (Ruckeln): nur Ziegel zeichnen, die in diese Kachel fallen (Sichtfenster der Kachel im gedrehten Dachrahmen, mit Rand). Gleiche Schleifen, gleiche Zähler,
      // dieselben Zufallswerte je Ziegel: das Ergebnis in der Kachel ist pixelgleich, aber große Dächer kosten nicht mehr jede Kachel das ganze Dach (Kachelbau 5-6x schneller).
      const tcx = (R0.cx - ox) * s, tcy = (R0.cy - oy) * s; let lx0 = 1e9, lx1 = -1e9, ly0 = 1e9, ly1 = -1e9;
      for (const [px, py] of [[0, 0], [KACHEL_PX, 0], [KACHEL_PX, KACHEL_PX], [0, KACHEL_PX]]) { const u0 = (px - tcx) * ca + (py - tcy) * sa, v0 = -(px - tcx) * sa + (py - tcy) * ca; lx0 = Math.min(lx0, u0); lx1 = Math.max(lx1, u0); ly0 = Math.min(ly0, v0); ly1 = Math.max(ly1, v0); }
      const pad = zl * 2 + 6; lx0 -= pad; lx1 += pad; ly0 -= pad; ly1 += pad;
      for (let x = X0; x < X1; x += teil, col++) {
        if (x > lx1 || x + teil < lx0) continue;
        const deck = col % 2 === 1; const off = hash(hid * 7 + col) * zl; let k = 0;
        if (!deck) { pfR.rect(x, Y0, teil + .5, Y1 - Y0); continue; }
        const xm = x + teil / 2;
        for (let y = Y0 - off; y < Y1; y += zl, k++) {
          if (y + zl < ly0 || y > ly1) continue;
          const u = hash(hid * 977 + col * 131 + k), unten = (q.f === 1 ? q.s > 0 : y + zl / 2 >= ym); // Traufseite: Ziegel wird dort breiter (konisch)
          const w = u < .10 ? pfW : pfade[Math.floor(u * 997) % pfade.length];
          const bo = unten ? kb * .78 : kb, bu = unten ? kb : kb * .78, y2 = y + zl + .03 * s; // leichte Überlappung
          w.moveTo(xm - bo / 2, y); w.lineTo(xm + bo / 2, y); w.lineTo(xm + bu / 2, y2); w.lineTo(xm - bu / 2, y2); w.closePath();
          pfD.moveTo(xm - bo / 2, y); pfD.lineTo(xm - bo / 2 + bo * .26, y); pfD.lineTo(xm - bu / 2 + bu * .26, y2); pfD.lineTo(xm - bu / 2, y2); pfD.closePath(); // Wölbung, Schattenseite
          pfH.rect(xm + kb * .06, y + .04 * s, kb * .18, zl * .8);                                     // Wölbung, Lichtkante
          pfS.rect(xm - kb / 2, unten ? y2 - .07 * s : y, kb, .07 * s);                                  // Fuge am überdeckten Ende
        }
      }
      g.fillStyle = rinne; g.fill(pfR);
      pal2.forEach((c, i) => { g.fillStyle = c; g.fill(pfade[i]); });
      g.fillStyle = DACH.verwittert; g.fill(pfW);
      g.fillStyle = 'rgba(40,16,6,.26)'; g.fill(pfD);
      g.fillStyle = 'rgba(255,226,190,.24)'; g.fill(pfH);
      g.fillStyle = 'rgba(40,18,8,.30)'; g.fill(pfS);
      if (q.f === 1) { // Pultdach: eine Fläche, hohe Kante mit Mörtel
        g.fillStyle = ton(licht(0, q.s)); g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
        const yf = q.s > 0 ? Y0 + 2 : Y1 - 2; g.strokeStyle = DACH.first; g.globalAlpha = .8; g.lineWidth = lw(.16); g.beginPath(); g.moveTo(X0, yf); g.lineTo(X1, yf); g.stroke(); g.globalAlpha = 1;
      } else {
        g.fillStyle = ton(licht(0, -1)); g.fillRect(X0, Y0, X1 - X0, ym - Y0);
        g.fillStyle = ton(licht(0, 1)); g.fillRect(X0, ym, X1 - X0, Y1 - ym);
        let e = 0;
        if (q.f === 2) { e = Math.min((Y1 - Y0) / 2, (X1 - X0) / 2) - 2;
          g.fillStyle = ton(licht(-1, 0)); g.beginPath(); g.moveTo(X0 + 2, Y0); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, Y1); g.closePath(); g.fill();
          g.fillStyle = ton(licht(1, 0)); g.beginPath(); g.moveTo(X1 - 2, Y0); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y1); g.closePath(); g.fill(); }
        // Firstlinie: Tusche, darauf heller Mörtel (v4.5 „clear ridge lines“)
        const pfadFirst = () => { g.beginPath(); if (e > 0) { g.moveTo(X0 + 2, Y0); g.lineTo(X0 + 2 + e, ym); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y0); g.moveTo(X0 + 2, Y1); g.lineTo(X0 + 2 + e, ym); g.moveTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y1); } else { g.moveTo(X0, ym); g.lineTo(X1, ym); } };
        pfadFirst(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.24); g.stroke();
        pfadFirst(); g.strokeStyle = DACH.first; g.lineWidth = lw(.11); g.stroke();
      }
      if (q.t === 0) { g.fillStyle = DACH.flechte; for (let j = 0; j < 3; j++) { const u = hash(hid * 3 + j), v = hash(hid * 5 + j * 3); if (u < .55) { g.beginPath(); g.arc(X0 + u / .55 * (X1 - X0), Y0 + v * (Y1 - Y0), (.2 + v * .3) * s, 0, 7); g.fill(); } } }
      g.restore();
    }
    g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.14); g.stroke();
  }
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.3, 1.5); g.stroke();
}
function zeichneDach(g, b, s, ox, oy) {
  const [f, dunkel, hell] = FARBE.dach[b.m];
  const h0 = hash(b.i), R0 = b.rahmen;
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  const grund = b.m === 0 ? FARBE.ziegelAlt[Math.floor(h0 * FARBE.ziegelAlt.length)] : b.m === 1 ? FARBE.ziegelNeu[Math.floor(h0 * 3)] : f;
  g.fillStyle = grund; g.fill();
  g.save(); g.clip();
  g.translate((R0.cx - ox) * s, (R0.cy - oy) * s); g.rotate(b.a);
  const X0 = R0.x0 * s - 2, X1 = R0.x1 * s + 2, Y0 = R0.y0 * s, Y1 = R0.y1 * s;
  if (b.m === 2) { // Flachdach grau (Bauvorgabe 26.11.): Fugen, Brüstung innen, Wassertank, Antenne [A]
    g.strokeStyle = 'rgba(90,88,82,.35)'; g.lineWidth = Math.max(1, .06 * s); g.beginPath(); for (let x = X0; x < X1; x += 1.0 * s) { g.moveTo(x, Y0); g.lineTo(x, Y1); } for (let y = Y0; y < Y1; y += 1.0 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
  } else if (b.m === 3) {
    g.strokeStyle = dunkel; g.lineWidth = Math.max(1, .14 * s); g.beginPath(); for (let x = X0; x < X1; x += .42 * s) { g.moveTo(x, Y0); g.lineTo(x, Y1); } g.stroke();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X0, (Y0 + Y1) / 2, X1 - X0, Y1 - Y0);
    g.strokeStyle = hell; g.lineWidth = Math.max(1.2, .3 * s); g.beginPath(); g.moveTo(X0, (Y0 + Y1) / 2); g.lineTo(X1, (Y0 + Y1) / 2); g.stroke();
  } else { // Hohlziegel (coppi): Rinnen quer zur Traufe, Fleckung je Ziegelfeld, Mörtel am First, Flechten [A]
    const tiefe = (R0.y1 - R0.y0), pult = b.f === 1, walm = b.f === 2;
    const n = Math.max(1, Math.round(tiefe / (pult ? 6 : 9))), st = (Y1 - Y0) / n;
    const Lx = -.7, Ly = -.7; // Licht von oben links (Welt)
    const ca = Math.cos(b.a), sa = Math.sin(b.a);
    const hellAuf = (vx, vy) => { const wx = vx * ca - vy * sa, wy = vx * sa + vy * ca; return wx * Lx + wy * Ly; }; // Normale im gedrehten System -> Licht
    const pal = b.m === 0 ? FARBE.ziegelAlt : FARBE.ziegelNeu;
    // Fleckung: Felder 0,9 x 0,9 m in Nachbartönen
    const fx = .9 * s; let k = 0;
    for (let x = X0; x < X1; x += fx) for (let y = Y0; y < Y1; y += fx) { const q = hash(b.i * 31 + (k++)); if (q < .45) { g.globalAlpha = .45; g.fillStyle = pal[Math.floor(q / .45 * pal.length)]; g.fillRect(x, y, fx + .5, fx + .5); } }
    g.globalAlpha = 1;
    for (let j = 0; j < n; j++) {
      const ya = Y0 + j * st, yb = ya + st, ym = (ya + yb) / 2;
      if (pult) { // eine Fläche, fällt zur Straßenseite b.s
        const sh = hellAuf(0, b.s) > 0 ? .10 : -.12; g.fillStyle = sh > 0 ? 'rgba(255,240,220,' + sh + ')' : 'rgba(0,0,0,' + (-sh) + ')'; g.fillRect(X0, ya, X1 - X0, st);
        const gr = g.createLinearGradient(0, ya, 0, yb); const hoch = b.s > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.14)', tief = b.s > 0 ? 'rgba(0,0,0,.14)' : 'rgba(255,240,220,.10)'; gr.addColorStop(0, hoch); gr.addColorStop(1, tief); g.fillStyle = gr; g.fillRect(X0, ya, X1 - X0, st);
        g.strokeStyle = FARBE.moertel; g.globalAlpha = .55; g.lineWidth = Math.max(1, .18 * s); g.beginPath(); const yf = b.s > 0 ? ya : yb; g.moveTo(X0, yf); g.lineTo(X1, yf); g.stroke(); g.globalAlpha = 1;
      } else {
        const a1 = hellAuf(0, -1), a2 = hellAuf(0, 1);
        g.fillStyle = a1 > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.16)'; g.fillRect(X0, ya, X1 - X0, ym - ya);
        g.fillStyle = a2 > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.16)'; g.fillRect(X0, ym, X1 - X0, yb - ym);
        if (walm) { const e = Math.min((yb - ya) / 2, (X1 - X0) / 2); const sx = hellAuf(-1, 0) > 0 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.18)', sx2 = hellAuf(1, 0) > 0 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.18)';
          g.fillStyle = sx; g.beginPath(); g.moveTo(X0 + 2, ya); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, yb); g.closePath(); g.fill();
          g.fillStyle = sx2; g.beginPath(); g.moveTo(X1 - 2, ya); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, yb); g.closePath(); g.fill(); }
        g.strokeStyle = FARBE.moertel; g.globalAlpha = .75; g.lineWidth = Math.max(1.2, .28 * s); g.beginPath();
        if (walm) { const e = Math.min((yb - ya) / 2, (X1 - X0) / 2); g.moveTo(X0 + 2 + e, ym); g.lineTo(X1 - 2 - e, ym); g.moveTo(X0 + 2, ya); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, yb); g.moveTo(X1 - 2, ya); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, yb); }
        else { g.moveTo(X0, ym); g.lineTo(X1, ym); }
        g.stroke(); g.globalAlpha = 1;
      }
      if (j > 0) { g.strokeStyle = 'rgba(30,20,14,.45)'; g.lineWidth = Math.max(1, .14 * s); g.beginPath(); g.moveTo(X0, ya); g.lineTo(X1, ya); g.stroke(); } // Stufe zwischen Dachstreifen
    }
    // Rinnen (coppi): abwechselnd Rinne dunkel / Rücken hell, Abstand ca. 0,45 m
    const rp = .45 * s;
    g.lineWidth = Math.max(1, .14 * s); g.strokeStyle = 'rgba(40,22,14,.42)'; g.beginPath(); for (let x = X0; x < X1; x += rp) { g.moveTo(x, Y0); g.lineTo(x, Y1); } g.stroke();
    g.lineWidth = Math.max(.8, .08 * s); g.strokeStyle = 'rgba(255,235,205,.22)'; g.beginPath(); for (let x = X0 + rp / 2; x < X1; x += rp) { g.moveTo(x, Y0); g.lineTo(x, Y1); } g.stroke();
    // Ziegelreihen (Überlappung) ca. alle 0,4 m quer
    g.strokeStyle = 'rgba(40,22,14,.16)'; g.lineWidth = Math.max(.6, .05 * s); g.beginPath(); for (let y = Y0; y < Y1; y += .4 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
    if (b.m === 0) { g.fillStyle = FARBE.flechte; for (let q = 0; q < 6; q++) { const u = hash(b.i * 7 + q), v = hash(b.i * 11 + q * 3); if (u < .6) { g.beginPath(); g.arc(X0 + u / .6 * (X1 - X0), Y0 + v * (Y1 - Y0), (.25 + v * .35) * s, 0, 7); g.fill(); } } }
  }
  g.restore();
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  if (b.m === 3) { g.strokeStyle = FARBE.wzKante; g.lineWidth = .55 * s; g.stroke(); g.strokeStyle = FARBE.kante; g.lineWidth = .2 * s; g.stroke(); }
  else if (b.m === 2) { g.strokeStyle = '#6f6d67'; g.lineWidth = Math.max(1, .3 * s); g.stroke(); g.strokeStyle = '#c2c0b8'; g.lineWidth = Math.max(1, .1 * s); g.stroke(); } // Brüstung
  else { g.strokeStyle = 'rgba(42,30,22,.8)'; g.lineWidth = Math.max(1, .16 * s); g.stroke(); }
  if (b.m === 2) { const area = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]); if (area > 40 && h0 > .35) { const tx = (R0.cx + Math.cos(b.a) * R0.x1 * .45 - ox) * s, ty = (R0.cy + Math.sin(b.a) * R0.x1 * .45 - oy) * s; g.fillStyle = 'rgba(20,14,10,.35)'; g.beginPath(); g.arc(tx + .25 * s, ty + .3 * s, .62 * s, 0, 7); g.fill(); g.fillStyle = h0 > .7 ? '#9fc4d6' : '#ecebe4'; g.beginPath(); g.arc(tx, ty, .6 * s, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke(); }
    if (area > 70 && h0 < .6) { const ax = (R0.cx - ox) * s, ay = (R0.cy - oy) * s; g.strokeStyle = '#3a3a3a'; g.lineWidth = Math.max(1, .08 * s); g.beginPath(); g.moveTo(ax - .8 * s, ay); g.lineTo(ax + .8 * s, ay); g.moveTo(ax, ay - .5 * s); g.lineTo(ax, ay + .5 * s); g.stroke(); } }
}
// V6.1 (Variante K): rot-weiße Schranke quer zur Straße dort, wo der Spielfeldrand eine Straße abschneidet (keine Schrift, kein Wappen, reine Zeichnung)
function zeichneSperre(g, [x, y, a, w], s, ox, oy) {
  g.save(); g.translate((x - ox) * s, (y - oy) * s); g.rotate(a); const h = w / 2 + .9, n = Math.ceil(2 * h / .6), d = .5 * s;
  g.fillStyle = 'rgba(20,14,10,.35)'; g.fillRect(-.1 * s, (-h + .25) * s, d + .25 * s, 2 * h * s);
  for (let i = 0; i < n; i++) { const y0 = -h + i * .6, l = Math.min(.6, h - y0); g.fillStyle = i % 2 ? '#f2ece0' : '#bf3a2c'; g.fillRect(-d / 2, y0 * s, d, l * s); }
  g.strokeStyle = '#2a2420'; g.lineWidth = Math.max(1, .06 * s); g.strokeRect(-d / 2, -h * s, d, 2 * h * s);
  for (const e of [-h, h]) { g.fillStyle = '#4a4540'; g.beginPath(); g.arc(0, e * s, .32 * s, 0, 7); g.fill(); g.stroke(); }
  g.restore();
}
function kuppel(g, [x, y, r], s, ox, oy) {
  const X = (x - ox) * s, Y = (y - oy) * s, R = r * s;
  g.fillStyle = 'rgba(20,14,10,.45)'; g.beginPath(); g.arc(X + .9 * s, Y + 1.2 * s, R, 0, 7); g.fill();
  const gr = g.createRadialGradient(X - R * .35, Y - R * .35, R * .1, X, Y, R); gr.addColorStop(0, '#d5d7d6'); gr.addColorStop(1, '#727a7c');
  g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = Math.max(1, .12 * s); for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(k * Math.PI / 4) * R, Y + Math.sin(k * Math.PI / 4) * R); g.stroke(); }
  g.fillStyle = '#efe6c8'; g.beginPath(); g.arc(X, Y, R * .25, 0, 7); g.fill(); g.strokeStyle = FARBE.kante; g.lineWidth = .2 * s; g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke();
}
function turm(g, [x, y, k], s, ox, oy) {
  const X = (x - ox) * s, Y = (y - oy) * s, e = k / 2 * s;
  g.fillStyle = 'rgba(20,14,10,.5)'; g.fillRect(X - e + 2.5 * s, Y - e + 3.2 * s, 2 * e, 2 * e);
  const tri = (a, b, c, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill(); };
  const m = [X, Y]; tri([X - e, Y - e], [X + e, Y - e], m, '#dca07a'); tri([X - e, Y - e], [X - e, Y + e], m, '#c88a62'); tri([X + e, Y - e], [X + e, Y + e], m, '#9c6646'); tri([X - e, Y + e], [X + e, Y + e], m, '#8a5a3d');
  g.strokeStyle = FARBE.wzKante; g.lineWidth = .4 * s; g.strokeRect(X - e, Y - e, 2 * e, 2 * e);
}
function kachel(tx, ty) {
  const k = tx + ',' + ty; let c = kacheln.get(k);
  if (c) { kacheln.delete(k); kacheln.set(k, c); return c; }
  return null;
}
function kachelSofort(tx, ty) { const k = tx + ',' + ty; let c = kacheln.get(k); if (!c) { const t0 = spiel.profil.an ? performance.now() : 0; c = zeichneKachel(tx, ty); if (spiel.profil.an) { spiel.profil.kachelMs += performance.now() - t0; spiel.profil.kachelN++; } kacheln.set(k, c); while (kacheln.size > KACHEL_MAX) kacheln.delete(kacheln.keys().next().value); } return c; }

// ---------- Minikarte ----------
let miniBild; const MINI_S = 0.35;
function miniVorbereiten() {
  miniBild = document.createElement('canvas'); miniBild.width = Math.ceil(W * MINI_S); miniBild.height = Math.ceil(H * MINI_S);
  const g = miniBild.getContext('2d'); g.fillStyle = '#a89462'; g.fillRect(0, 0, miniBild.width, miniBild.height);
  g.lineCap = g.lineJoin = 'round';
  for (const t of str) { if (t.c === 'footway' || t.c === 'path' || t.c === 'steps') continue; g.beginPath(); pfad(g, t.p, MINI_S, 0, 0); g.strokeStyle = '#2d2b2e'; g.lineWidth = Math.max(1.4, t.b * MINI_S * 1.6); g.stroke(); }
  for (const f of fl) { if (f.t !== 'platz') continue; g.beginPath(); pfad(g, f.p, MINI_S, 0, 0); g.fillStyle = '#e2d3a8'; g.fill(); }
  for (const b of geb) { g.beginPath(); pfad(g, b.p, MINI_S, 0, 0); g.fillStyle = b.m === 3 ? '#f0b070' : '#8a6f58'; g.fill(); }
  if (kern.length) { g.beginPath(); g.rect(0, 0, miniBild.width, miniBild.height); pfad(g, kern, MINI_S, 0, 0); g.closePath(); g.fillStyle = 'rgba(30,22,12,.45)'; g.fill('evenodd'); g.beginPath(); pfad(g, kern, MINI_S, 0, 0); g.closePath(); g.strokeStyle = '#f2e6c4'; g.lineWidth = 1.2; g.stroke(); }
}
function zeichneOrt(o, X, Y) {
  // Stecknadel: Werkstatt mit Schlüssel, Polizia mit neutralem Schild (kein Wappen, kein Dienstsiegel) [A]
  const typ = o.typ || o.t, pol = typ === 'polizei';
  const nadel = pol ? '#4a6d8c' : '#e8792f', schildTxt = o.schild || (pol ? 'Polizia Municipale' : 'Werkstatt'), txtF = pol ? '#d7e6f4' : '#ffd7a8';
  ctx.save(); ctx.translate(X, Y);
  ctx.fillStyle = 'rgba(20,14,10,.4)'; ctx.beginPath(); ctx.ellipse(2, 2, 7, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = nadel; ctx.strokeStyle = '#1a1618'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -8, -14, -14, -14, -26); ctx.arc(0, -26, 14, Math.PI, 0); ctx.bezierCurveTo(14, -14, 4, -8, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (pol) {
    // einfaches Rechteck-Abzeichen, keine Wappenform, keine Sterne, keine Schrift im Abzeichen
    ctx.lineWidth = 2; ctx.strokeRect(-6, -33, 12, 10); ctx.beginPath(); ctx.moveTo(-6, -28); ctx.lineTo(6, -28); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(5, -32); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -33, 3.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(-6, -19, 3.5, 0, 7); ctx.stroke();
  }
  ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center'; const b = ctx.measureText(schildTxt).width + 12;
  ctx.fillStyle = 'rgba(31,28,30,.82)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-b / 2, -60, b, 18, 9) : ctx.rect(-b / 2, -60, b, 18); ctx.fill(); ctx.fillStyle = txtF; ctx.fillText(schildTxt, 0, -47);
  ctx.restore();
}
function zeichneMini() {
  const m = $('mini'); const px = Math.round(116 * dpr); if (m.width !== px) { m.width = m.height = px; }
  const g = m.getContext('2d'); const z = 1.0 * dpr; // 1 css-px Mini = 1/0.35 m -> Sicht ~330 m
  g.fillStyle = '#3c372f'; g.fillRect(0, 0, px, px);
  g.save(); g.translate(px / 2, px / 2); g.scale(z, z); g.translate(-R.x * MINI_S, -R.y * MINI_S); g.drawImage(miniBild, 0, 0); g.restore();
  for (const o of (D.orte || [])) { const X = px / 2 + (o.c[0] - R.x) * MINI_S * z, Y = px / 2 + (o.c[1] - R.y) * MINI_S * z; if (X > 0 && Y > 0 && X < px && Y < px) { g.fillStyle = (o.typ || o.t) === 'polizei' ? '#4a6d8c' : '#e8792f'; g.strokeStyle = '#1a1618'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(X, Y, 4 * dpr, 0, 7); g.fill(); g.stroke(); } }
  g.save(); g.translate(px / 2, px / 2); g.rotate(R.kurs); g.fillStyle = '#7fe0c0'; g.strokeStyle = '#1f1c1e'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.moveTo(7 * dpr, 0); g.lineTo(-5 * dpr, -5 * dpr); g.lineTo(-3 * dpr, 0); g.lineTo(-5 * dpr, 5 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();
}


// ================= V5 =================
function allesImKern(ox, oy, km) { return punktInPoly(ox, oy, kern) && punktInPoly(ox + km, oy, kern) && punktInPoly(ox, oy + km, kern) && punktInPoly(ox + km, oy + km, kern) && !kantenInRechteck(ox, oy, km); }
function kantenInRechteck(ox, oy, km) { for (let i = 0; i < kern.length; i += 2) { const x = kern[i], y = kern[i + 1]; if (x > ox && x < ox + km && y > oy && y < oy + km) return true; } return false; }
function imKern(x, y) { return !kern.length || punktInPoly(x, y, kern); }
// Umland (außerhalb des Kerns): Weinreben-Reihen und Olivenhaine, Felder 40 m, Art und Reihenrichtung per Hash (generiert nach [T] t944u, kein Luftbild)
function zeichneUmland(g, tx, ty, s, ox, oy, km) {
  if (!kern.length || (ox > kernBB[0] && oy > kernBB[1] && ox + km < kernBB[2] && oy + km < kernBB[3] && allesImKern(ox, oy, km))) return;
  g.save(); g.beginPath(); g.rect(0, 0, KACHEL_PX, KACHEL_PX); pfad(g, kern, s, ox, oy); g.closePath(); g.clip('evenodd');
  const F = 40; const cx0 = Math.floor(ox / F), cy0 = Math.floor(oy / F), cx1 = Math.floor((ox + km) / F), cy1 = Math.floor((oy + km) / F);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const u = hash(cx * 92821 + cy * 68917 + 11), x0 = (cx * F - ox) * s, y0 = (cy * F - oy) * s, w = F * s;
    g.save(); g.beginPath(); g.rect(x0 + .6 * s, y0 + .6 * s, w - 1.2 * s, w - 1.2 * s); g.clip();
    if (u < .55) { // Weinberg: Erde, Rebreihen alle 2,4 m, Reben als Punkte
      g.fillStyle = '#b89a68'; g.fillRect(x0, y0, w, w); const a = (hash(cx * 31 + cy * 57) < .5 ? 0 : Math.PI / 2) + (hash(cx * 7 + cy * 3) - .5) * .5;
      g.translate(x0 + w / 2, y0 + w / 2); g.rotate(a); g.fillStyle = '#5f6e2c'; g.strokeStyle = '#4c5a22'; g.lineWidth = .9 * s; g.setLineDash([.9 * s, .35 * s]);
      g.beginPath(); for (let r = -w; r < w; r += 2.4 * s) { g.moveTo(-w, r); g.lineTo(w, r); } g.stroke(); g.setLineDash([]);
    } else if (u < .93) { // Olivenhain: trockene Wiese, Bäume im 6-m-Raster mit Versatz
      g.fillStyle = '#a9a56a'; g.fillRect(x0, y0, w, w);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const h1 = hash(cx * 1009 + cy * 2003 + i * 37 + j * 101), x = x0 + (i * 6 + 2.5 + (h1 - .5) * 1.4) * s, y = y0 + (j * 6 + 2.5 + (hash(h1 * 1e7) - .5) * 1.4) * s, r = (1.6 + h1 * .9) * s;
        g.fillStyle = 'rgba(30,24,10,.32)'; g.beginPath(); g.arc(x + .6 * s, y + .7 * s, r, 0, 7); g.fill(); g.fillStyle = '#7d8a58'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#97a372'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .45, 0, 7); g.fill(); }
    } else { g.fillStyle = '#b3ad72'; g.fillRect(x0, y0, w, w); }
    g.restore();
  }
  g.restore();
}
function zeichneBaum(g, [x, y, r, t], s, ox, oy) {
  const X = (x - ox) * s, Y = (y - oy) * s, rr = r * s;
  g.fillStyle = 'rgba(20,14,10,.33)'; g.beginPath(); g.arc(X + .7 * s, Y + .9 * s, rr, 0, 7); g.fill();
  if (t === 'feige') { // Feigenkaktus: Gruppe ovaler Glieder
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + r, d = rr * .45; g.fillStyle = k % 2 ? '#6f8f6a' : '#5e7d5c'; g.beginPath(); g.ellipse(X + Math.cos(a) * d, Y + Math.sin(a) * d, rr * .38, rr * .26, a, 0, 7); g.fill(); }
    return; }
  const farbe = { busch: ['#56632e', '#6b7a3b'], olive: ['#7d8a58', '#99a575'], pinie: ['#3f5128', '#56693a'], zitrus: ['#3f6a2c', '#5a8a3c'], osm: ['#4a5a2a', '#62743a'] }[t] || ['#4f5a2b', '#66733a'];
  g.fillStyle = farbe[0]; g.beginPath(); g.arc(X, Y, rr, 0, 7); g.fill();
  if (t === 'pinie' || t === 'osm') { g.strokeStyle = 'rgba(255,255,230,.10)'; g.lineWidth = Math.max(1, .12 * s); g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * .785; g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * rr * .9, Y + Math.sin(a) * rr * .9); } g.stroke(); }
  g.fillStyle = farbe[1]; g.beginPath(); g.arc(X - rr * .3, Y - rr * .3, rr * .5, 0, 7); g.fill();
  if (t === 'zitrus') { g.fillStyle = '#f0a020'; for (let k = 0; k < 5; k++) { const a = k * 1.3 + r * 3; g.beginPath(); g.arc(X + Math.cos(a) * rr * .55, Y + Math.sin(a) * rr * .55, .15 * s, 0, 7); g.fill(); } }
}
// Dachszenen in Draufsicht, fiktive generische Figuren, keine Schrift/Logos [A]
function figur(g, x, y, a, s, kleid, haar = '#3a2a20', haut = '#d9a47c') { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(20,14,10,.35)'; g.beginPath(); g.ellipse(.08 * s, .1 * s, .30 * s, .22 * s, 0, 0, 7); g.fill();
  g.fillStyle = kleid; g.beginPath(); g.ellipse(0, 0, .24 * s, .32 * s, 0, 0, 7); g.fill();
  g.strokeStyle = '#1a1410'; g.lineWidth = Math.max(.06, .08 * s); g.stroke();
  g.fillStyle = haut; g.beginPath(); g.arc(0, 0, .13 * s, 0, 7); g.fill(); g.strokeStyle = '#1a1410'; g.lineWidth = Math.max(.04, .05 * s); g.stroke();
  g.fillStyle = haar; g.beginPath(); g.arc(-.03 * s, 0, .11 * s, Math.PI * .5, Math.PI * 1.5); g.fill(); g.restore(); }
function zeichneDachszene(g, d, s, ox, oy) {
  // V6: Szene etwas größer und mit Kontrastplatte, damit sie bei Fahrzoom erkennbar bleibt; Dachzeichnung unverändert [A]
  const X = (d.c[0] - ox) * s, Y = (d.c[1] - oy) * s, m = d.g / 3 * 1.35; g.save(); g.translate(X, Y); g.rotate(d.r);
  // V6.1 (G): keine Kreisplatte mehr; die Szene sitzt direkt auf dem weißen Flachdach
  g.strokeStyle = '#2a2420';
  g.scale(m, m); g.lineWidth = .08 * s; g.strokeStyle = '#2a2420';
  const h1 = (k) => hash(Math.round(d.c[0] * 10) * 31 + Math.round(d.c[1] * 10) * 17 + k);
  const KL = ['#d9534f', '#3a7bd5', '#f0c419', '#5cb85c', '#e67e22', '#9b59b6', '#ecf0f1', '#1abc9c'];
  switch (d.s) {
    case 'liege': { g.fillStyle = '#f4f1e6'; g.fillRect(-1.0 * s, -.35 * s, 2.0 * s, .7 * s); g.strokeRect(-1.0 * s, -.35 * s, 2.0 * s, .7 * s); g.fillStyle = '#3a7bd5'; for (let k = 0; k < 5; k++) g.fillRect((-1 + k * .4) * s, -.35 * s, .2 * s, .7 * s);
      g.fillStyle = '#d9a47c'; g.beginPath(); g.ellipse(-.1 * s, 0, .75 * s, .18 * s, 0, 0, 7); g.fill(); g.fillStyle = '#d9534f'; g.fillRect(-.15 * s, -.17 * s, .35 * s, .34 * s); g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(-.8 * s, 0, .15 * s, 0, 7); g.fill();
      g.globalAlpha = .85; for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f4f1e6' : '#e67e22'; g.beginPath(); g.moveTo(1.3 * s, .9 * s); g.arc(1.3 * s, .9 * s, .9 * s, k * .785, (k + 1) * .785); g.fill(); } g.globalAlpha = 1; break; }
    case 'grill': { g.fillStyle = '#2b2b2f'; g.beginPath(); g.arc(0, 0, .4 * s, 0, 7); g.fill(); g.fillStyle = '#e8572a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc((h1(k) - .5) * .5 * s, (h1(k + 9) - .5) * .5 * s, .07 * s, 0, 7); g.fill(); }
      g.strokeStyle = '#999'; g.lineWidth = .03 * s; g.beginPath(); for (let k = -3; k <= 3; k++) { g.moveTo(-.35 * s, k * .1 * s); g.lineTo(.35 * s, k * .1 * s); } g.stroke(); g.fillStyle = 'rgba(220,220,220,.35)'; g.beginPath(); g.arc(.5 * s, -.6 * s, .4 * s, 0, 7); g.arc(.9 * s, -1.0 * s, .3 * s, 0, 7); g.fill();
      g.fillStyle = '#b5895a'; g.fillRect(-1.6 * s, .6 * s, 1.0 * s, .6 * s); for (let k = 0; k < 3; k++) figur(g, Math.cos(k * 2.1 + 1) * 1.0 * s, Math.sin(k * 2.1 + 1) * 1.0 * s, k * 2.1 + 1 + Math.PI, s, KL[(k + 2) % 8]); break; }
    case 'party': { g.strokeStyle = '#2a2420'; g.lineWidth = .03 * s; g.beginPath(); g.moveTo(-1.8 * s, -1.4 * s); for (let k = 1; k <= 6; k++) g.lineTo((-1.8 + k * .6) * s, (k % 2 ? -1.0 : -1.4) * s); g.stroke();
      for (let k = 0; k <= 6; k++) { g.fillStyle = KL[k % 8]; g.beginPath(); g.arc((-1.8 + k * .6) * s, (k % 2 ? -1.0 : -1.4) * s, .09 * s, 0, 7); g.fill(); }
      g.fillStyle = '#f4f1e6'; g.fillRect(-.5 * s, -.3 * s, 1.0 * s, .6 * s); g.strokeRect(-.5 * s, -.3 * s, 1.0 * s, .6 * s); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#3e8a5a' : '#8e2b2b'; g.beginPath(); g.arc((-.3 + k * .2) * s, 0, .06 * s, 0, 7); g.fill(); }
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + h1(k) * .4, rr = 1.1 + h1(k + 3) * .5; figur(g, Math.cos(a) * rr * s, Math.sin(a) * rr * s, a + Math.PI + (h1(k + 5) - .5), s, KL[k % 8], ['#3a2a20', '#d8b25a', '#1c1c1c', '#8a4b2a'][k % 4]); } break; }
    case 'waesche': { g.strokeStyle = '#555'; g.lineWidth = .03 * s; for (const yy of [-.6, .6]) { g.beginPath(); g.moveTo(-1.8 * s, yy * s); g.lineTo(1.8 * s, yy * s); g.stroke(); for (let k = 0; k < 6; k++) { g.fillStyle = KL[(k + (yy > 0 ? 3 : 0)) % 8]; const w = (.3 + h1(k + yy * 10) * .3) * s; g.fillRect((-1.6 + k * .58) * s, yy * s, w, (.35 + h1(k * 3) * .3) * s); } }
      g.fillStyle = '#c7b7a0'; g.beginPath(); g.ellipse(1.6 * s, 1.3 * s, .35 * s, .25 * s, 0, 0, 7); g.fill(); g.stroke(); break; }
    case 'tauben': { g.fillStyle = '#8a6a48'; g.fillRect(-1.0 * s, -.7 * s, 1.4 * s, 1.0 * s); g.strokeRect(-1.0 * s, -.7 * s, 1.4 * s, 1.0 * s); g.strokeStyle = '#5a4630'; g.beginPath(); for (let k = 1; k < 4; k++) { g.moveTo((-1 + k * .35) * s, -.7 * s); g.lineTo((-1 + k * .35) * s, .3 * s); } g.stroke();
      for (let k = 0; k < 7; k++) { const x = (h1(k) * 3.2 - 1.6) * s, y = (h1(k + 20) * 2.2 - .4) * s, a = h1(k + 40) * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = k % 3 ? '#9aa0a8' : '#c8ccd2'; g.beginPath(); g.ellipse(0, 0, .17 * s, .09 * s, 0, 0, 7); g.fill(); g.fillStyle = '#5c6470'; g.beginPath(); g.arc(.15 * s, 0, .05 * s, 0, 7); g.fill(); g.restore(); } break; }
    case 'nonna': { g.fillStyle = '#7a5434'; g.fillRect(-.35 * s, -.35 * s, .7 * s, .7 * s); g.strokeRect(-.35 * s, -.35 * s, .7 * s, .7 * s); g.fillRect(-.45 * s, -.35 * s, .12 * s, .7 * s);
      figur(g, 0, 0, 0, s, '#1f1f24', '#c9c9c9', '#e0b090'); g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(.9 * s, .1 * s, .3 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#6b3f22'; g.beginPath(); g.arc(.9 * s, .1 * s, .08 * s, 0, 7); g.fill();
      for (let k = 0; k < 3; k++) { g.fillStyle = '#b5552f'; g.beginPath(); g.arc((-1.2 + k * .45) * s, 1.0 * s, .18 * s, 0, 7); g.fill(); g.fillStyle = '#d94a6a'; g.beginPath(); g.arc((-1.2 + k * .45) * s, 1.0 * s, .1 * s, 0, 7); g.fill(); } break; }
    case 'tomaten': { for (let b = 0; b < 2; b++) { g.fillStyle = '#c9a06a'; g.fillRect((-1.6 + b * 1.7) * s, -.5 * s, 1.4 * s, 1.0 * s); g.strokeRect((-1.6 + b * 1.7) * s, -.5 * s, 1.4 * s, 1.0 * s);
        g.fillStyle = '#b5281e'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc((-1.48 + b * 1.7 + i * .22) * s, (-.38 + j * .25) * s, .08 * s, 0, 7); g.fill(); } }
      for (let k = 0; k < 5; k++) { g.fillStyle = '#a0522d'; g.beginPath(); g.arc((-1.5 + k * .7) * s, 1.0 * s, .22 * s, 0, 7); g.fill(); g.fillStyle = k % 2 ? '#4f7f3a' : '#6a9a45'; g.beginPath(); g.arc((-1.5 + k * .7) * s, 1.0 * s, .16 * s, 0, 7); g.fill(); } break; }
    case 'katze': { // V6.1 Korr. 16:16 [T]: keine Kreisplatte/Ring unter der Katze (sie sitzt direkt auf dem weißen Dach)
      g.fillStyle = '#e08a3a'; g.beginPath(); g.ellipse(.1 * s, -.05 * s, .28 * s, .2 * s, .4, 0, 7); g.fill(); g.beginPath(); g.arc(.32 * s, .1 * s, .12 * s, 0, 7); g.fill(); g.strokeStyle = '#e08a3a'; g.lineWidth = .06 * s; g.beginPath(); g.arc(-.05 * s, .1 * s, .25 * s, 1.5, 3.2); g.stroke();
      g.fillStyle = '#c9a45a'; g.beginPath(); g.arc(1.1 * s, .7 * s, .2 * s, 0, 7); g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = .05 * s; g.stroke(); break; }   // Futternapf klein, braun (nicht wie ein Wassertank)
  }
  g.restore();
}
// ---------- V5: parkende Autos (fest vor Bars/Geschäften aus OSM; zufällig je Neustart) und Menschen vor Bars ----------
let parker = [], gitterPark, menschen = [], menschKoll = [];
let seed = 1; const zufall = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const DICHTE = { corso: 25, sonst: 140, gasseAnteil: .3 };   // m Straßenlänge je Zufallsparker [A], Slotabstand ca. 6 m; Gassenslots: 30 % belegt [A]
let nachbarnKern = null;
function alleZieleErreichbar(gesperrt) {
  const G = D.graph; if (!nachbarnKern) { nachbarnKern = G.knoten.map(() => []); G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i]) { nachbarnKern[e.a].push([e.b, i]); nachbarnKern[e.b].push([e.a, i]); } }); }
  const gesehen = new Uint8Array(G.knoten.length), st = [V5.startknoten]; gesehen[V5.startknoten] = 1;
  while (st.length) { const u = st.pop(); for (const [v, i] of nachbarnKern[u]) if (!gesehen[v] && !gesperrt.has(i)) { gesehen[v] = 1; st.push(v); } }
  return V5.ziele.every((z) => !z.basis || gesehen[z.k]);
}
function weltVerteilen(sd) {
  seed = (sd >>> 0) || 1; spiel.seed = seed; parker = []; gitterPark = neuesGitter();
  for (const a of V5.poi_autos) parker.push({ x: a.c[0], y: a.c[1], k: a.k, farbe: AUTOFARBEN[a.f % AUTOFARBEN.length], fest: true });
  const ohneZ = /[?&]parker=0/.test(location.search);   // Messschalter: ohne Zufalls- und Gassenparker (feste POI-Autos bleiben)
  for (const q of ohneZ ? [] : V5.slots) { const p = 6 / (q[3] ? DICHTE.corso : DICHTE.sonst); if (zufall() < p) { if (parker.some((o) => Math.hypot(o.x - q[0], o.y - q[1]) < 5.5)) continue; parker.push({ x: q[0], y: q[1], k: q[2], farbe: AUTOFARBEN[Math.floor(zufall() * AUTOFARBEN.length)], fest: false, corso: !!q[3] }); } }
  // V5b [T] t946u: Gassenparker sperren enge Gassen (Pacman-Prinzip); nur behalten, wenn Start und alle Ziele über den Straßengraph erreichbar bleiben [A]
  const gesperrt = new Set(); let abgelehnt = 0;
  for (const q of (ohneZ ? [] : (V5.gassen_slots || []))) { if (zufall() >= DICHTE.gasseAnteil) continue; if (parker.some((o) => Math.hypot(o.x - q[0], o.y - q[1]) < 5.5)) continue;
    gesperrt.add(q[3]); if (alleZieleErreichbar(gesperrt)) parker.push({ x: q[0], y: q[1], k: q[2], farbe: AUTOFARBEN[Math.floor(zufall() * AUTOFARBEN.length)], fest: false, gasse: true, kante: q[3] }); else { gesperrt.delete(q[3]); abgelehnt++; } }
  spiel.gesperrteGassen = gesperrt.size; spiel.gassenAbgelehnt = abgelehnt;
  parker.forEach((o, i) => insGitter(gitterPark, [o.x - 2.4, o.y - 2.4, o.x + 2.4, o.y + 2.4], i, 0));
  menschen = V5.menschen.map((m) => ({ x: m.c[0], y: m.c[1], k: m.k, f: m.f }));
  // V6.1 Korr. 13:49: Eine Personengruppe (Nachbarn < 2,8 m) stößt als geschlossene Kette (Kapsel zwischen den Mittelpunkten), damit der Roller
  // nicht in die Kerbe zwischen zwei Personen gedrückt wird und dort klemmt. Einzelne Personen bleiben Kreise (0,7 m) [A].
  menschKollBauen();
  spiel.parker = parker; spiel.menschen = menschen;
  muenzenVerteilen();
}
function menschKollBauen() { menschKoll = menschen.map((m) => [m.x, m.y, m.x, m.y]);
  for (let i = 0; i < menschen.length; i++) for (let j = i + 1; j < menschen.length; j++) { const u = menschen[i], v = menschen[j]; if (Math.hypot(u.x - v.x, u.y - v.y) < 2.8) menschKoll.push([u.x, u.y, v.x, v.y]); }
  // Person dicht an der Hauswand (< 1,9 m): Kapsel bis zur Wand, sonst bildet der Kreis mit der Wand eine spitze Kerbe, in der der Roller klemmt
  for (const m of menschen) { let best = 1.9, qb = null; for (const i of ausGitter(gitterGeb, m.x - 2, m.y - 2, m.x + 2, m.y + 2)) { for (const p of geb[i].kr) for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(m.x, m.y, p[k], p[k + 1], p[j], p[j + 1]); if (d < best) { best = d; qb = [qx, qy]; } } }
    if (qb) menschKoll.push([m.x, m.y, qb[0], qb[1]]); }
  spiel.menschKoll = menschKoll; }
spiel.menschenNeu = () => menschKollBauen(); // nur Test: nach Änderung von spiel.menschen
// Kreis (Roller) gegen gedrehtes Rechteck: nächster Punkt
function rechteckPunkt(o, x, y, hl, hb) { const c = Math.cos(o.k), s = Math.sin(o.k), dx = x - o.x, dy = y - o.y; const u = dx * c + dy * s, v = -dx * s + dy * c; const cu = Math.max(-hl, Math.min(hl, u)), cv2 = Math.max(-hb, Math.min(hb, v)); return [o.x + cu * c - cv2 * s, o.y + cu * s + cv2 * c, Math.abs(u) <= hl && Math.abs(v) <= hb]; }
let hindNx = 0, hindNy = 0; // V6.1 Korr. 13:49: Summe der Stoßnormalen von Parkern, Personen, KI-Autos und Rand (für das Anlegen wie an einer Wand)
function hindernisKollision() {
  let getroffen = false;
  for (const i of ausGitter(gitterPark, R.x - 3, R.y - 3, R.x + 3, R.y + 3)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, R.x, R.y, 1.95, .85); let nx = R.x - qx, ny = R.y - qy, d = Math.hypot(nx, ny);
    if (d < ROLLER_R || innen) { if (innen || d < 1e-6) { const c = Math.cos(o.k + Math.PI / 2), s = Math.sin(o.k + Math.PI / 2); const sg = ((R.x - o.x) * c + (R.y - o.y) * s) >= 0 ? 1 : -1; nx = c * sg; ny = s * sg; d = 0; } else { nx /= d; ny /= d; }
      const tief = innen ? ROLLER_R + .85 : ROLLER_R - d; R.x += nx * (tief + .005); R.y += ny * (tief + .005); const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; } hindNx += nx; hindNy += ny; getroffen = true; } }
  for (const [ax, ay, bx, by] of menschKoll) { if (Math.abs(R.x - ax) > 4 && Math.abs(R.x - bx) > 4 || Math.abs(R.y - ay) > 4 && Math.abs(R.y - by) > 4) continue; const [d0, qx, qy] = abstandSeg(R.x, R.y, ax, ay, bx, by); if (d0 < ROLLER_R + .7 && d0 > 1e-6) { const nx = (R.x - qx) / d0, ny = (R.y - qy) / d0; R.x = qx + nx * (ROLLER_R + .7); R.y = qy + ny * (ROLLER_R + .7); const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; } hindNx += nx; hindNy += ny; getroffen = true; } }
  // Spielfeldrand: wie eine Wand (Anstoß, Gleiten)
  if (kern.length && !punktInPoly(R.x, R.y, kern)) { let best = 1e9, bx = 0, by = 0; for (let i = 0, j = kern.length - 2; i < kern.length; j = i, i += 2) { const [d, qx, qy] = abstandSeg(R.x, R.y, kern[j], kern[j + 1], kern[i], kern[i + 1]); if (d < best) { best = d; bx = qx; by = qy; } }
    const nx = (bx - R.x) / (best || 1), ny = (by - R.y) / (best || 1); R.x = bx + nx * .05; R.y = by + ny * .05; const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; } hindNx += nx; hindNy += ny; getroffen = true; spiel.randKontakte = (spiel.randKontakte || 0) + 1; }
  return getroffen;
}
function zeichneParker(o) { zeichneAuto({ x: o.x, y: o.y, kurs: o.k, farbe: o.farbe, typ: 'auto', geparkt: true }); }
// V6.1 (B): Mensch in Draufsicht, gut erkennbar [A]: Schlagschatten (Licht oben links, Schatten nach unten rechts), Schultern, Arme mit Händen, Kopf mit Haaren.
// Größe bewusst überhöht (Schulterbreite 1,8 m statt ca. 0,5 m, Kopf 0,75 m); Fußabdruck 1,05 m Radius, Mindestabstand der Mittelpunkte 2,7 m (baue_v61.py).
const MENSCH_MASS = 1.5; // Überhöhung gegenüber den Zeichenmaßen unten: Schultern 1,8 m, Kopf 0,75 m, Fußabdruck 1,05 m Radius
const MENSCH_FARBEN = ['#d9534f', '#3a7bd5', '#f0c419', '#5cb85c', '#e67e22', '#ecf0f1'], MENSCH_HAAR = ['#3a2a20', '#1c1c1c', '#c9c9c9', '#8a4b2a', '#d8b25a', '#3a2a20'], MENSCH_HAUT = ['#e0b08a', '#c68c63', '#e8c3a0', '#a86f4a', '#d9a47c', '#f0cfb0'];
function zeichneMensch(m) {
  const c = ctx, px = 1 / kam.z, lw = Math.max(.07, 1.6 * px) / MENSCH_MASS; c.save(); c.translate(m.x, m.y); c.scale(MENSCH_MASS, MENSCH_MASS);
  // Schlagschatten: länglich nach unten rechts (Weltrichtung), unabhängig von der Blickrichtung der Figur
  c.fillStyle = 'rgba(14,10,8,.42)'; c.beginPath(); c.ellipse(.62, .82, .34, 1.15, -.64, 0, 7); c.fill();
  c.fillStyle = 'rgba(14,10,8,.5)'; c.beginPath(); c.ellipse(.1, .12, .72, .5, 0, 0, 7); c.fill();
  c.rotate(m.k); const kl = MENSCH_FARBEN[m.f % 6], hr = MENSCH_HAAR[m.f % 6], ht = MENSCH_HAUT[m.f % 6]; c.lineJoin = 'round'; c.strokeStyle = '#1a1410'; c.lineWidth = lw;
  for (const sg of [-1, 1]) { // Arme (Ärmel) und Hände
    c.fillStyle = kl; c.beginPath(); c.ellipse(.08, sg * .6, .34, .14, sg * .12, 0, 7); c.fill(); c.stroke();
    c.fillStyle = ht; c.beginPath(); c.arc(.38, sg * .62, .11, 0, 7); c.fill(); c.lineWidth = lw * .7; c.stroke(); c.lineWidth = lw; }
  c.fillStyle = kl; c.beginPath(); c.ellipse(0, 0, .26, .52, 0, 0, 7); c.fill(); c.stroke();      // Schultern und Rumpf
  c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-.04, -.12, .12, .26, 0, 0, 7); c.fill();
  c.fillStyle = ht; c.beginPath(); c.arc(.04, 0, .25, 0, 7); c.fill(); c.stroke();                // Kopf
  c.fillStyle = hr; c.beginPath(); c.arc(-.02, 0, .23, Math.PI * .5, Math.PI * 1.5); c.fill();    // Haare (hinten)
  c.restore();
}

// ---------- Roller ----------
const R = spiel.roller = { x: 0, y: 0, kurs: 0, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0, aufStrasse: true, strasse: '' };
function neustart(sd) { weltVerteilen(sd ?? (Date.now() ^ Math.floor(Math.random() * 1e9))); autosStart(); rollerStart(); muenzenNeustart(); }
function rollerStart() { const [x, y] = D.start; Object.assign(R, { x, y, kurs: D.startkurs ?? -2.25, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0 }); }

// ---------- V6.2 Schritt 1: Münzen auf der Fahrbahn, Geldanzeige ----------
// Anzahl und Dichte [A]: 60 Münzen, Mindestabstand 30 m. Im Kern liegen 21,7 km befahrbare Achse; eine volle Belegung
// (eine Münze alle 30 m) wären ~700 Stück und für Schritt 1 zu viel (Überladung, Bildrate). 60 Stück ergeben auf den
// gewählten Abschnitten etwa alle 30 m eine Münze, auf der gesamten Achse im Schnitt eine je 360 m. Eine kurze Fahrt
// auf dem Corso (~710 m) trifft typischerweise mehrere. Eigener Zufallsstrom aus ?seed= (Parken und Verkehr unverändert).
// Respawn 25 s [A]: lang genug, dass eine Kehrtwende nicht sofort dieselbe Münze erneut zählt, kurz genug für eine Runde.
const MUENZE = { anzahl: 60, abstand: 30, radius: .32, sicht: 1.15, sammeln: 1.35, wert: 1, respawn: 25, abGeb: 1.4, abMensch: 2.2, abParker: 2.0, abPassage: 2.5, abStart: 6, raster: 2, freiParker: 2.0 };
// sicht 1,15 m [A][T t1011u 29.11.2026]: nur Zeichnung, Platzierungsradius bleibt 0,32 m (Kandidaten und 200-Seed-Lagen unverändert).
// Standardzoom = Zoom-Stand 1,55 auf 390×844 (Basis 8,125 px/m, z = 12,59 px/m) → Durchmesser 29,0 px (Richtwert ≥ 18–22 px, bewusst darüber: „viel größer“, ohne Suchen erkennbar).
// Fahrzoom ≈ 1,0 (typisch 40 km/h): 18,7 px. Vmax-Zoom 0,82: 15,3 px. Bisher 0,32 m → 8,1 px (Stand) / 5,2 px (Basis), im Kurzbeleg „ca. 6 px“.
// sammeln 1,35 m [A]: Aufnahme, wenn der Rollermittelpunkt die sichtbare Scheibe erreicht (sicht 1,15 + 0,20 m). Bisher 0,95 m bei 0,32-m-Scheibe; bei der neuen Größe würde 0,95 m erst deutlich innerhalb der Scheibe sammeln.
const FAHR_KLASSEN = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service']);
let muenzen = [], muenzeKand = [];
spiel.geld = 0; spiel.gesammelt = 0; spiel.zeit = 0; spiel.muenzen = muenzen; spiel.muenzeRegeln = MUENZE;

function fahrbahnHalbe(s) { return s.n === corsoN ? Math.max(.8, (s.b - 1.2) / 2) : s.b / 2; } // Corso: nur dunkler Asphalt, nicht der 0,6-m-Gehwegstreifen innerhalb der OSM-Breite
function aufFahrbahn(x, y, rad) {
  const r = rad || 0;
  for (const i of ausGitter(gitterStr, x - 8, y - 8, x + 8, y + 8)) { const s = str[i]; if (!FAHR_KLASSEN.has(s.c) || s.d) continue;
    for (let k = 0; k < s.p.length - 2; k += 2) if (abstandSeg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3])[0] < fahrbahnHalbe(s) - r) return s; }
  return null;
}
function abstandGeb(x, y) {
  let best = 99;
  for (const i of ausGitter(gitterGeb, x - 6, y - 6, x + 6, y + 6)) { const b = geb[i]; if (x < b.bb[0] - 6 || x > b.bb[2] + 6 || y < b.bb[1] - 6 || y > b.bb[3] + 6) continue;
    for (const p of (b.kr || [b.p])) { if (punktInPoly(x, y, p)) return 0; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const d = abstandSeg(x, y, p[k], p[k + 1], p[j], p[j + 1])[0]; if (d < best) best = d; } } }
  return best;
}
function inPassageNah(x, y, extra) {
  const z = extra || 0;
  for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + z) return true;
  return false;
}
function inParkerFlache(x, y, extra) {
  const r = extra || 0;
  for (const i of ausGitter(gitterPark, x - 4, y - 4, x + 4, y + 4)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, x, y, 1.95, .85); if (innen || Math.hypot(x - qx, y - qy) < r) return true; }
  return false;
}
function inPersonenFlache(x, y, extra) { const r = 1.05 + (extra || 0); for (const m of menschen) if (Math.hypot(m.x - x, m.y - y) < r) return true; return false; }
function aufDach(x, y) { const id = spiel.inGebRoh(x, y); return !!(id && !inPassage(x, y)); }
function muenzePlatzFrei(x, y) {
  if (!imKern(x, y) || aufDach(x, y) || inPassageNah(x, y, MUENZE.abPassage)) return false;
  if (!aufFahrbahn(x, y, MUENZE.radius)) return false;
  if (abstandGeb(x, y) < MUENZE.abGeb) return false;
  if (inPersonenFlache(x, y, MUENZE.abMensch - 1.05)) return false;
  if (inParkerFlache(x, y, MUENZE.abParker)) return false;
  return true;
}
let gitterKante = null, gitterKanteZ = 8;
function kanteGitterBauen() {
  const G = D.graph, Z = gitterKanteZ, zell = new Map();
  const set = (ix, iy, i) => { const k = ix + ',' + iy; const a = zell.get(k); if (a) { if (a[a.length - 1] !== i) a.push(i); } else zell.set(k, [i]); };
  for (let i = 0; i < G.kanten.length; i++) {
    if (V5.kante_im_kern && !V5.kante_im_kern[i]) continue; const p = G.kanten[i].p;
    for (let k = 0; k < p.length - 2; k += 2) {
      const ax = p[k], ay = p[k + 1], bx = p[k + 2], by = p[k + 3];
      const x0 = Math.floor(Math.min(ax, bx) / Z) - 1, x1 = Math.floor(Math.max(ax, bx) / Z) + 1;
      const y0 = Math.floor(Math.min(ay, by) / Z) - 1, y1 = Math.floor(Math.max(ay, by) / Z) + 1;
      for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) set(ix, iy, i);
    }
  }
  gitterKante = zell;
}
function kanteAn(x, y) {
  if (!gitterKante) kanteGitterBauen();
  const G = D.graph, Z = gitterKanteZ, ix = Math.floor(x / Z), iy = Math.floor(y / Z);
  const cand = gitterKante.get(ix + ',' + iy); if (!cand) return -1;
  let best = 1.6, ei = -1;
  for (const i of cand) { const p = G.kanten[i].p;
    for (let k = 0; k < p.length - 2; k += 2) { const d = abstandSeg(x, y, p[k], p[k + 1], p[k + 2], p[k + 3])[0]; if (d < best) { best = d; ei = i; } } }
  return ei;
}
function kantenVomStart(gesperrt) {
  const G = D.graph;
  if (!nachbarnKern) { nachbarnKern = G.knoten.map(() => []); G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i]) { nachbarnKern[e.a].push([e.b, i]); nachbarnKern[e.b].push([e.a, i]); } }); }
  const gesehen = new Uint8Array(G.knoten.length), st = [V5.startknoten]; if (V5.startknoten >= 0) gesehen[V5.startknoten] = 1;
  while (st.length) { const u = st.pop(); for (const [v, i] of nachbarnKern[u]) if (!gesehen[v] && !gesperrt.has(i)) { gesehen[v] = 1; st.push(v); } }
  const ok = new Uint8Array(G.kanten.length);
  G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i] && !gesperrt.has(i) && (gesehen[e.a] || gesehen[e.b])) ok[i] = 1; });
  return ok;
}
function muenzenKandBauen() {
  muenzeKand = [];
  for (const s of str) {
    if (!FAHR_KLASSEN.has(s.c) || s.d) continue;
    for (let k = 0; k < s.p.length - 2; k += 2) {
      const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay); if (L < .5) continue;
      const n = Math.max(1, Math.round(L / MUENZE.raster));
      for (let j = 0; j <= n; j++) {
        const f = j / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
        if (!imKern(x, y) || inPassageNah(x, y, MUENZE.abPassage) || aufDach(x, y)) continue;
        if (!aufFahrbahn(x, y, MUENZE.radius) || abstandGeb(x, y) < MUENZE.abGeb) continue;
        const e = kanteAn(x, y); if (e < 0) continue;
        muenzeKand.push({ x: +x.toFixed(2), y: +y.toFixed(2), e });
      }
    }
  }
  // doppelte Gitterpunkte (Knoten) zusammenziehen
  const gesehen = new Set(), roh = muenzeKand; muenzeKand = [];
  for (const q of roh) { const k = Math.round(q.x * 2) + ',' + Math.round(q.y * 2); if (gesehen.has(k)) continue; gesehen.add(k); muenzeKand.push(q); }
  spiel.muenzeKandN = muenzeKand.length;
  fahrGitterBauen();
}
let fahrG = null;
function fahrGitterBauen() {
  const Z = .5, bb = kernBB, x0 = bb[0] - 2, y0 = bb[1] - 2, x1 = bb[2] + 2, y1 = bb[3] + 2;
  const nx = Math.ceil((x1 - x0) / Z) + 1, ny = Math.ceil((y1 - y0) / Z) + 1, basis = new Uint8Array(nx * ny);
  const malen = (s, halb) => {
    const halb2 = halb * halb;
    for (let k = 0; k < s.p.length - 2; k += 2) {
      const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, n = Math.ceil(L / (Z * .5));
      const r = Math.ceil((halb + .15) / Z);
      for (let j = 0; j <= n; j++) {
        const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n;
        const ix = Math.floor((x - x0) / Z), iy = Math.floor((y - y0) / Z);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const jx = ix + dx, jy = iy + dy; if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
          const xx = x0 + (jx + .5) * Z, yy = y0 + (jy + .5) * Z, ddx = xx - x, ddy = yy - y;
          if (ddx * ddx + ddy * ddy <= halb2) basis[jy * nx + jx] = 1;
        }
      }
    }
  };
  for (const s of str) { if (s.d) malen(s, s.b / 2 + .6); else if (FAHR_KLASSEN.has(s.c)) malen(s, fahrbahnHalbe(s)); }
  // imKern erst hier (nicht in jedem Stempel), Ergebnis identisch
  for (let i = 0; i < basis.length; i++) if (basis[i]) {
    const xx = x0 + ((i % nx) + .5) * Z, yy = y0 + (Math.floor(i / nx) + .5) * Z;
    if (!imKern(xx, yy) || (spiel.inGebRoh(xx, yy) && !inPassage(xx, yy)) || abstandGeb(xx, yy) < .55) basis[i] = 0;
  }
  fahrG = { x0, y0, z: Z, nx, ny, basis };
  spiel.fahrGitterZellen = basis.reduce((a, v) => a + v, 0);
}
function fahrFlut() {
  const g = fahrG, Z = g.z, nx = g.nx, ny = g.ny, mask = g.basis.slice();
  for (const o of parker) {
    const c = Math.cos(o.k), s = Math.sin(o.k), hl = 1.95 + .6, hb = .85 + .6;
    const xs = [], ys = [];
    for (const [a, b] of [[-hl, -hb], [hl, -hb], [hl, hb], [-hl, hb]]) { xs.push(o.x + c * a - s * b); ys.push(o.y + s * a + c * b); }
    const ix0 = Math.floor((Math.min(...xs) - g.x0) / Z), ix1 = Math.floor((Math.max(...xs) - g.x0) / Z);
    const iy0 = Math.floor((Math.min(...ys) - g.y0) / Z), iy1 = Math.floor((Math.max(...ys) - g.y0) / Z);
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) continue;
      const xx = g.x0 + (ix + .5) * Z, yy = g.y0 + (iy + .5) * Z, dx = xx - o.x, dy = yy - o.y, u = dx * c + dy * s, v = -dx * s + dy * c;
      if (Math.abs(u) <= hl && Math.abs(v) <= hb) mask[iy * nx + ix] = 0;
    }
  }
  const gesehen = new Uint8Array(mask.length), st = [];
  const zi = (x, y) => { const ix = Math.floor((x - g.x0) / Z), iy = Math.floor((y - g.y0) / Z); if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) return -1; return iy * nx + ix; };
  let z0 = zi(D.start[0], D.start[1]);
  if (z0 < 0 || !mask[z0]) {
    let best = -1, bd = 1e9; const r = Math.ceil(4 / Z), ix = Math.floor((D.start[0] - g.x0) / Z), iy = Math.floor((D.start[1] - g.y0) / Z);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const z = (iy + dy) * nx + (ix + dx); if (z < 0 || z >= mask.length || !mask[z]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = z; } }
    z0 = best;
  }
  if (z0 >= 0) { gesehen[z0] = 1; st.push(z0); }
  while (st.length) {
    const u = st.pop(), iy = Math.floor(u / nx), ix = u - iy * nx;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const jx = ix + dx, jy = iy + dy; if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
      const v = jy * nx + jx; if (!mask[v] || gesehen[v]) continue; gesehen[v] = 1; st.push(v);
    }
  }
  return gesehen;
}
function fahrErreicht(gesehen, x, y) {
  const g = fahrG, Z = g.z, r = Math.ceil(2 / Z), ix = Math.floor((x - g.x0) / Z), iy = Math.floor((y - g.y0) / Z);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const z = (iy + dy) * g.nx + (ix + dx); if (z < 0 || z >= gesehen.length) continue;
    if (gesehen[z] && (dx * dx + dy * dy) * Z * Z <= 4.01) return true;
  }
  return false;
}
function muenzenVerteilen() {
  // Eigener Strom: darf zufall() nicht verbrauchen, sonst ändern sich die KI-Fahrzeuge in autosStart().
  let s = ((spiel.seed >>> 0) ^ 0x9E3779B9) >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gesperrt = new Set(); for (const o of parker) if (o.gasse && o.kante != null) gesperrt.add(o.kante);
  const kantenOk = kantenVomStart(gesperrt);
  const gesehen = fahrFlut();
  const frei = [];
  for (const q of muenzeKand) { if (q.e >= 0 && !kantenOk[q.e]) continue; if (!muenzePlatzFrei(q.x, q.y)) continue; if (!fahrErreicht(gesehen, q.x, q.y)) continue; if (Math.hypot(q.x - D.start[0], q.y - D.start[1]) < MUENZE.abStart) continue; frei.push(q); }
  const distStart = (q) => Math.hypot(q.x - D.start[0], q.y - D.start[1]);
  const wahl = [];
  // Eine Münze in 8–35 m auf der Startstraße, damit die erste Fahrt eine Münze zeigt [A]; der Rest kommt aus dem gemischten Topf.
  const nah = frei.filter((q) => { const d = distStart(q); return d >= 8 && d <= 35; }).sort((a, b) => distStart(a) - distStart(b));
  if (nah.length) wahl.push(nah[0]);
  const idx = frei.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; }
  for (const i of idx) { const q = frei[i]; if (wahl.some((w) => Math.hypot(w.x - q.x, w.y - q.y) < MUENZE.abstand)) continue; wahl.push(q); if (wahl.length >= MUENZE.anzahl) break; }
  muenzen = wahl.map((q, i) => ({ x: q.x, y: q.y, e: q.e, wert: MUENZE.wert, da: true, tot: 0, ph: rnd() * 6, id: i }));
  spiel.muenzen = muenzen; spiel.muenzeFreiN = frei.length;
}
function geldSetzen(n) { spiel.geld = n; const eu = $('euro'), el = $('geld'); if (eu) eu.textContent = String(n); if (el) el.setAttribute('data-wert', String(n)); }
function muenzenNeustart() { spiel.zeit = 0; spiel.gesammelt = 0; geldSetzen(0); }
function muenzeKlang() {
  if (!AC || !ton.an) return;
  try {
    const t0 = AC.currentTime, freqs = [1318.5, 1760]; // E6, A6: kurz, hoch, klar gegen Motor A und B [A]
    for (let i = 0; i < freqs.length; i++) {
      const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * .07;
      o.type = 'triangle'; o.frequency.value = freqs[i];
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .15);
    }
  } catch (e) { /* Klang darf das Spiel nicht anhalten */ }
}
function muenzenTick(dt) {
  spiel.zeit = (spiel.zeit || 0) + dt;
  for (const m of muenzen) {
    if (m.da) {
      if (Math.hypot(R.x - m.x, R.y - m.y) < MUENZE.sammeln) {
        m.da = false; m.tot = MUENZE.respawn; geldSetzen(spiel.geld + m.wert); spiel.gesammelt = (spiel.gesammelt || 0) + 1; muenzeKlang();
      }
    } else {
      m.tot -= dt;
      if (m.tot <= 0) { if (Math.hypot(R.x - m.x, R.y - m.y) < MUENZE.sammeln + 1.5) m.tot = .25; else m.da = true; }
    }
  }
}
function zeichneMuenze(m) {
  const t = spiel.zeit || 0, ph = m.ph || 0;
  const puls = 1 + Math.sin(t * 3.1 + ph) * 0.05;          // dezentes Pulsieren ±5 %
  const funk = 0.55 + 0.45 * Math.max(0, Math.sin(t * 5.6 + ph * 1.8));
  const r = MUENZE.sicht * puls;
  ctx.save(); ctx.translate(m.x, m.y);
  ctx.fillStyle = 'rgba(16,10,6,.48)'; ctx.beginPath(); ctx.ellipse(r * .22, r * .28, r * .92, r * .58, .15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#2a1a08'; ctx.fill();           // dunkler Rand, Kontrast gegen Beige/Asphalt/Dach
  ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, 7);
  const krop = ctx.createRadialGradient(-r * .22, -r * .25, r * .05, 0, 0, r);
  krop.addColorStop(0, '#ffe47a'); krop.addColorStop(.45, '#e8b42a'); krop.addColorStop(1, '#c48418');
  ctx.fillStyle = krop; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * .58, 0, 7); ctx.strokeStyle = '#8a5810'; ctx.lineWidth = r * .07; ctx.stroke();
  ctx.fillStyle = 'rgba(255,248,220,' + (0.55 + 0.4 * funk).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(-r * .28, -r * .30, r * .26, r * .16, -.55, 0, 7); ctx.fill();
  if (funk > 0.75) { ctx.fillStyle = '#fffef6'; ctx.beginPath(); ctx.arc(r * .20, -r * .16, r * .055, 0, 7); ctx.fill(); }
  ctx.restore();
}
spiel.aufFahrbahn = (x, y, r) => !!aufFahrbahn(x, y, r); spiel.muenzePlatzFrei = (x, y) => muenzePlatzFrei(x, y);
spiel.fahrbahnHalbe = (s) => fahrbahnHalbe(s); spiel.abstandGeb = (x, y) => abstandGeb(x, y);

const eingabe = { tasten: new Set(), stickX: 0, stickY: 0, stickAn: false };
const wrap = (w) => { while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return w; };
// V3: Einspurmodell (Fahrradmodell) wie bei einem echten Roller. Der Kurs dreht sich nur, wenn der Roller rollt:
// Gierrate = v · tan(Lenkwinkel) / Radstand. Der Lenkwinkel am Vorderrad ist sichtbar und folgt mit begrenzter Lenkgeschwindigkeit.
// Großer Lenkeinschlag bei wenig Tempo, bei hohem Tempo begrenzt durch eine (spielerisch hohe) Querbeschleunigung [A].
const VMAX_STRASSE = 16.5;       // m/s ≈ 59 km/h Höchsttempo auf Straßen (V4, t937u „etwas schneller“; V3 13,5) [A]
spiel.vmax = VMAX_STRASSE;
const RADSTAND = 1.3;            // m, typischer 125er-Roller ca. 1,3 m [A]
const LENK_MAX = 0.80;           // rad (≈46°) Einschlag bei Schritttempo [A]; Wendekreis Mitte ≈ 2·1,3/tan(0,8) ≈ 2,5 m
const QUER_MAX = 20;             // m/s² Grenze der Querbeschleunigung (arcade) [A]
const LENK_SCHRITT = 1.05;       // rad (≈60°) nur im Schritttempo < 1,6 m/s: Wenden mit den Füßen nachhelfen, wie Fahrer es in Gassen tun [A]
const LENK_RATE = 4.5;           // rad/s, wie schnell der Lenker einschlägt [A]
function lenkGrenze(v) { v = Math.abs(v); const max = v < 1.6 ? LENK_SCHRITT : v < 2.6 ? LENK_SCHRITT + (LENK_MAX - LENK_SCHRITT) * (v - 1.6) : LENK_MAX; return Math.min(max, Math.atan(RADSTAND * QUER_MAX / Math.max(.01, v * v))); }
spiel.lenkGrenze = lenkGrenze;
// V2 (R6): Touch nur per Stick. Stick-Richtung = Fahrtrichtung (Bildschirm = Karte, Norden oben), Ausschlag = Tempo, loslassen = zügig ausrollen [A].
// Tastatur (Desktop) bleibt klassisch: Pfeil hoch/W Gas, runter/S Bremse bzw. rückwärts, links/rechts lenken, Leertaste Bremse.
function physik(dt) {
  const k = eingabe.tasten; R.stickDiff = null;
  const fx0 = Math.cos(R.kurs), fy0 = Math.sin(R.kurs);
  let vf = R.vx * fx0 + R.vy * fy0; let vl = -R.vx * fy0 + R.vy * fx0;
  strasseAktualisieren();
  const vmax = R.aufStrasse ? VMAX_STRASSE : 7;   // V4: ~59 km/h auf Straßen (V3: 13,5 m/s ≈ 49 km/h), ~25 km/h abseits
  const m = Math.min(1, Math.hypot(eingabe.stickX, eingabe.stickY));
  const tastatur = k.size > 0;
  const grenze = lenkGrenze(vf);
  let deltaSoll = 0;
  if (!tastatur && eingabe.stickAn && m > .18) {
    const ziel = Math.atan2(eingabe.stickY, eingabe.stickX), diff = wrap(ziel - R.kurs);
    deltaSoll = Math.max(-grenze, Math.min(grenze, diff * 1.8));               // Lenker zeigt Richtung Stick, bis zum Anschlag
    const ausschlag = (m - .18) / .82;
    let vZiel = ausschlag * vmax * (Math.abs(diff) > 1.9 ? .25 : 1 - .45 * Math.abs(diff) / 1.9);
    if (Math.abs(diff) > 1.2) vZiel = Math.min(vZiel, 3.2);                     // zum Wenden abbremsen wie ein Fahrer (~11 km/h) [A]
    if (Math.abs(diff) > 2.2) vZiel = Math.min(vZiel, 1.5);                     // Kehrtwende: Schritttempo, voller Einschlag (~5 km/h) [A]
    R.wendet = Math.abs(diff) > .9; R.stickDiff = diff;
    if (vf < vZiel) vf += (vf < 4 ? 7 : vf < 13.5 ? 4.6 : 3.2) * dt; else vf -= Math.min(vf - vZiel, 9 * dt);
    R.lenk = Math.max(-1, Math.min(1, diff * 2));
  } else if (tastatur) {
    R.wendet = false;
    const gas = k.has('up') ? 1 : 0, bremse = k.has('down') || k.has('brake') ? 1 : 0;
    const lenkSoll = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    R.lenk += (lenkSoll - R.lenk) * Math.min(1, dt * 10);
    if (gas > 0 && vf >= -0.3) vf += gas * (vf < 4 ? 6.5 : vf < 13.5 ? 4.2 : 3.0) * (vf < vmax ? 1 : -0.6) * dt;
    if (bremse > 0) { if (vf > 0.3) vf -= bremse * 13 * dt; else if (vf > -3 && !k.has('brake')) vf -= 2.5 * dt; }
    if (gas > 0 && vf < -0.3) vf += 10 * dt;
    deltaSoll = grenze * R.lenk;
  } else { // nichts gedrückt: zügig ausrollen, Lenker geht langsam zurück
    R.wendet = false;
    R.lenk *= Math.max(0, 1 - dt * 8);
    deltaSoll = R.delta * Math.max(0, 1 - dt * 3);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), 4.5 * dt);
  }
  R.delta += Math.max(-LENK_RATE * dt, Math.min(LENK_RATE * dt, deltaSoll - R.delta));
  R.delta = Math.max(-LENK_SCHRITT, Math.min(LENK_SCHRITT, R.delta));
  vf -= vf * (R.aufStrasse ? 0.12 : 0.9) * dt + Math.sign(vf) * Math.min(Math.abs(vf), (R.aufStrasse ? 0.35 : 1.2) * dt);
  R.kurs += vf * Math.tan(R.delta) / RADSTAND * dt;  // Einspurmodell: Drehung um das Hinterrad
  vl -= vl * Math.min(1, 9 * dt);                  // Seitenhaftung, leichtes Driften
  const nx = Math.cos(R.kurs), ny = Math.sin(R.kurs);
  R.vx = nx * vf - ny * vl; R.vy = ny * vf + nx * vl;
  R.vorX = R.x; R.vorY = R.y; R.x += R.vx * dt; R.y += R.vy * dt;
  kollision(dt); R.v = R.vx * Math.cos(R.kurs) + R.vy * Math.sin(R.kurs);
  muenzenTick(dt);
}
function inPassage(x, y) { for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + .8) return true; return false; }
// V2 (R1): Wand-Gleiten. Nur der Anteil in die Wand wird entfernt (kaum Abprall), der Anteil entlang der Wand bleibt fast ganz erhalten;
// der Roller dreht sich dabei sanft in die Wandrichtung. Kollisionsumriss = OSM-Umriss vereinfacht (0,5 m), Radius 0,6 m [A].
function kollision(dt = 1 / 60) {
  let getroffen = false, wandNx = 0, wandNy = 0; hindNx = 0; hindNy = 0;
  R.x = Math.max(2, Math.min(W - 2, R.x)); R.y = Math.max(2, Math.min(H - 2, R.y));
  // V6.1 Korr. 16:16 (Gassenwende Vicolo Vivani): Kehrtwende in einer engen Gasse. Mit dem längeren Kollisionskörper reicht der Wendekreis in einer
  // etwa 3 m schmalen Gasse nicht mehr; ein Fahrer schiebt dann mit den Füßen und dreht den Roller auf der Stelle (Reichweite des Körpers 1,25 m < 1,5 m).
  // Nur bei gewollter Kehrtwende (Stick > 1,2 rad vom Kurs), Schritttempo und Wandkontakt in den letzten 0,35 s; im Freien (ohne Kontakt) wirkt es nicht.
  // Die Drehung geschieht VOR der Hauskollision dieses Schritts, damit der gedrehte Körper wie jede andere Lage aus dem Haus geschoben bzw. zurückgenommen wird.
  if (R.wendet && R.stickDiff != null && Math.abs(R.stickDiff) > 1.2 && R.kontaktAlter < .35 && Math.hypot(R.vx, R.vy) < 1.8) R.kurs += Math.sign(R.stickDiff) * Math.min(Math.abs(R.stickDiff), 2.4 * dt);
  // V6.1 Korr. 13:49: kein Abschalten der Hauskollision mehr im Umkreis b/2+0,8 m um Durchgänge; die Röhre ist aus dem Kollisionsumriss ausgeschnitten
  for (let iter = 0; iter < 4; iter++) {
    // V6.1 Korr. 13:49: Hauskollision mit drei Kreisen entlang der Rollergrafik (Mitte 0,6 m wie bisher; Vorderteil +0,75 m/0,5 m bis zur Nase 1,25 m;
    // Heck -0,55 m/0,5 m bis zum Hinterrad -1,05 m). Vorher nur der Mittelkreis: die Nase ragte bis 0,64 m über den Dachrand.
    let beste = null; const c0 = Math.cos(R.kurs), s0 = Math.sin(R.kurs);
    for (const [ku, kr] of ROLLER_KREISE) { const cx = R.x + c0 * ku, cy = R.y + s0 * ku; let bk = null;
      for (const i of ausGitter(gitterGeb, cx - 2, cy - 2, cx + 2, cy + 2)) {
        const b = geb[i]; if (cx < b.bb[0] - 2 || cx > b.bb[2] + 2 || cy < b.bb[1] - 2 || cy > b.bb[3] + 2) continue;
        for (const p of b.kr) { const innen = punktInPoly(cx, cy, p);
        for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(cx, cy, p[k], p[k + 1], p[j], p[j + 1]);
          if ((innen || d < kr) && (!bk || (innen && !bk.innen) || (innen === bk.innen && d < bk.d))) bk = { d, qx, qy, innen, cx, cy, kr }; } }
      }
      if (bk) { bk.tief = bk.innen ? bk.d + kr : kr - bk.d; if (!beste || bk.tief > beste.tief) beste = bk; } }
    if (!beste) break;
    getroffen = true;
    let nx = beste.cx - beste.qx, ny = beste.cy - beste.qy; let l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
    if (beste.innen) { nx = -nx; ny = -ny; }
    const tief = beste.tief;
    R.x += nx * (tief + 0.005); R.y += ny * (tief + 0.005);
    const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; R.vx *= .995; R.vy *= .995; }
    wandNx += nx; wandNy += ny;
    if (iter === 3 && R.vorX !== undefined) { // V6.1 Korr. 13:49: in einer engen Kerbe nach 4 Durchläufen noch im Haus -> Schritt zurücknehmen (nie aufs Dach)
      const c1 = Math.cos(R.kurs), s1 = Math.sin(R.kurs); let rest = false;
      for (const [ku, kr] of ROLLER_KREISE) { const cx = R.x + c1 * ku, cy = R.y + s1 * ku; for (const i of ausGitter(gitterGeb, cx - 1, cy - 1, cx + 1, cy + 1)) { for (const p of geb[i].kr) { if (punktInPoly(cx, cy, p)) { rest = true; break; } let m = 1e9; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; m = Math.min(m, abstandSeg(cx, cy, p[k], p[k + 1], p[j], p[j + 1])[0]); } if (m < kr - .1) { rest = true; break; } } if (rest) break; } if (rest) break; }
      if (rest) { R.x = R.vorX; R.y = R.vorY; R.vx *= .2; R.vy *= .2; }
    }
  }
  for (const a of autos) { if (a.typ !== 'roller') { if (Math.abs(R.x - a.x) > 3 || Math.abs(R.y - a.y) > 3) continue; const [qx, qy, innen] = rechteckPunkt({ x: a.x, y: a.y, k: a.kurs }, R.x, R.y, 1.95, .85); let nx = R.x - qx, ny = R.y - qy, d = Math.hypot(nx, ny); if (!(innen || d < ROLLER_R)) continue;
      if (innen || d < 1e-6) { const c = Math.cos(a.kurs + Math.PI / 2), s2 = Math.sin(a.kurs + Math.PI / 2); const sg = ((R.x - a.x) * c + (R.y - a.y) * s2) >= 0 ? 1 : -1; nx = c * sg; ny = s2 * sg; d = 0; } else { nx /= d; ny /= d; }
      const tief = innen ? ROLLER_R + .85 : ROLLER_R - d; R.x += nx * (tief + .005); R.y += ny * (tief + .005); const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.3 * nx; R.vy -= vn * 1.3 * ny; } hindNx += nx; hindNy += ny; getroffen = true; continue; }
    const dx = R.x - a.x, dy = R.y - a.y, d = Math.hypot(dx, dy), rk = 1.0; if (d < rk) { const nx = dx / (d || 1), ny = dy / (d || 1); R.x = a.x + nx * rk; R.y = a.y + ny * rk; const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.3 * nx; R.vy -= vn * 1.3 * ny; } hindNx += nx; hindNy += ny; getroffen = true; } }
  if (hindernisKollision()) getroffen = true;
  // V6.1 Korr. 13:49: Anlegen auch an Personen, Parker, KI-Autos und Rand (vorher nur an Häusern; frontal an einer Person/einem Parker blieb der Roller kleben)
  wandNx += hindNx; wandNy += hindNy;
  if (getroffen && !R.wendet && !(R.klemm > .35)) { // Kurs sanft an die Wand anlegen (V6.1 Korr.: nicht während des Freikommens aus einer Ecke) (gleiten statt stehen bleiben); V3: nicht während einer gewollten Wende
    const v = Math.hypot(R.vx, R.vy);
    if (v > .8) { const vk = Math.atan2(R.vy, R.vx); const d = wrap(vk - R.kurs); if (Math.abs(d) < 1.75) R.kurs += d * Math.min(1, dt * 10); }
    else { const l = Math.hypot(wandNx, wandNy) || 1; const wegKurs = Math.atan2(wandNy / l, wandNx / l); const tan1 = wegKurs + Math.PI / 2, tan2 = wegKurs - Math.PI / 2; const ziel = Math.abs(wrap(tan1 - R.kurs)) < Math.abs(wrap(tan2 - R.kurs)) ? tan1 : tan2; const d = wrap(ziel - R.kurs); if (Math.abs(wrap(wegKurs - R.kurs)) > Math.PI / 2) R.kurs += d * Math.min(1, dt * 6); }
  }
  // V6.1 Korr. 13:49: Freikommen aus einer Ecke (Auto + Hauswand, Person + Wand): steht der Roller mit Gas > 0,35 s an einem Hindernis fest
  // (< 0,5 m/s, Kontakt in den letzten 0,3 s), dreht er sich wie ein Fahrer, der mit den Füßen nachhilft, aus der Ecke heraus (Richtung der Stoßnormalen, 3 rad/s),
  // bis er nicht mehr in das Hindernis zeigt. Ohne Festhängen wirkt das nicht (Fahrgefühl sonst unverändert).
  { const gasAn = eingabe.tasten.has('up') || (eingabe.stickAn && Math.hypot(eingabe.stickX, eingabe.stickY) > .3);
    R.kontaktAlter = getroffen ? 0 : (R.kontaktAlter ?? 9) + dt; if (getroffen) { const l0 = Math.hypot(wandNx, wandNy) || 1; R.klemmNx = (R.klemmNx || 0) * .9 + wandNx / l0; R.klemmNy = (R.klemmNy || 0) * .9 + wandNy / l0; } else if (R.kontaktAlter > .3) { R.klemmNx = R.klemmNy = 0; } // Normalen über die letzten Stöße mitteln (in einer Ecke wechseln Wand und Auto ab)
    // V6.1 Korr. 13:49 (Rest Parker Seed 163): Festhängen auch an der TATSÄCHLICHEN Lage messen – in einer Ecke pendelt der Roller nach den
    // Stößen mit über 0,5 m/s hin und her, kommt aber nicht vom Fleck. Anker: bleibt er mit Gas und Kontakt 0,35 s innerhalb 0,3 m, hängt er fest.
    if (R.kontaktAlter < .3 && gasAn) { const A = R.klemmA; if (!A || Math.hypot(R.x - A[0], R.y - A[1]) > .3) { R.klemmA = [R.x, R.y]; R.klemmAt = 0; } else R.klemmAt += dt; } else { R.klemmA = null; R.klemmAt = 0; }
    if (R.kontaktAlter < .3 && gasAn && (Math.hypot(R.vx, R.vy) < .5 || R.klemmAt > .35)) R.klemm = Math.max((R.klemm || 0) + dt, R.klemmAt); else R.klemm = 0;
    if (R.klemm > .35) { const l = Math.hypot(R.klemmNx, R.klemmNy); if (l > 1e-6) { const d = wrap(Math.atan2(R.klemmNy, R.klemmNx) - R.kurs); if (Math.abs(d) > 1.2) R.kurs += Math.sign(d) * Math.min(Math.abs(d), 3.0 * dt); } } }
  if (getroffen) R.kontaktZeit = performance.now();
  if (getroffen) { if (!R.inKontakt && performance.now() - (R.letzterStoss || 0) > 400) { R.letzterStoss = performance.now(); spiel.kollisionen++; wackeln = Math.min(.6, Math.hypot(R.vx, R.vy) / 14); } R.inKontakt = true; } else R.inKontakt = false;
}
let strasseTick = 0;
function strasseAktualisieren() {
  if (strasseTick++ % 6) return;
  let best = 1e9, name = '', auf = false;
  for (const i of ausGitter(gitterStr, R.x - 8, R.y - 8, R.x + 8, R.y + 8)) { const t = str[i];
    for (let k = 0; k < t.p.length - 2; k += 2) { const d = abstandSeg(R.x, R.y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0]; if (d < t.b / 2 + 1.2) auf = true; if (d < best && t.name) { best = d; name = t.name; } } }
  for (const f of fl) if (f.t === 'platz' && R.x > f.bb[0] && R.x < f.bb[2] && R.y > f.bb[1] && R.y < f.bb[3] && punktInPoly(R.x, R.y, f.p)) { auf = true; if (f.name) { name = f.name; best = 0; } }
  if (!auf) for (const i of ausGitter(gitterGeb, R.x - 6, R.y - 6, R.x + 6, R.y + 6)) { const b = geb[i].bb; if (R.x > b[0] - 6 && R.x < b[2] + 6 && R.y > b[1] - 6 && R.y < b[3] + 6) { auf = true; break; } } // Gassen/Höfe im Ort zählen als befahrbar
  R.aufStrasse = auf; R.strasse = best < 12 ? name : '';
}

// ---------- KI-Autos (einfach, auf dem OSM-Straßengraph) ----------
const autos = []; let nachbarn = [];
const AUTOFARBEN = ['#c8463c', '#3a6fb5', '#e0c24a', '#e8e4da', '#3e8a5a', '#6b6f78', '#2b2b2f', '#d4793a'];
// V5 (t941u + Auswahlkarte 01:00 „auch fahrende Autos und Roller“): Fahrzeuge nur auf Kanten im Kern mit freier Breite >= 4,8 m
// (keine Gassen; werkzeuge/baue_v5.py), auf dem Corso dichter [A]. Spur rechts, Abstand halten, Stopp vor Spieler/Vorderfahrzeug/Hindernis,
// Wenden in Sackgassen und am Spielfeldrand (Kanten außerhalb fehlen im Netz), Wenden nach 8 s Blockade (nicht wegen des Spielers).
const VERKEHR = { corso: 10, sonst: 14, rollerAnteil: .35 };  // V6: +3 auf belebt, weil Corso und Viale Gramsci sich den Topf teilen [A]
function autosStart() {
  const G = D.graph; nachbarn = G.knoten.map(() => []); autos.length = 0;
  const ok = (i) => (V5.verkehr.length ? V5.verkehr[i] : (G.kanten[i].w >= 5 ? 1 : 0));
  G.kanten.forEach((e, i) => { let len = 0; for (let k = 0; k < e.p.length - 2; k += 2) len += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); e.len = len; e.ok = ok(i); if (e.ok && len > 0.5) { nachbarn[e.a].push(i); nachbarn[e.b].push(i); } });
  if (spiel.ohneVerkehr) return;
  const corso = G.kanten.map((e, i) => i).filter((i) => G.kanten[i].ok === 2 && G.kanten[i].len > 8);
  const rest = G.kanten.map((e, i) => i).filter((i) => G.kanten[i].ok === 1 && G.kanten[i].len > 15);
  const neu = (ki, corsoFz) => { const roller = zufall() < VERKEHR.rollerAnteil; const e = G.kanten[ki];
    autos.push({ e: ki, rueck: zufall() < .5, t: zufall() * e.len, v: 0, vmax: roller ? 7 + zufall() * 3 : (corsoFz ? 5 + zufall() * 2 : 6 + zufall() * 3), typ: roller ? 'roller' : 'auto', farbe: AUTOFARBEN[Math.floor(zufall() * AUTOFARBEN.length)], x: 0, y: 0, kurs: 0, blockSeit: 0, corso: corsoFz }); };
  for (let n = 0; n < VERKEHR.corso && corso.length; n++) neu(corso[Math.floor(zufall() * corso.length)], true);
  for (let n = 0; n < VERKEHR.sonst && rest.length; n++) neu(rest[Math.floor(zufall() * rest.length)], false);
  for (const a of autos) { autoPos(a); a.kurs = a.kursZiel; }
  // keine zwei Fahrzeuge übereinander beim Start
  for (let i = autos.length - 1; i >= 0; i--) for (let j = 0; j < i; j++) if (Math.hypot(autos[i].x - autos[j].x, autos[i].y - autos[j].y) < 6) { autos.splice(i, 1); break; }
}
function autoPos(a) {
  const e = D.graph.kanten[a.e]; const p = e.p; let s = a.rueck ? e.len - a.t : a.t;
  for (let k = 0; k < p.length - 2; k += 2) { const l = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); if (s <= l || k === p.length - 4) { const f = l ? Math.min(1, s / l) : 0; let dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1]; if (a.rueck) { dx = -dx; dy = -dy; } const kurs = Math.atan2(dy, dx); const versatz = V5.verkehr[a.e] === 2 ? (a.vs ?? .3) : Math.min(1.4, e.w / 4) * (a.typ === 'roller' ? 1.25 : 1); // Corso einspurig: mittig, nur beim Begegnen rechts [A]
      a.x = p[k] + (p[k + 2] - p[k]) * f - Math.sin(kurs) * -versatz; a.y = p[k + 1] + (p[k + 3] - p[k + 1]) * f + Math.cos(kurs) * -versatz; a.kursZiel = kurs;
      let dk = kurs - a.kurs; while (dk > Math.PI) dk -= 2 * Math.PI; while (dk < -Math.PI) dk += 2 * Math.PI; a.kurs += dk * .25; return; } s -= l; }
}
function autosBewegen(dt) {
  const G = D.graph;
  for (const a of autos) {
    const vor = a.typ === 'roller' ? 2.6 : 4.0, vorneX = a.x + Math.cos(a.kurs) * vor, vorneY = a.y + Math.sin(a.kurs) * vor;
    const spieler = Math.hypot(R.x - vorneX, R.y - vorneY) < 3.0 || Math.hypot(R.x - (a.x + Math.cos(a.kurs) * vor * 2), R.y - (a.y + Math.sin(a.kurs) * vor * 2)) < 2.4 && Math.abs(wrap(a.kurs - Math.atan2(R.y - a.y, R.x - a.x))) < .5;
    let blockiert = spieler;
    for (const b of autos) if (b !== a && Math.hypot(b.x - vorneX, b.y - vorneY) < (b.typ === 'roller' ? 1.8 : 2.6) && Math.abs(wrap(b.kurs - a.kurs)) < 2.2) blockiert = true;
    for (const i of ausGitter(gitterPark, vorneX - 2, vorneY - 2, vorneX + 2, vorneY + 2)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, vorneX, vorneY, 1.95, .85); if (innen || Math.hypot(qx - vorneX, qy - vorneY) < .9) blockiert = true; }
    // Corso (t947u, OSM ohne oneway): eine Spur. Gegenverkehr in < 18 m: beide rechts ran und langsam; zu eng -> das Fahrzeug mit höherer Nummer wartet [A]
    let ausweichen = false;
    if (V5.verkehr[a.e] === 2) for (const b of autos) { if (b === a) continue; const dx = b.x - a.x, dy = b.y - a.y, vorn = dx * Math.cos(a.kurs) + dy * Math.sin(a.kurs); if (vorn > 0 && vorn < 18 && Math.abs(wrap(b.kurs - a.kurs)) > 2.2 && Math.abs(-dx * Math.sin(a.kurs) + dy * Math.cos(a.kurs)) < 4) { ausweichen = true; if (vorn < 7 && Math.abs(-dx * Math.sin(a.kurs) + dy * Math.cos(a.kurs)) < (a.typ === 'roller' || b.typ === 'roller' ? 1.3 : 1.9) && autos.indexOf(a) > autos.indexOf(b)) blockiert = true; } }
    a.vs = (a.vs ?? .3) + ((ausweichen ? 1.05 : .3) - (a.vs ?? .3)) * Math.min(1, dt * 2.5);
    a.v += ((blockiert ? 0 : ausweichen ? Math.min(a.vmax, 2.5) : a.vmax) - a.v) * Math.min(1, dt * (blockiert ? 6 : 1.2));
    if (blockiert && !spieler) { a.blockSeit += dt; if (a.blockSeit > 8) { a.rueck = !a.rueck; a.t = Math.max(0, G.kanten[a.e].len - a.t); a.blockSeit = 0; spiel.verkehrWenden = (spiel.verkehrWenden || 0) + 1; } } else if (!blockiert) a.blockSeit = 0;
    a.t += a.v * dt; const e = G.kanten[a.e];
    if (a.t >= e.len) { const knoten = a.rueck ? e.a : e.b; let opts = nachbarn[knoten].filter((i) => i !== a.e); if (!opts.length) opts = [a.e];
      // Corso-Fahrzeuge bleiben bevorzugt auf dem Corso (Dichte) [A]
      let wahl = opts; if (a.corso) { const c = opts.filter((i) => G.kanten[i].ok === 2); if (c.length && Math.random() < .85) wahl = c; }
      const ni = wahl[Math.floor(Math.random() * wahl.length)]; const ne = G.kanten[ni]; a.e = ni; a.rueck = ne.b === knoten && ne.a !== knoten; a.t = 0; }
    autoPos(a);
  }
}

// ---------- Zeichnen ----------
let kam = { x: 0, y: 0, z: 3 }, wackeln = 0;
function groesse() {
  dpr = Math.min(window.devicePixelRatio || 1, OPT ? 2 : 2.5); vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const basis = Math.min(vw, vh) / KAMERA_SICHT_M;
  const neu = Math.min(12, Math.max(4, Math.round(basis * dpr * (OPT ? 1.0 : 1.1)))); // V6: ohne 1,1-Aufschlag, dpr höchstens 2
  if (neu !== kachelSkala) { kachelSkala = neu; kacheln.clear(); }
}
const ZOOM = { stand: 1.55, vmax: 0.82 };  // V6 [A]: näher als V5 (1,35/0,66), weniger Weitwinkel bei Tempo. Begründung in test/zoom_begruendung.md
// Portrait 390×844: zoomBasis 8,125 px/m → Stand z≈12,6 (Sicht 31×67 m), Vmax z≈6,66 (Sicht 59×127 m, Blick voraus ~63 m).
function zoomBasis() { return Math.min(vw, vh) / KAMERA_SICHT_M; }
function zeichne(dt) {
  const v = Math.hypot(R.vx, R.vy);
  // V6: dynamischer Zoom Stand 1,55 / Vmax 0,82, weich (Smoothstep, Kamera 1,5/s) [A]
  const zf = Math.min(1, v / VMAX_STRASSE), zSoll = zoomBasis() * (spiel.zoomHalt != null ? spiel.zoomHalt : (ZOOM.stand + (ZOOM.vmax - ZOOM.stand) * zf * zf * (3 - 2 * zf))); spiel.zoomFaktor = kam.z / zoomBasis();
  kam.z += (zSoll - kam.z) * Math.min(1, dt * 1.5);
  const vorX = R.x + R.vx * 1.1, vorY = R.y + R.vy * 1.1 + (document.body.classList.contains('touch') ? 0.08 * vh / kam.z : 0);
  kam.x += (vorX - kam.x) * Math.min(1, dt * 4); kam.y += (vorY - kam.y) * Math.min(1, dt * 4);
  let sx = 0, sy = 0; if (wackeln > .02) { sx = (Math.random() - .5) * wackeln * 6; sy = (Math.random() - .5) * wackeln * 6; wackeln *= Math.pow(.02, dt); }
  const z = kam.z * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1f1c1e'; ctx.fillRect(0, 0, cv.width, cv.height);
  const ox = kam.x - cv.width / 2 / z + sx / kam.z, oy = kam.y - cv.height / 2 / z + sy / kam.z;
  const km = kachelM(); const tx0 = Math.floor(ox / km), ty0 = Math.floor(oy / km), tx1 = Math.floor((ox + cv.width / z) / km), ty1 = Math.floor((oy + cv.height / z) / km);
  let neuGezeichnet = 0; ctx.imageSmoothingEnabled = true;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    let c = kachel(tx, ty);
    if (!c && neuGezeichnet < (OPT ? 1 : 3)) { c = kachelSofort(tx, ty); neuGezeichnet++; }
    const dx = (tx * km - ox) * z, dy = (ty * km - oy) * z, gr = km * z;
    if (c) ctx.drawImage(c, Math.floor(dx), Math.floor(dy), Math.ceil(gr) + 1, Math.ceil(gr) + 1); else { ctx.fillStyle = FARBE.feld; ctx.fillRect(dx, dy, gr + 1, gr + 1); }
  }
  // V6: nur im Stand eine Nachbar-Kachel vorwärmen (nicht während der Fahrt, sonst entstehen unnötige Hänger)
  if (OPT && neuGezeichnet < 1 && Math.hypot(R.vx, R.vy) < 0.3 && (spiel.frames % 10 === 0)) {
    const sx = Math.cos(R.kurs) >= 0 ? 1 : -1, sy = Math.sin(R.kurs) >= 0 ? 1 : -1;
    const cands = [[tx1 + (sx > 0 ? 1 : 0) - (sx < 0 ? 1 : 0), Math.round((ty0 + ty1) / 2)], [Math.round((tx0 + tx1) / 2), ty1 + (sy > 0 ? 1 : 0) - (sy < 0 ? 1 : 0)]];
    for (const [tx, ty] of cands) { if (!kacheln.has(tx + ',' + ty)) { kachelSofort(tx, ty); break; } }
  }
  // Wahrzeichen-Namen (Bildschirmschrift)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center';
  for (const w of wz) { const X = (w.c[0] - ox) * kam.z, Y = (w.c[1] - oy) * kam.z; if (X < -60 || X > vw + 60 || Y < -20 || Y > vh + 20) continue;
    const t = '✝ '.repeat(w.k === 'kirche' ? 1 : 0) + w.n; const b = ctx.measureText(t).width + 12;
    ctx.fillStyle = 'rgba(31,28,30,.72)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X - b / 2, Y - 9, b, 18, 9) : ctx.rect(X - b / 2, Y - 9, b, 18); ctx.fill(); ctx.fillStyle = '#f6e7bf'; ctx.fillText(t, X, Y + 4); }
  // V4: Orte aus der bestätigten Ortsliste (fiktiv dargestellt, ohne Firmenname): Roller-Werkstatt
  for (const o of (D.orte || [])) { const X = (o.c[0] - ox) * kam.z, Y = (o.c[1] - oy) * kam.z; if (X < -60 || X > vw + 60 || Y < -60 || Y > vh + 20) continue; zeichneOrt(o, X, Y); }
  // Fahrzeuge über den Namensschildern, damit der Roller nie verdeckt wird
  ctx.setTransform(z, 0, 0, z, -ox * z, -oy * z);
  for (const m of muenzen) if (m.da && m.x > ox - 3 && m.x < ox + cv.width / z + 3 && m.y > oy - 3 && m.y < oy + cv.height / z + 3) zeichneMuenze(m);
  for (const i of ausGitter(gitterPark, ox - 3, oy - 3, ox + cv.width / z + 3, oy + cv.height / z + 3)) zeichneParker(parker[i]);
  for (const m of menschen) if (m.x > ox - 3 && m.x < ox + cv.width / z + 3 && m.y > oy - 3 && m.y < oy + cv.height / z + 3) zeichneMensch(m);
  for (const a of autos) if (Math.abs(a.x - kam.x) < cv.width / z && Math.abs(a.y - kam.y) < cv.height / z) zeichneAuto(a);
  zeichneRoller();
}
function zeichneAuto(a) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.kurs);
  if (a.typ === 'roller') { // KI-Roller (generisch)
    ctx.fillStyle = 'rgba(15,10,8,.4)'; ctx.beginPath(); ctx.ellipse(.15, .2, .95, .38, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b1d'; ctx.fillRect(-.95, -.11, .45, .22); ctx.fillRect(.7, -.1, .4, .2);
    ctx.fillStyle = a.farbe; ctx.strokeStyle = '#141214'; ctx.lineWidth = .07; ctx.beginPath(); ctx.ellipse(0, 0, .9, .3, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = .09; ctx.beginPath(); ctx.moveTo(.62, -.4); ctx.lineTo(.62, .4); ctx.stroke();
    ctx.fillStyle = '#4a4f5a'; ctx.beginPath(); ctx.ellipse(-.2, 0, .3, .26, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2b2f'; ctx.beginPath(); ctx.arc(-.1, 0, .17, 0, 7); ctx.fill();
    ctx.restore(); return; }
  // V5b (t946u): Kleinwagen 3,9 x 1,7 m [A], Spiegel 1,9 m
  ctx.fillStyle = 'rgba(15,10,8,.45)'; ctx.fillRect(-1.8, -0.7, 3.95, 1.8);
  ctx.fillStyle = a.farbe; ctx.strokeStyle = '#141214'; ctx.lineWidth = .12; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-1.95, -.85, 3.9, 1.7, .45) : ctx.rect(-1.95, -.85, 3.9, 1.7); ctx.fill(); ctx.stroke();
  ctx.fillRect(.55, -.98, .16, .14); ctx.fillRect(.55, .84, .16, .14);
  ctx.fillStyle = '#25303a'; ctx.fillRect(.4, -.7, .68, 1.4); ctx.fillRect(-1.48, -.66, .44, 1.32);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-1.0, -.6, 1.4, 1.2);
  if (!a.geparkt) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(1.8, -.72, .15, .34); ctx.fillRect(1.8, .38, .15, .34); }
  ctx.restore();
}
function zeichneRoller() {
  ctx.save(); if (ton.aufheulen) { const z = performance.now() / 1000; ctx.fillStyle = 'rgba(200,196,188,.45)'; for (let i = 0; i < 4; i++) { const ph = (z * 2.5 + i / 4) % 1, ax = R.x - Math.cos(R.kurs) * (1.2 + ph * 1.6), ay = R.y - Math.sin(R.kurs) * (1.2 + ph * 1.6); ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(ax, ay, .3 + ph * .9, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.translate(R.x + (ton.aufheulen ? (Math.random() - .5) * .08 : 0), R.y + (ton.aufheulen ? (Math.random() - .5) * .08 : 0)); ctx.rotate(R.kurs);
  ctx.strokeStyle = 'rgba(255,248,220,' + (.55 + .3 * Math.sin(performance.now() / 180)).toFixed(2) + ')'; ctx.lineWidth = .16; ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, 7); ctx.stroke(); // Ring bleibt groß (Auffindbarkeit)
  ctx.scale(ROLLER_GRAFIK, ROLLER_GRAFIK);
  ctx.fillStyle = 'rgba(15,10,8,.45)'; ctx.beginPath(); ctx.ellipse(.25, .35, 1.05, .45, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b1b1d'; ctx.fillRect(-1.05, -.13, .5, .26);                                              // Hinterrad
  const dl = R.delta;                                                                                            // V3: Lenkwinkel sichtbar
  ctx.save(); ctx.translate(.78, 0); ctx.rotate(dl); ctx.fillStyle = '#1b1b1d'; ctx.fillRect(-.28, -.12, .56, .24); ctx.restore(); // Vorderrad unter der Verkleidung
  ctx.fillStyle = '#7fd6bd'; ctx.strokeStyle = '#132622'; ctx.lineWidth = .08;
  ctx.beginPath(); ctx.moveTo(1.0, 0); ctx.quadraticCurveTo(.85, -.34, .2, -.33); ctx.lineTo(-.85, -.3); ctx.quadraticCurveTo(-1.1, 0, -.85, .3); ctx.lineTo(.2, .33); ctx.quadraticCurveTo(.85, .34, 1.0, 0); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(1.0, 0); ctx.rotate(dl); ctx.fillStyle = '#1b1b1d'; ctx.strokeStyle = '#e8e2cc'; ctx.lineWidth = .04; ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(-.24, -.11, .48, .22, .08) : ctx.rect(-.24, -.11, .48, .22)); ctx.fill(); ctx.stroke(); ctx.restore(); // Vorderrad (lenkt sichtbar ein)
  ctx.save(); ctx.translate(.72, 0); ctx.rotate(dl); ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = .11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -.46); ctx.lineTo(0, .46); ctx.stroke(); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-.07, -.52, .14, .12); ctx.fillRect(-.07, .4, .14, .12); ctx.restore(); // Lenker dreht mit
  ctx.fillStyle = '#c84a3a'; ctx.beginPath(); ctx.ellipse(-.25, 0, .36, .3, 0, 0, 7); ctx.fill();           // Fahrer
  ctx.fillStyle = '#f4f1e6'; ctx.strokeStyle = '#222'; ctx.lineWidth = .06; ctx.beginPath(); ctx.arc(-.12, 0, .2, 0, 7); ctx.fill(); ctx.stroke(); // Helm
  ctx.save(); ctx.translate(.72, 0); ctx.rotate(dl); ctx.fillStyle = '#fff8c8'; ctx.beginPath(); ctx.arc(.3, 0, .08, 0, 7); ctx.fill(); ctx.restore(); // Scheinwerfer am Lenker
  ctx.restore();
}

// ---------- Eingabe ----------
const TASTEN = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake' };
window.addEventListener('keydown', (e) => { const t = TASTEN[e.code]; if (t) { eingabe.tasten.add(t); e.preventDefault(); } if (e.code === 'KeyR') neustart(); if (e.code === 'KeyM') $('mini').style.display = $('mini').style.display === 'none' ? '' : 'none'; });
window.addEventListener('keyup', (e) => { const t = TASTEN[e.code]; if (t) eingabe.tasten.delete(t); });
window.addEventListener('blur', () => { eingabe.tasten.clear(); eingabe.stickAn = false; eingabe.stickX = eingabe.stickY = 0; });
function touchAn() { document.body.classList.add('touch'); }
if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) touchAn();
window.addEventListener('touchstart', touchAn, { passive: true, once: true });
// Schwebender Stick: Daumen irgendwo im Stickfeld aufsetzen, dort erscheint der Stick
(function stick() {
  const zone = $('stickzone'), basis = $('stickbasis'), kn = $('stickknopf'); let id = null, mx = 0, my = 0;
  const radius = () => basis.getBoundingClientRect().width / 2 * .8;
  const setz = (e) => { let dx = e.clientX - mx, dy = e.clientY - my; const l = Math.hypot(dx, dy), max = radius(); if (l > max) { dx *= max / l; dy *= max / l; }
    kn.style.transform = `translate(${dx}px,${dy}px)`; eingabe.stickX = dx / max; eingabe.stickY = dy / max; eingabe.stickAn = true; if (l > 12) document.body.classList.add('gefahren'); };
  zone.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch (_) {}
    const zr = zone.getBoundingClientRect(), br = basis.getBoundingClientRect(); const r = br.width / 2;
    mx = Math.max(zr.left + r, Math.min(zr.right - r, e.clientX)); my = Math.max(zr.top + r, Math.min(zr.bottom - r, e.clientY));
    basis.style.left = (mx - zr.left - r) + 'px'; basis.style.top = (my - zr.top - r) + 'px'; basis.style.bottom = 'auto'; basis.style.right = 'auto'; basis.classList.add('an'); setz(e); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) setz(e); });
  const ende = (e) => { if (e.pointerId !== id) return; id = null; kn.style.transform = ''; eingabe.stickX = eingabe.stickY = 0; eingabe.stickAn = false; basis.classList.remove('an'); basis.style.left = basis.style.top = basis.style.bottom = basis.style.right = ''; };
  zone.addEventListener('pointerup', ende); zone.addEventListener('pointercancel', ende); zone.addEventListener('lostpointercapture', ende);
})();
$('neustart').addEventListener('click', () => neustart());
['gesturestart', 'contextmenu'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));


// ---------- Rollersound (Korrektur 6.1): 50-ccm-Zweitakt-Roller, selbst synthetisiert (keine Tondatei, keine fremde Aufnahme) ----------
// Entscheidung [T t971u, 28.11.2026 12:31, laut Alfreds Weitergabe]: Variante A ist der Standardton des eigenen Rollers, B bleibt für getunte Roller
// wählbar (?ton=b), Variante C und der V6-Ton sind entfernt. Der Klangkern steht in js/roller_sound.js (diskrete Zündimpulse mit Zeit-Jitter,
// Resonatorbank für Auspuff/Topf, Aussetzer und Knallen im Schiebebetrieb; läuft als AudioWorklet, Ersatz ScriptProcessor).
// Drehzahlquellen (Werkstatt-Handbücher, nicht der Klang): Vespa ET2 50 / LX50 2T, Leerlauf 1.800 ± 100/min.
const ton = spiel.ton = { status: 'aus', drehzahl: 0, frequenz: 0, aufheulen: false, an: true, variante: /[?&]ton=b(&|$)/i.test(location.search) ? 'B' : 'A', art: '', fehler: '' };
let AC = null, tonMotor = null, tonLaedt = false;
function tonStarten() {
  if (AC && AC.state === 'suspended') AC.resume();
  if (AC || tonLaedt || !ton.an) return;
  const K = window.AudioContext || window.webkitAudioContext; if (!K || !window.RollerSound) { ton.status = 'nicht unterstützt'; return; }
  tonLaedt = true; AC = new K(); AC.onstatechange = () => { ton.status = AC.state; }; ton.status = AC.state;
  window.RollerSound.erstelle(AC, { variante: ton.variante, lautstaerke: ton.an ? 1 : 0 }).then((m) => { tonMotor = m; ton.art = m.art; ton.fehler = m.fehler || ''; })
    .catch((e) => { ton.fehler = String(e); ton.status = 'Fehler'; }).finally(() => { tonLaedt = false; });
}
let tonAnAlt = true;
function tonAktualisieren(dt) {
  if (!AC || !tonMotor) return;
  const v = Math.abs(R.v), gasStick = eingabe.stickAn ? Math.min(1, Math.hypot(eingabe.stickX, eingabe.stickY)) : 0, gasTaste = eingabe.tasten.has('up') ? 1 : 0;
  const gas = Math.max(gasStick, gasTaste);
  tonMotor.setze({ gas, tempo: Math.min(1, v / VMAX_STRASSE), aufheulen: ton.aufheulen && gas < .04 });
  if (tonAnAlt !== ton.an) { tonAnAlt = ton.an; tonMotor.lautstaerke(ton.an ? 1 : 0); }
  ton.drehzahl = tonMotor.drehzahl; ton.frequenz = tonMotor.drehzahl / 60;
}
['pointerdown', 'keydown', 'touchstart'].forEach((n) => window.addEventListener(n, tonStarten, { passive: true }));
// Knopf „Motor aufheulen“ (links unten, getrennt vom Stick rechts). Tastatur: H halten.
(function aufheulKnopf() {
  const k = $('aufheulen'); if (!k) return;
  const an = (e) => { e.preventDefault(); tonStarten(); ton.aufheulen = true; k.classList.add('an'); try { k.setPointerCapture(e.pointerId); } catch (_) {} };
  const aus = () => { ton.aufheulen = false; k.classList.remove('an'); };
  k.addEventListener('pointerdown', an); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => k.addEventListener(n, aus));
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyH') { ton.aufheulen = true; k.classList.add('an'); } if (e.code === 'KeyT') ton.an = !ton.an; });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyH') aus(); });
})();

// ---------- Schleife ----------
let fpsLetzt = 0; const fpsFenster = [];
// Eingebaute Messung (?fps=1): Abstände zwischen Bildern der letzten ~10 s (600 Bilder), p50/p95 und Ruckler > 50 ms. Thorsten kann damit auf dem eigenen Handy messen.
spiel.frameStats = () => { const a = fpsFenster.slice().sort((u, v) => u - v), n = a.length, q = (p) => n ? +a[Math.min(n - 1, Math.floor(p * n))].toFixed(1) : 0; return { n, p50: q(.5), p95: q(.95), p99: q(.99), max: n ? +a[n - 1].toFixed(1) : 0, ueber50: a.filter((v) => v > 50).length }; };
spiel.frameReset = () => { fpsFenster.length = 0; fpsLetzt = 0; };
let zuletzt = 0, akku = 0, fpsZeit = 0, fpsZaehl = 0, hudZeit = 0;
const profil = spiel.profil = { an: false, rahmen: [], kachelMs: 0, kachelN: 0, physikMs: 0, autosMs: 0, zeichneMs: 0, tonMs: 0, n: 0 };
spiel.profilStart = () => { profil.an = true; profil.rahmen = []; profil.kachelMs = 0; profil.kachelN = 0; profil.physikMs = 0; profil.autosMs = 0; profil.zeichneMs = 0; profil.tonMs = 0; profil.n = 0; };
spiel.profilStand = () => ({ kachelMs: +profil.kachelMs.toFixed(1), kachelN: profil.kachelN, physikMs: +profil.physikMs.toFixed(1), autosMs: +profil.autosMs.toFixed(1), zeichneMs: +profil.zeichneMs.toFixed(1), tonMs: +profil.tonMs.toFixed(1), n: profil.n, rahmen: profil.rahmen.slice() });
spiel.zoomHalt = null;
spiel.setzeZoom = (f) => { spiel.zoomHalt = f; kam.z = zoomBasis() * f; };
spiel.zoomFrei = () => { spiel.zoomHalt = null; };
spiel.zoomInfo = () => ({ stand: ZOOM.stand, vmax: ZOOM.vmax, basis: zoomBasis(), z: kam.z, faktor: kam.z / zoomBasis(), vw, vh, dpr, opt: OPT, kachelSkala });
function schleife(t) {
  const dt = Math.min(.1, (t - zuletzt) / 1000 || 0); zuletzt = t;
  const tA = profil.an ? performance.now() : 0;
  akku += dt; const SCHRITT = 1 / 60; let n = 0; while (akku >= SCHRITT && n < 6) { const tP = profil.an ? performance.now() : 0; physik(SCHRITT); if (profil.an) profil.physikMs += performance.now() - tP; const tV = profil.an ? performance.now() : 0; autosBewegen(SCHRITT); if (profil.an) profil.autosMs += performance.now() - tV; akku -= SCHRITT; n++; } if (n === 6) akku = 0;
  const tZ = profil.an ? performance.now() : 0; zeichne(dt); if (profil.an) profil.zeichneMs += performance.now() - tZ;
  const tT = profil.an ? performance.now() : 0; tonAktualisieren(dt); if (profil.an) profil.tonMs += performance.now() - tT;
  if (profil.an) { const rahmen = performance.now() - tA; profil.rahmen.push(+rahmen.toFixed(2)); profil.n++; }
  spiel.frames++; fpsZaehl++; fpsZeit += dt;
  { const roh = t - (fpsLetzt || t); fpsLetzt = t; if (roh > 0 && roh < 2000) { fpsFenster.push(roh); if (fpsFenster.length > 600) fpsFenster.shift(); } }
  if (fpsZeit >= 1) { spiel.fps = Math.round(fpsZaehl / fpsZeit); fpsZaehl = 0; fpsZeit = 0; if (spiel.zeigFps) { const st = spiel.frameStats(); $('fps').innerHTML = spiel.fps + ' fps<br>p50 ' + st.p50 + ' ms<br>p95 ' + st.p95 + ' ms<br>&gt;50 ms: ' + st.ueber50 + ' von ' + st.n; } }
  hudZeit += dt; if (hudZeit > .1) { hudZeit = 0; $('kmh').textContent = Math.round(Math.abs(R.v) * 3.6); if ($('euro') && $('euro').textContent !== String(spiel.geld)) geldSetzen(spiel.geld); if (spiel.zeigPos) { const [la, lo] = w2ll(R.x, R.y); $('pos').textContent = 'x ' + R.x.toFixed(1) + '  y ' + R.y.toFixed(1) + '  ·  ' + la.toFixed(6) + ', ' + lo.toFixed(6) + '  ·  ' + Math.round(((R.kurs * 180 / Math.PI) % 360 + 360) % 360) + '°'; } const s = R.strasse; if ($('strasse').textContent !== s) $('strasse').textContent = s; zeichneMini(); }
  if (!spiel.bereit) { spiel.bereit = true; spiel.ladeMs = Math.round(performance.now()); $('laden').classList.add('weg'); }
  requestAnimationFrame(schleife);
}
// Test-Schnittstelle (nur lesen bzw. Position setzen; keine Netzwerkfunktion)
spiel.stick = (x, y) => { eingabe.stickX = x; eingabe.stickY = y; eingabe.stickAn = x !== 0 || y !== 0; }; // nur für den Selbsttest (Autopilot)
spiel.setzePose = (x, y, kurs) => { Object.assign(R, { x, y, kurs: kurs ?? R.kurs, vx: 0, vy: 0 }); kam.x = x; kam.y = y; };
const leser = document.createElement('canvas'); leser.width = leser.height = 1; const leserCtx = leser.getContext('2d', { willReadFrequently: true });
spiel.kachelHash = (tx, ty) => { const c = kachelSofort(tx, ty), d = c.getContext('2d').getImageData(0, 0, KACHEL_PX, KACHEL_PX).data; let x = 2166136261; for (let i = 0; i < d.length; i++) { x ^= d[i]; x = Math.imul(x, 16777619) >>> 0; } return x; }; // Testhaken: Prüfsumme einer Kachel
spiel.kachelPNG = (tx, ty) => kachelSofort(tx, ty).toDataURL('image/png');
spiel.pixelWelt = (x, y) => { const km = kachelM(); const tx = Math.floor(x / km), ty = Math.floor(y / km); const c = kachelSofort(tx, ty); const px = Math.floor((x - tx * km) * kachelSkala), py = Math.floor((y - ty * km) * kachelSkala); leserCtx.clearRect(0, 0, 1, 1); leserCtx.drawImage(c, px, py, 1, 1, 0, 0, 1, 1); return Array.from(leserCtx.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
spiel.bildschirmPos = () => { const z = kam.z; return [(R.x - kam.x) * z + vw / 2, (R.y - kam.y) * z + vh / 2, vw, vh]; };
spiel.daten = () => D;
spiel.v5 = () => V5; spiel.neustart = (sd) => neustart(sd); spiel.imKern = (x, y) => imKern(x, y);
spiel.autos = autos;
// ---------- V6.1: Testschnittstelle Befahrbarkeit (nur lesen; ändert kein Spielverhalten) ----------
// Dieselben Bedingungen wie kollision() und hindernisKollision(); probeEcht() ruft die echte kollision() auf und stellt den Zustand wieder her.
function probeGeb(x, y, kurs) {
  if (kurs != null) { const c = Math.cos(kurs), sn = Math.sin(kurs); for (const [ku, kr] of ROLLER_KREISE) { const g = probeGebKreis(x + c * ku, y + sn * ku, kr); if (g) return g; } return 0; }
  return probeGebKreis(x, y, ROLLER_R);
}
function probeGebKreis(x, y, rad) {
  for (const i of ausGitter(gitterGeb, x - 2, y - 2, x + 2, y + 2)) { const b = geb[i]; if (x < b.bb[0] - 2 || x > b.bb[2] + 2 || y < b.bb[1] - 2 || y > b.bb[3] + 2) continue;
    for (const p of b.kr) { if (punktInPoly(x, y, p)) return b.i || 1;
    for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; if (abstandSeg(x, y, p[k], p[k + 1], p[j], p[j + 1])[0] < rad) return b.i || 1; } } }
  return 0;
}
function probeParker(x, y) {
  for (const i of ausGitter(gitterPark, x - 3, y - 3, x + 3, y + 3)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, x, y, 1.95, .85); if (innen || Math.hypot(x - qx, y - qy) < ROLLER_R) return o.fest ? 'fest' : o.gasse ? 'gasse' : 'zufall'; }
  return '';
}
function probeStatik(x, y, kurs) {
  const r = { rand: kern.length && !punktInPoly(x, y, kern) ? 1 : 0, geb: probeGeb(x, y, kurs), mensch: 0, baum: '', szene: 0, deko: 0 };
  for (const [ax, ay, bx, by] of menschKoll) if (abstandSeg(x, y, ax, ay, bx, by)[0] < ROLLER_R + .7) { r.mensch = 1; break; }
  for (const i of ausGitter(gitterBaum, x - 8, y - 8, x + 8, y + 8)) { const b = baeume[i]; if (Math.hypot(x - b[0], y - b[1]) < b[2]) { r.baum = b[3]; break; } }
  for (const d of V5.dachszenen) if (Math.hypot(x - d.c[0], y - d.c[1]) < (d.j === undefined ? 2.2 * d.g / 3 * 1.35 : 1.1 * d.g)) { r.szene = 1; break; }
  for (const w of wz) { if (w.kuppel && Math.hypot(x - w.kuppel[0], y - w.kuppel[1]) < w.kuppel[2]) r.deko = 1; if (w.turm && Math.max(Math.abs(x - w.turm[0]), Math.abs(y - w.turm[1])) < w.turm[2] / 2) r.deko = 1; }
  return r;
}
function probeEcht(x, y, kurs) {
  const sv = { x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, inKontakt: R.inKontakt, kz: R.kontaktZeit, ls: R.letzterStoss, kol: spiel.kollisionen, w: wackeln, wendet: R.wendet };
  const vx0 = R.vorX, vy0 = R.vorY; R.vorX = undefined; R.x = x; R.y = y; R.vx = R.vy = 0; if (kurs != null) R.kurs = kurs; R.wendet = true; kollision(1 / 60); const d = Math.hypot(R.x - x, R.y - y); R.vorX = vx0; R.vorY = vy0;
  R.x = sv.x; R.y = sv.y; R.vx = sv.vx; R.vy = sv.vy; R.kurs = sv.kurs; R.inKontakt = sv.inKontakt; R.kontaktZeit = sv.kz; R.letzterStoss = sv.ls; spiel.kollisionen = sv.kol; wackeln = sv.w; R.wendet = sv.wendet;
  return d;
}
// V6.1 Korr. 13:49: Endlage nach echter kollision() (für den Gebäude-Vollscan) und Passagenzone (nur lesen)
function probeEchtPos(x, y, kurs) { const sv = { x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, inKontakt: R.inKontakt, kz: R.kontaktZeit, ls: R.letzterStoss, kol: spiel.kollisionen, w: wackeln, wendet: R.wendet };
  const vx0 = R.vorX, vy0 = R.vorY; R.vorX = undefined; R.x = x; R.y = y; R.vx = R.vy = 0; if (kurs != null) R.kurs = kurs; R.wendet = true; kollision(1 / 60); const r = [R.x, R.y]; R.vorX = vx0; R.vorY = vy0;
  R.x = sv.x; R.y = sv.y; R.vx = sv.vx; R.vy = sv.vy; R.kurs = sv.kurs; R.inKontakt = sv.inKontakt; R.kontaktZeit = sv.kz; R.letzterStoss = sv.ls; spiel.kollisionen = sv.kol; wackeln = sv.w; R.wendet = sv.wendet; return r; }
spiel.probeEchtPos = probeEchtPos;
// V6.1 Korr. 17:55: Testschritt nur für den Verkehr (echte autosBewegen(), synchron, n x 1/60 s); ändert kein Spielverhalten
spiel.verkehrSchritte = (n) => { for (let i = 0; i < n; i++) autosBewegen(1 / 60); };
// Testschritt: echte physik() n-mal mit festen Tasten ('up','left','right','down'), synchron; Eingabe wird danach wiederhergestellt
spiel.simSchritte = (n, tasten) => { const alt = [...eingabe.tasten], sa = eingabe.stickAn; eingabe.stickAn = false; eingabe.tasten.clear(); for (const t of tasten || []) eingabe.tasten.add(t);
  for (let i = 0; i < n; i++) physik(1 / 60); eingabe.tasten.clear(); for (const t of alt) eingabe.tasten.add(t); eingabe.stickAn = sa; }; spiel.inPassage = (x, y) => inPassage(x, y);
spiel.inGebRoh = (x, y) => { for (const i of ausGitter(gitterGeb, x, y, x, y)) if (punktInPoly(x, y, geb[i].p)) return geb[i].i; return 0; }; spiel.farbe = () => FARBE;
spiel.probeStatik = probeStatik; spiel.probeParker = probeParker; spiel.probeEcht = probeEcht; spiel.baumAnzahl = () => baeume.length;

spiel.kamera = kam;
spiel.inGebaeude = (x, y) => { for (const i of ausGitter(gitterGeb, x, y, x, y)) if (punktInPoly(x, y, geb[i].p) && !inPassage(x, y)) return geb[i].i; return 0; };
async function start() {
  try {
    spiel.zeigFps = /[?&](fps|debug)/.test(location.search); spiel.randVariante = (window.SAMBUCA_V61 || {}).rand_variante || '-'; if (spiel.randVariante === 'K') $('titel').textContent += ' · Rand K';
    D = window.SAMBUCA_DATEN; if (!D) { const r = await fetch('daten/sambuca.json'); D = await r.json(); }
    vorbereiten(); groesse();
    const qs = new URLSearchParams(location.search); spiel.ohneVerkehr = qs.get('verkehr') === '0';
    neustart(qs.has('seed') ? +qs.get('seed') : undefined); miniVorbereiten();
    // V6.1 Korr. 13:49: lokaler Testparameter ?pos=x,y (Weltmeter) oder ?pos=lat,lon (WGS84), optional ,kurs (Grad, 0 = Osten, 90 = Süden).
    // Zahlen < 90/180 nahe am Kartenursprung gelten als lat,lon. Liegt der Punkt in einem Haus, schiebt die echte Kollision den Roller heraus.
    spiel.zeigPos = qs.has('pos') || spiel.zeigFps;
    if (qs.has('pos')) { const t = qs.get('pos').split(',').map(Number); if (t.length >= 2 && t.every(Number.isFinite)) {
      let [x, y] = t; const ll = Math.abs(t[0] - D.meta.lat0) < 1 && Math.abs(t[1] - D.meta.lon0) < 1; if (ll) [x, y] = ll2w(t[0], t[1]);
      const k = t.length >= 3 ? t[2] * Math.PI / 180 : R.kurs; Object.assign(R, { x, y, kurs: k, vx: 0, vy: 0 }); kollision(1 / 60); R.vx = R.vy = 0; spiel.posQuelle = ll ? 'latlon' : 'meter'; } else spiel.fehler.push('pos: erwartet x,y oder lat,lon'); }
    if (spiel.zeigPos) $('pos').style.display = 'block';
    kam.x = R.x; kam.y = R.y; kam.z = zoomBasis();
    window.addEventListener('resize', groesse);
    spiel.datenMs = Math.round(performance.now() - T0);
    requestAnimationFrame((t) => { zuletzt = t; schleife(t); });
  } catch (e) { spiel.fehler.push(String(e)); $('laden').firstElementChild.textContent = 'Fehler beim Laden: ' + e; throw e; }
}
start();
})();
