/* Sambuca Roller, Testversion 4. Eigener Code, keine Fremdbibliothek.
   Karte: © OpenStreetMap-Mitwirkende, ODbL (daten/sambuca.js, erzeugt mit werkzeuge/baue_daten.py). */
'use strict';
(function () {
const T0 = performance.now();
const VERSION = 'v4.0-test';
const FARBE = {
  feld: '#b9a066', feldDunkel: '#a88f58', baum: '#4f5a2b', baumHell: '#66733a',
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
const ROLLER_GRAFIK = 2.0;       // Grafik ca. 4,2 m lang (Lesbarkeit); auf dem Bildschirm ca. 2,8× so groß wie V1 wegen näherer Kamera [A]
const $ = (id) => document.getElementById(id);
const cv = $('welt'), ctx = cv.getContext('2d', { alpha: false });
let D, W, H, dpr = 1, vw = 0, vh = 0;
let geb = [], str = [], fl = [], wz = [], passagen = [];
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
  gitterGeb = neuesGitter(); gitterStr = neuesGitter();
  geb = D.gebaeude.map((b, i) => { const bb = bboxVon(b.p); insGitter(gitterGeb, bb, i, 4);
    const d = (b.d || []).map((q) => { const qb = bboxVon(q.p); return { ...q, bb: qb, rahmen: dachRahmen({ p: q.p, a: q.r }, qb) }; }).sort((u, v) => u.h - v.h);
    return { ...b, bb, k: b.k || b.p, rahmen: dachRahmen(b, bb), d }; });
  str = D.strassen.map((s, i) => { const bb = bboxVon(s.p); insGitter(gitterStr, bb, i, s.b); return { ...s, bb, name: s.n >= 0 ? D.namen[s.n] : '' }; });
  fl = D.flaechen.map((f) => ({ ...f, bb: bboxVon(f.p), name: f.n >= 0 ? D.namen[f.n] : '' }));
  wz = D.wahrzeichen;
  passagen = str.filter((s) => s.d);
  // Straßen im Ort: Mittelpunkt eines Abschnitts < 12 m von einem Gebäude -> Gassenboden bis zu den Fassaden (V2, R3)
  for (const s of str) { s.imOrt = false; for (let k = 0; k < s.p.length - 2 && !s.imOrt; k += 2) { const mx = (s.p[k] + s.p[k + 2]) / 2, my = (s.p[k + 1] + s.p[k + 3]) / 2; for (const i of ausGitter(gitterGeb, mx - 12, my - 12, mx + 12, my + 12)) { const b = geb[i].bb; if (mx > b[0] - 12 && mx < b[2] + 12 && my > b[1] - 12 && my < b[3] + 12) { s.imOrt = true; break; } } } }
  baeumeSaeen();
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
  gitterBaum = neuesGitter();
  let n = 0;
  for (let i = 0; i < 9000 && baeume.length < 1600; i++) {
    const x = hash(i * 7 + 1) * W, y = hash(i * 13 + 5) * H;
    if (frei(x, y, 14, 9)) { const r = 1.8 + hash(i * 3 + 2) * 2.2; baeume.push([x, y, r]); insGitter(gitterBaum, [x, y, x, y], baeume.length - 1, r + 2); n++; }
  }
}
function frei(x, y, abG, abS) {
  for (const i of ausGitter(gitterGeb, x - abG, y - abG, x + abG, y + abG)) { const b = geb[i].bb; if (x > b[0] - abG && x < b[2] + abG && y > b[1] - abG && y < b[3] + abG) return false; }
  for (const i of ausGitter(gitterStr, x - abS, y - abS, x + abS, y + abS)) { const s = str[i]; for (let k = 0; k < s.p.length - 2; k += 2) if (abstandSeg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3])[0] < abS + s.b / 2) return false; }
  for (const f of fl) if (x > f.bb[0] && x < f.bb[2] && y > f.bb[1] && y < f.bb[3] && punktInPoly(x, y, f.p)) return false;
  return true;
}

// ---------- Kachel-Renderer (Karte wird einmal je Kachel gezeichnet) ----------
const KACHEL_PX = 512; let kachelSkala = 5; const kacheln = new Map(); let kachelWarteschlange = [];
const KACHEL_MAX = 40;
function kachelM() { return KACHEL_PX / kachelSkala; }
function pfad(c, p, s, ox, oy) { c.moveTo((p[0] - ox) * s, (p[1] - oy) * s); for (let i = 2; i < p.length; i += 2) c.lineTo((p[i] - ox) * s, (p[i + 1] - oy) * s); }
function zeichneKachel(tx, ty) {
  const s = kachelSkala, km = kachelM(), ox = tx * km, oy = ty * km;
  const c = document.createElement('canvas'); c.width = c.height = KACHEL_PX; const g = c.getContext('2d');
  const q = (rand) => [ox - rand, oy - rand, ox + km + rand, oy + km + rand];
  const im = (bb, r) => { const a = q(r); return bb[2] >= a[0] && bb[0] <= a[2] && bb[3] >= a[1] && bb[1] <= a[3]; };
  // 1 Grund (Feld) mit leichter Struktur
  g.fillStyle = FARBE.feld; g.fillRect(0, 0, KACHEL_PX, KACHEL_PX);
  g.fillStyle = FARBE.feldDunkel; for (let i = 0; i < 60; i++) { const h1 = hash(tx * 7919 + ty * 104729 + i * 31); const h2 = hash(h1 * 1e9 + 3); g.globalAlpha = .25; g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, 3 + hash(i + h1 * 1e6) * 14 * s / 5, 2 * s / 5 + 1); } g.globalAlpha = 1;
  const bs = [...ausGitter(gitterGeb, ...q(10))].sort((a, b) => a - b).map((i) => geb[i]).filter((b) => im(b.bb, 10));
  const ss = [...ausGitter(gitterStr, ...q(12))].sort((a, b) => a - b).map((i) => str[i]).filter((t) => im(t.bb, 12));
  // 2 Ortsgrund: heller Pflasterboden um die Häuser (Gassen und Höfe von Fassade zu Fassade, wie im Ort) [A]
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = FARBE.ortsgrund; g.lineWidth = 12 * s;
  g.beginPath(); for (const b of bs) { pfad(g, b.p, s, ox, oy); g.closePath(); } g.fill(); g.stroke();
  g.strokeStyle = FARBE.ortsgrund; g.beginPath(); for (const t of ss) { if (!t.imOrt || t.c === 'footway' || t.c === 'path' || t.c === 'steps' || t.c === 'track') continue; pfad(g, t.p, s, ox, oy); } g.lineWidth = 18 * s; g.stroke();
  g.fillStyle = FARBE.ortsgrundFuge; g.globalAlpha = .35; for (let i = 0; i < 260; i++) { const h1 = hash(tx * 3571 + ty * 6007 + i * 17), h2 = hash(h1 * 1e9 + 7); g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, .5 * s, .35 * s); } g.globalAlpha = 1;
  // 3 Flächen
  for (const f of fl) { if (!im(f.bb, 2)) continue; g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath();
    g.fillStyle = f.t === 'platz' ? FARBE.platz : f.t === 'parking' ? FARBE.parkplatz : f.t === 'cemetery' ? FARBE.friedhof : FARBE.park; g.fill();
    if (f.t === 'platz') { g.save(); g.clip(); g.strokeStyle = FARBE.platzFuge; g.lineWidth = Math.max(1, .12 * s); const st = 1.6 * s; g.beginPath(); for (let x = -((ox * s) % st); x < KACHEL_PX; x += st) { g.moveTo(x, 0); g.lineTo(x, KACHEL_PX); } for (let y = -((oy * s) % st); y < KACHEL_PX; y += st) { g.moveTo(0, y); g.lineTo(KACHEL_PX, y); } g.stroke(); g.restore(); g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath(); g.strokeStyle = FARBE.rand; g.lineWidth = .35 * s; g.stroke(); }
  }
  // 4 Straßen: erst Ränder, dann Beläge
  const ordnung = ['track', 'path', 'footway', 'steps', 'pedestrian', 'service', 'residential', 'living_street', 'unclassified', 'tertiary', 'secondary'];
  const sortiert = ss.slice().sort((a, b) => ordnung.indexOf(a.c) - ordnung.indexOf(b.c));
  // V2 (R3): Gassen im Ort als Pflaster ohne schwarzen Rand, nur Hauptstraßen asphaltiert; Breite der Gasse = OSM-Abstand der Fassaden
  const gasse = (t) => t.c === 'residential' || t.c === 'living_street' || t.c === 'service' || t.c === 'pedestrian';
  for (const t of sortiert) { if (t.d || gasse(t)) continue; g.beginPath(); pfad(g, t.p, s, ox, oy); g.strokeStyle = 'rgba(31,28,30,.55)'; g.lineWidth = (t.b + (t.c === 'footway' || t.c === 'path' || t.c === 'track' ? .4 : .8)) * s; g.stroke(); }
  for (const t of sortiert) { if (t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy);
    g.strokeStyle = t.c === 'footway' || t.c === 'path' ? FARBE.fussweg : gasse(t) ? FARBE.pflaster : t.c === 'steps' ? FARBE.treppe : t.c === 'track' ? FARBE.feldweg : FARBE.asphalt;
    g.lineWidth = t.b * s; g.stroke();
    if (t.c === 'steps') { g.setLineDash([.25 * s, .35 * s]); g.strokeStyle = '#8a7b60'; g.stroke(); g.setLineDash([]); }
    if (t.c === 'secondary' || t.c === 'tertiary') { g.setLineDash([2.5 * s, 3 * s]); g.strokeStyle = FARBE.mittellinie; g.lineWidth = .15 * s; g.stroke(); g.setLineDash([]); }
  }
  // 5 Bäume (außerhalb)
  for (const i of [...ausGitter(gitterBaum, ...q(5))].sort((a, b) => a - b)) { const [x, y, r] = baeume[i];
    g.fillStyle = 'rgba(20,14,10,.35)'; g.beginPath(); g.arc((x - ox + .8) * s, (y - oy + 1) * s, r * s, 0, 7); g.fill();
    g.fillStyle = FARBE.baum; g.beginPath(); g.arc((x - ox) * s, (y - oy) * s, r * s, 0, 7); g.fill();
    g.fillStyle = FARBE.baumHell; g.beginPath(); g.arc((x - ox - r * .3) * s, (y - oy - r * .3) * s, r * .5 * s, 0, 7); g.fill(); }
  // 6 Schatten der Häuser (Licht oben links)
  g.fillStyle = FARBE.schatten; g.beginPath(); for (const b of bs) { const h = b.m === 3 ? 2.6 : 1.4; pfad(g, b.p.map((v, k) => v + (k % 2 ? h * 1.1 : h * .8)), s, ox, oy); g.closePath(); } g.fill();
  // 7 Dächer: Wahrzeichen wie V2, alle anderen als Hausparzellen im Stil von Design v4.5 (V3)
  for (const b of bs) { if (b.m === 3 || !b.d.length) zeichneDach(g, b, s, ox, oy); else zeichneParzellen(g, b, s, ox, oy); }
  // 8 Durchfahrten (Passage unter Gebäuden): gestrichelt markieren
  for (const t of ss) { if (!t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy); g.setLineDash([.8 * s, .8 * s]); g.strokeStyle = 'rgba(246,236,214,.75)'; g.lineWidth = .3 * s; g.stroke(); g.setLineDash([]); }
  // 9 Wahrzeichen-Zusätze (Kuppel, Turm)
  for (const w of wz) { if (w.kuppel) kuppel(g, w.kuppel, s, ox, oy); if (w.turm) turm(g, w.turm, s, ox, oy); }
  return c;
}
// V3: Dachstil nach Design v4.5 (Palette, Tusche-Konturen, Zweiton-Schattierung, Firstlinien, Hohlziegel-Reihen, Wassertanks),
// gezeichnet auf Hausparzellen aus OSM-Umrissen (werkzeuge/baue_daten.py). Kein Luftbild. Flachdächer grau (Bauvorgabe t884u).
const DACH = {
  tinte: '#1a1618',
  ziegel: ['#968674', '#8c7e6e', '#a0907c', '#84786a', '#92806c'],     // v4.5 ZIEGEL (graubraun, verwittert)
  terra: ['#ba7e62', '#b0765c', '#c2886a', '#b47a5e', '#bc8266'],      // v4.5 TERRA (Terrakotta, verblasst)
  flach: ['#a29e96', '#9a968f', '#aaa69d', '#938f89', '#9e9a91'],      // grau statt hell (Bauvorgabe 26.11. t884u), leicht warm [A]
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
    const pal = q.t === 2 ? DACH.flach : q.t === 1 ? [DACH.terraRinne] : [DACH.tonRinne];
    g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.fillStyle = pal[q.c % pal.length]; g.fill();
    const R0 = q.rahmen; g.save(); g.clip();
    g.translate((R0.cx - ox) * s, (R0.cy - oy) * s); g.rotate(q.r);
    const X0 = R0.x0 * s - 2, X1 = R0.x1 * s + 2, Y0 = R0.y0 * s - 2, Y1 = R0.y1 * s + 2, ym = (R0.y0 + R0.y1) / 2 * s;
    const ca = Math.cos(q.r), sa = Math.sin(q.r);
    const licht = (vx, vy) => (vx * ca - vy * sa) * LICHT[0] + (vx * sa + vy * ca) * LICHT[1];
    const ton = (w) => w > 0 ? 'rgba(255,236,206,.10)' : 'rgba(30,10,0,.20)';
    const hid = b.i * 131 + q.c * 7 + Math.round(R0.cx * 10);
    if (q.t === 2) { // Flachdach grau: Plattenfugen, Brüstung, Wassertank, Antenne
      g.strokeStyle = 'rgba(70,68,64,.16)'; g.lineWidth = lw(.05); g.beginPath(); for (let x = X0; x < X1; x += 1.1 * s) { g.moveTo(x, Y0); g.lineTo(x, Y1); } for (let y = Y0; y < Y1; y += 1.1 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
      g.restore();
      g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.strokeStyle = DACH.bruestung; g.lineWidth = lw(.5); g.stroke();
      const fl = (R0.x1 - R0.x0) * (R0.y1 - R0.y0), u = hash(hid);
      if (fl > 14 && u < .5) { const tx = (R0.cx + ca * R0.x0 * .45 - ox) * s, ty = (R0.cy + sa * R0.x0 * .45 - oy) * s, r = .55 * s;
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
      for (let x = X0; x < X1; x += teil, col++) {
        const deck = col % 2 === 1; const off = hash(hid * 7 + col) * zl; let k = 0;
        if (!deck) { pfR.rect(x, Y0, teil + .5, Y1 - Y0); continue; }
        const xm = x + teil / 2;
        for (let y = Y0 - off; y < Y1; y += zl, k++) {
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
function kachelSofort(tx, ty) { const k = tx + ',' + ty; let c = kacheln.get(k); if (!c) { c = zeichneKachel(tx, ty); kacheln.set(k, c); while (kacheln.size > KACHEL_MAX) kacheln.delete(kacheln.keys().next().value); } return c; }

// ---------- Minikarte ----------
let miniBild; const MINI_S = 0.35;
function miniVorbereiten() {
  miniBild = document.createElement('canvas'); miniBild.width = Math.ceil(W * MINI_S); miniBild.height = Math.ceil(H * MINI_S);
  const g = miniBild.getContext('2d'); g.fillStyle = '#a89462'; g.fillRect(0, 0, miniBild.width, miniBild.height);
  g.lineCap = g.lineJoin = 'round';
  for (const t of str) { if (t.c === 'footway' || t.c === 'path' || t.c === 'steps') continue; g.beginPath(); pfad(g, t.p, MINI_S, 0, 0); g.strokeStyle = '#2d2b2e'; g.lineWidth = Math.max(1.4, t.b * MINI_S * 1.6); g.stroke(); }
  for (const f of fl) { if (f.t !== 'platz') continue; g.beginPath(); pfad(g, f.p, MINI_S, 0, 0); g.fillStyle = '#e2d3a8'; g.fill(); }
  for (const b of geb) { g.beginPath(); pfad(g, b.p, MINI_S, 0, 0); g.fillStyle = b.m === 3 ? '#f0b070' : '#8a6f58'; g.fill(); }
}
function zeichneOrt(o, X, Y) {
  // Stecknadel mit Schraubenschlüssel, Schild „Werkstatt“ (Gattungsname, kein Betrieb) [A]
  ctx.save(); ctx.translate(X, Y);
  ctx.fillStyle = 'rgba(20,14,10,.4)'; ctx.beginPath(); ctx.ellipse(2, 2, 7, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8792f'; ctx.strokeStyle = '#1a1618'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -8, -14, -14, -14, -26); ctx.arc(0, -26, 14, Math.PI, 0); ctx.bezierCurveTo(14, -14, 4, -8, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(5, -32); ctx.stroke();
  ctx.beginPath(); ctx.arc(6, -33, 3.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(-6, -19, 3.5, 0, 7); ctx.stroke();
  const t = 'Werkstatt'; ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center'; const b = ctx.measureText(t).width + 12;
  ctx.fillStyle = 'rgba(31,28,30,.82)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-b / 2, -60, b, 18, 9) : ctx.rect(-b / 2, -60, b, 18); ctx.fill(); ctx.fillStyle = '#ffd7a8'; ctx.fillText(t, 0, -47);
  ctx.restore();
}
function zeichneMini() {
  const m = $('mini'); const px = Math.round(116 * dpr); if (m.width !== px) { m.width = m.height = px; }
  const g = m.getContext('2d'); const z = 1.0 * dpr; // 1 css-px Mini = 1/0.35 m -> Sicht ~330 m
  g.fillStyle = '#3c372f'; g.fillRect(0, 0, px, px);
  g.save(); g.translate(px / 2, px / 2); g.scale(z, z); g.translate(-R.x * MINI_S, -R.y * MINI_S); g.drawImage(miniBild, 0, 0); g.restore();
  for (const o of (D.orte || [])) { const X = px / 2 + (o.c[0] - R.x) * MINI_S * z, Y = px / 2 + (o.c[1] - R.y) * MINI_S * z; if (X > 0 && Y > 0 && X < px && Y < px) { g.fillStyle = '#e8792f'; g.strokeStyle = '#1a1618'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(X, Y, 4 * dpr, 0, 7); g.fill(); g.stroke(); } }
  g.save(); g.translate(px / 2, px / 2); g.rotate(R.kurs); g.fillStyle = '#7fe0c0'; g.strokeStyle = '#1f1c1e'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.moveTo(7 * dpr, 0); g.lineTo(-5 * dpr, -5 * dpr); g.lineTo(-3 * dpr, 0); g.lineTo(-5 * dpr, 5 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------- Roller ----------
const R = spiel.roller = { x: 0, y: 0, kurs: 0, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0, aufStrasse: true, strasse: '' };
function rollerStart() { const [x, y] = D.start; Object.assign(R, { x, y, kurs: D.startkurs ?? -2.25, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0 }); }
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
  const k = eingabe.tasten;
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
    R.wendet = Math.abs(diff) > .9;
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
  R.x += R.vx * dt; R.y += R.vy * dt;
  kollision(dt); R.v = R.vx * Math.cos(R.kurs) + R.vy * Math.sin(R.kurs);
}
function inPassage(x, y) { for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + .8) return true; return false; }
// V2 (R1): Wand-Gleiten. Nur der Anteil in die Wand wird entfernt (kaum Abprall), der Anteil entlang der Wand bleibt fast ganz erhalten;
// der Roller dreht sich dabei sanft in die Wandrichtung. Kollisionsumriss = OSM-Umriss vereinfacht (0,5 m), Radius 0,6 m [A].
function kollision(dt = 1 / 60) {
  let getroffen = false, wandNx = 0, wandNy = 0;
  R.x = Math.max(2, Math.min(W - 2, R.x)); R.y = Math.max(2, Math.min(H - 2, R.y));
  if (inPassage(R.x, R.y)) { R.inKontakt = false; return; }
  for (let iter = 0; iter < 4; iter++) {
    let beste = null;
    for (const i of ausGitter(gitterGeb, R.x - 2, R.y - 2, R.x + 2, R.y + 2)) {
      const b = geb[i]; if (R.x < b.bb[0] - 2 || R.x > b.bb[2] + 2 || R.y < b.bb[1] - 2 || R.y > b.bb[3] + 2) continue;
      const p = b.k; const innen = punktInPoly(R.x, R.y, p);
      for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(R.x, R.y, p[k], p[k + 1], p[j], p[j + 1]);
        if ((innen || d < ROLLER_R) && (!beste || (innen && !beste.innen) || (innen === beste.innen && d < beste.d))) beste = { d, qx, qy, innen }; }
    }
    if (!beste) break;
    getroffen = true;
    let nx = R.x - beste.qx, ny = R.y - beste.qy; let l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
    if (beste.innen) { nx = -nx; ny = -ny; }
    const tief = beste.innen ? beste.d + ROLLER_R : ROLLER_R - beste.d;
    R.x += nx * (tief + 0.005); R.y += ny * (tief + 0.005);
    const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; R.vx *= .995; R.vy *= .995; }
    wandNx += nx; wandNy += ny;
  }
  if (getroffen && !R.wendet) { // Kurs sanft an die Wand anlegen (gleiten statt stehen bleiben); V3: nicht während einer gewollten Wende
    const v = Math.hypot(R.vx, R.vy);
    if (v > .8) { const vk = Math.atan2(R.vy, R.vx); const d = wrap(vk - R.kurs); if (Math.abs(d) < 1.75) R.kurs += d * Math.min(1, dt * 10); }
    else { const l = Math.hypot(wandNx, wandNy) || 1; const wegKurs = Math.atan2(wandNy / l, wandNx / l); const tan1 = wegKurs + Math.PI / 2, tan2 = wegKurs - Math.PI / 2; const ziel = Math.abs(wrap(tan1 - R.kurs)) < Math.abs(wrap(tan2 - R.kurs)) ? tan1 : tan2; const d = wrap(ziel - R.kurs); if (Math.abs(wrap(wegKurs - R.kurs)) > Math.PI / 2) R.kurs += d * Math.min(1, dt * 6); }
  }
  for (const a of autos) { const dx = R.x - a.x, dy = R.y - a.y, d = Math.hypot(dx, dy); if (d < 1.9) { const nx = dx / (d || 1), ny = dy / (d || 1); R.x = a.x + nx * 1.9; R.y = a.y + ny * 1.9; const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.3 * nx; R.vy -= vn * 1.3 * ny; } getroffen = true; } }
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
function autosStart() {
  const G = D.graph; nachbarn = G.knoten.map(() => []);
  G.kanten.forEach((e, i) => { let len = 0; for (let k = 0; k < e.p.length - 2; k += 2) len += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); e.len = len; if (e.w >= 5) { nachbarn[e.a].push(i); nachbarn[e.b].push(i); } });
  const kandidaten = G.kanten.map((e, i) => i).filter((i) => G.kanten[i].w >= 5 && G.kanten[i].len > 25);
  kandidaten.sort((a, b) => { const ea = G.kanten[a], eb = G.kanten[b]; return Math.hypot(ea.p[0] - D.start[0], ea.p[1] - D.start[1]) - Math.hypot(eb.p[0] - D.start[0], eb.p[1] - D.start[1]); });
  for (let n = 0; n < 12 && n < kandidaten.length; n++) { const ki = kandidaten[n * 3 % kandidaten.length]; autos.push({ e: ki, rueck: n % 2 === 1, t: 5 + n % 7, v: 0, vmax: 6 + hash(n) * 3, farbe: AUTOFARBEN[n % AUTOFARBEN.length], x: 0, y: 0, kurs: 0 }); }
  for (const a of autos) autoPos(a);
}
function autoPos(a) {
  const e = D.graph.kanten[a.e]; const p = e.p; let s = a.rueck ? e.len - a.t : a.t;
  for (let k = 0; k < p.length - 2; k += 2) { const l = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); if (s <= l || k === p.length - 4) { const f = l ? Math.min(1, s / l) : 0; let dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1]; if (a.rueck) { dx = -dx; dy = -dy; } const kurs = Math.atan2(dy, dx); const versatz = Math.min(1.4, e.w / 4);
      a.x = p[k] + (p[k + 2] - p[k]) * f - Math.sin(kurs) * -versatz; a.y = p[k + 1] + (p[k + 3] - p[k + 1]) * f + Math.cos(kurs) * -versatz;
      let dk = kurs - a.kurs; while (dk > Math.PI) dk -= 2 * Math.PI; while (dk < -Math.PI) dk += 2 * Math.PI; a.kurs += dk * .25; return; } s -= l; }
}
function autosBewegen(dt) {
  const G = D.graph;
  for (const a of autos) {
    const vorneX = a.x + Math.cos(a.kurs) * 4.5, vorneY = a.y + Math.sin(a.kurs) * 4.5;
    let blockiert = Math.hypot(R.x - vorneX, R.y - vorneY) < 3.2;
    for (const b of autos) if (b !== a && Math.hypot(b.x - vorneX, b.y - vorneY) < 2.6) blockiert = true;
    a.v += ((blockiert ? 0 : a.vmax) - a.v) * Math.min(1, dt * (blockiert ? 6 : 1.2));
    a.t += a.v * dt; const e = G.kanten[a.e];
    if (a.t >= e.len) { const knoten = a.rueck ? e.a : e.b; let opts = nachbarn[knoten].filter((i) => i !== a.e); if (!opts.length) opts = [a.e];
      const ni = opts[Math.floor(Math.random() * opts.length)]; const ne = G.kanten[ni]; a.e = ni; a.rueck = ne.b === knoten && ne.a !== knoten; a.t = 0; }
    autoPos(a);
  }
}

// ---------- Zeichnen ----------
let kam = { x: 0, y: 0, z: 3 }, wackeln = 0;
function groesse() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5); vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const basis = Math.min(vw, vh) / KAMERA_SICHT_M;
  const neu = Math.min(12, Math.max(4, Math.round(basis * dpr)));
  if (neu !== kachelSkala) { kachelSkala = neu; kacheln.clear(); }
}
function zoomBasis() { return Math.min(vw, vh) / KAMERA_SICHT_M; }
function zeichne(dt) {
  const v = Math.hypot(R.vx, R.vy);
  const zSoll = zoomBasis() * (1 - Math.min(.3, v / 45)); // bei Tempo etwas mehr Übersicht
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
    if (!c && neuGezeichnet < 3) { c = kachelSofort(tx, ty); neuGezeichnet++; }
    const dx = (tx * km - ox) * z, dy = (ty * km - oy) * z, gr = km * z;
    if (c) ctx.drawImage(c, Math.floor(dx), Math.floor(dy), Math.ceil(gr) + 1, Math.ceil(gr) + 1); else { ctx.fillStyle = FARBE.feld; ctx.fillRect(dx, dy, gr + 1, gr + 1); }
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
  for (const a of autos) if (Math.abs(a.x - kam.x) < cv.width / z && Math.abs(a.y - kam.y) < cv.height / z) zeichneAuto(a);
  zeichneRoller();
}
function zeichneAuto(a) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.kurs);
  ctx.fillStyle = 'rgba(15,10,8,.45)'; ctx.fillRect(-1.95, -0.75, 4.1, 1.85);
  ctx.fillStyle = a.farbe; ctx.strokeStyle = '#141214'; ctx.lineWidth = .12; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-2.05, -.88, 4.1, 1.76, .45) : ctx.rect(-2.05, -.88, 4.1, 1.76); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#25303a'; ctx.fillRect(.45, -.72, .7, 1.44); ctx.fillRect(-1.55, -.68, .45, 1.36);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-1.05, -.62, 1.45, 1.24);
  ctx.fillStyle = '#fff6c0'; ctx.fillRect(1.9, -.75, .15, .35); ctx.fillRect(1.9, .4, .15, .35);
  ctx.restore();
}
function zeichneRoller() {
  ctx.save(); if (ton.aufheulen) { const z = performance.now() / 1000; ctx.fillStyle = 'rgba(200,196,188,.45)'; for (let i = 0; i < 4; i++) { const ph = (z * 2.5 + i / 4) % 1, ax = R.x - Math.cos(R.kurs) * (2.3 + ph * 2.2), ay = R.y - Math.sin(R.kurs) * (2.3 + ph * 2.2); ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(ax, ay, .3 + ph * .9, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.translate(R.x + (ton.aufheulen ? (Math.random() - .5) * .08 : 0), R.y + (ton.aufheulen ? (Math.random() - .5) * .08 : 0)); ctx.rotate(R.kurs); ctx.scale(ROLLER_GRAFIK, ROLLER_GRAFIK);
  ctx.strokeStyle = 'rgba(255,248,220,' + (.55 + .3 * Math.sin(performance.now() / 180)).toFixed(2) + ')'; ctx.lineWidth = .12; ctx.beginPath(); ctx.arc(0, 0, 1.45, 0, 7); ctx.stroke();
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
window.addEventListener('keydown', (e) => { const t = TASTEN[e.code]; if (t) { eingabe.tasten.add(t); e.preventDefault(); } if (e.code === 'KeyR') rollerStart(); if (e.code === 'KeyM') $('mini').style.display = $('mini').style.display === 'none' ? '' : 'none'; });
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
$('neustart').addEventListener('click', () => rollerStart());
['gesturestart', 'contextmenu'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));


// ---------- V4: Rollergeräusch, selbst synthetisiert mit WebAudio (keine Tondatei, keine fremde Quelle) ----------
// Einzylinder-Viertakter grob nachgebildet: Sägezahn + Rechteck auf der Zündfrequenz, Tiefpass, etwas gefiltertes Rauschen (Auspuff).
// Drehzahl folgt Tempo und Gasstellung, Leerlauf ca. 1.500/min. Der Ton startet erst nach der ersten Berührung bzw. Taste (Autoplay-Regel). [A]
const ton = spiel.ton = { status: 'aus', drehzahl: 0, frequenz: 0, aufheulen: false, an: true };
let AC = null, tonKnoten = null;
function tonStarten() {
  if (AC || !ton.an) { if (AC && AC.state === 'suspended') AC.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) { ton.status = 'nicht unterstützt'; return; }
  AC = new K(); const o1 = AC.createOscillator(), o2 = AC.createOscillator(), lp = AC.createBiquadFilter(), g1 = AC.createGain(), g2 = AC.createGain(), mg = AC.createGain();
  o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; lp.type = 'lowpass'; lp.Q.value = 4; g2.gain.value = .35;
  const n = AC.createBufferSource(), buf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = buf; n.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; const gn = AC.createGain();
  o1.connect(g1); o2.connect(g2); g2.connect(g1); g1.connect(lp); n.connect(bp); bp.connect(gn); gn.connect(lp); lp.connect(mg); mg.connect(AC.destination);
  mg.gain.value = 0; o1.start(); o2.start(); n.start();
  tonKnoten = { o1, o2, lp, mg, gn, bp }; ton.status = AC.state;
  AC.onstatechange = () => { ton.status = AC.state; };
}
function tonAktualisieren(dt) {
  if (!AC || !tonKnoten) return;
  const v = Math.abs(R.v), gasStick = eingabe.stickAn ? Math.min(1, Math.hypot(eingabe.stickX, eingabe.stickY)) : 0, gasTaste = eingabe.tasten.has('up') ? 1 : 0;
  const ziel = ton.aufheulen ? 1 : Math.min(1, .12 + .72 * Math.min(1, v / VMAX_STRASSE) + .16 * Math.max(gasStick, gasTaste));
  ton.drehzahl += (ziel - ton.drehzahl) * Math.min(1, dt * (ziel > ton.drehzahl ? (ton.aufheulen ? 7 : 4) : 2.5));
  const r = ton.drehzahl, f = 26 + r * 118 + (ton.aufheulen ? Math.sin(performance.now() / 45) * 3 : 0); ton.frequenz = f;
  const t = AC.currentTime, k = tonKnoten;
  k.o1.frequency.setTargetAtTime(f, t, .03); k.o2.frequency.setTargetAtTime(f, t, .03);
  k.lp.frequency.setTargetAtTime(260 + r * 2200, t, .05); k.bp.frequency.setTargetAtTime(f * 6, t, .05);
  k.gn.gain.setTargetAtTime(.25 + r * .6, t, .05); k.mg.gain.setTargetAtTime(ton.an ? .07 + r * .13 : 0, t, .05);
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
let zuletzt = 0, akku = 0, fpsZeit = 0, fpsZaehl = 0, hudZeit = 0;
function schleife(t) {
  const dt = Math.min(.1, (t - zuletzt) / 1000 || 0); zuletzt = t;
  akku += dt; const SCHRITT = 1 / 60; let n = 0; while (akku >= SCHRITT && n < 6) { physik(SCHRITT); autosBewegen(SCHRITT); akku -= SCHRITT; n++; } if (n === 6) akku = 0;
  zeichne(dt); tonAktualisieren(dt);
  spiel.frames++; fpsZaehl++; fpsZeit += dt; if (fpsZeit >= 1) { spiel.fps = Math.round(fpsZaehl / fpsZeit); fpsZaehl = 0; fpsZeit = 0; if (spiel.zeigFps) $('fps').textContent = spiel.fps + ' fps'; }
  hudZeit += dt; if (hudZeit > .1) { hudZeit = 0; $('kmh').textContent = Math.round(Math.abs(R.v) * 3.6); const s = R.strasse; if ($('strasse').textContent !== s) $('strasse').textContent = s; zeichneMini(); }
  if (!spiel.bereit) { spiel.bereit = true; spiel.ladeMs = Math.round(performance.now()); $('laden').classList.add('weg'); }
  requestAnimationFrame(schleife);
}
// Test-Schnittstelle (nur lesen bzw. Position setzen; keine Netzwerkfunktion)
spiel.stick = (x, y) => { eingabe.stickX = x; eingabe.stickY = y; eingabe.stickAn = x !== 0 || y !== 0; }; // nur für den Selbsttest (Autopilot)
spiel.setzePose = (x, y, kurs) => { Object.assign(R, { x, y, kurs: kurs ?? R.kurs, vx: 0, vy: 0 }); kam.x = x; kam.y = y; };
const leser = document.createElement('canvas'); leser.width = leser.height = 1; const leserCtx = leser.getContext('2d', { willReadFrequently: true });
spiel.pixelWelt = (x, y) => { const km = kachelM(); const tx = Math.floor(x / km), ty = Math.floor(y / km); const c = kachelSofort(tx, ty); const px = Math.floor((x - tx * km) * kachelSkala), py = Math.floor((y - ty * km) * kachelSkala); leserCtx.clearRect(0, 0, 1, 1); leserCtx.drawImage(c, px, py, 1, 1, 0, 0, 1, 1); return Array.from(leserCtx.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
spiel.bildschirmPos = () => { const z = kam.z; return [(R.x - kam.x) * z + vw / 2, (R.y - kam.y) * z + vh / 2, vw, vh]; };
spiel.daten = () => D;
spiel.autos = autos;
spiel.kamera = kam;
spiel.inGebaeude = (x, y) => { for (const i of ausGitter(gitterGeb, x, y, x, y)) if (punktInPoly(x, y, geb[i].p) && !inPassage(x, y)) return geb[i].i; return 0; };
async function start() {
  try {
    spiel.zeigFps = /fps|debug/.test(location.search);
    D = window.SAMBUCA_DATEN; if (!D) { const r = await fetch('daten/sambuca.json'); D = await r.json(); }
    vorbereiten(); groesse(); rollerStart(); autosStart(); miniVorbereiten();
    kam.x = R.x; kam.y = R.y; kam.z = zoomBasis();
    window.addEventListener('resize', groesse);
    spiel.datenMs = Math.round(performance.now() - T0);
    requestAnimationFrame((t) => { zuletzt = t; schleife(t); });
  } catch (e) { spiel.fehler.push(String(e)); $('laden').firstElementChild.textContent = 'Fehler beim Laden: ' + e; throw e; }
}
start();
})();
