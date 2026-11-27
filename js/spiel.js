/* Sambuca Roller, Testversion 1. Eigener Code, keine Fremdbibliothek.
   Karte: © OpenStreetMap-Mitwirkende, ODbL (daten/sambuca.js, erzeugt mit werkzeuge/baue_daten.py). */
'use strict';
(function () {
const T0 = performance.now();
const VERSION = 'v1.0-test';
const FARBE = {
  feld: '#b9a066', feldDunkel: '#a88f58', baum: '#4f5a2b', baumHell: '#66733a',
  ortsgrund: '#5b5244', park: '#6f7b3d', platz: '#d8c8a0', platzFuge: '#c2b08a',
  parkplatz: '#6b6966', friedhof: '#7b8056',
  rand: '#1f1c1e', asphalt: '#4a494e', asphaltHell: '#55545a', mittellinie: '#b9b39c',
  fussweg: '#bfae8a', treppe: '#a8987a', feldweg: '#9b8458',
  schatten: 'rgba(20,14,10,0.42)', kante: '#2a2420',
  dach: [ ['#7c6b5b', '#655649', '#8f7d6b'],   // Hohlziegel graubraun
          ['#b5694c', '#93523b', '#c47b5c'],   // Terrakotta
          ['#8d8c88', '#7a7975', '#9c9b97'],   // Flachdach grau
          ['#c8865a', '#a86a44', '#dc9a6c'] ], // Wahrzeichen
  wzKante: '#f4e3b2'
};
const KAMERA_SICHT_M = 160;      // kürzere Bildschirmseite zeigt ~160 m
const ROLLER_R = 0.9;            // Kollisionsradius m
const ROLLER_GRAFIK = 2.4;       // Roller-Grafik vergrößert (Lesbarkeit bei Übersichtszoom) [A]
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
  geb = D.gebaeude.map((b, i) => { const bb = bboxVon(b.p); insGitter(gitterGeb, bb, i, 4); return { ...b, bb }; });
  str = D.strassen.map((s, i) => { const bb = bboxVon(s.p); insGitter(gitterStr, bb, i, s.b); return { ...s, bb, name: s.n >= 0 ? D.namen[s.n] : '' }; });
  fl = D.flaechen.map((f) => ({ ...f, bb: bboxVon(f.p), name: f.n >= 0 ? D.namen[f.n] : '' }));
  wz = D.wahrzeichen;
  passagen = str.filter((s) => s.d);
  baeumeSaeen();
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
const KACHEL_MAX = 48;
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
  // 2 Ortsgrund: dunkler Boden um die Häuser (Höfe, Gassen)
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = FARBE.ortsgrund; g.lineWidth = 12 * s;
  g.beginPath(); for (const b of bs) { pfad(g, b.p, s, ox, oy); g.closePath(); } g.fill(); g.stroke();
  // 3 Flächen
  for (const f of fl) { if (!im(f.bb, 2)) continue; g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath();
    g.fillStyle = f.t === 'platz' ? FARBE.platz : f.t === 'parking' ? FARBE.parkplatz : f.t === 'cemetery' ? FARBE.friedhof : FARBE.park; g.fill();
    if (f.t === 'platz') { g.save(); g.clip(); g.strokeStyle = FARBE.platzFuge; g.lineWidth = Math.max(1, .12 * s); const st = 1.6 * s; g.beginPath(); for (let x = -((ox * s) % st); x < KACHEL_PX; x += st) { g.moveTo(x, 0); g.lineTo(x, KACHEL_PX); } for (let y = -((oy * s) % st); y < KACHEL_PX; y += st) { g.moveTo(0, y); g.lineTo(KACHEL_PX, y); } g.stroke(); g.restore(); g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath(); g.strokeStyle = FARBE.rand; g.lineWidth = .35 * s; g.stroke(); }
  }
  // 4 Straßen: erst Ränder, dann Beläge
  const ordnung = ['track', 'path', 'footway', 'steps', 'pedestrian', 'service', 'residential', 'living_street', 'unclassified', 'tertiary', 'secondary'];
  const sortiert = ss.slice().sort((a, b) => ordnung.indexOf(a.c) - ordnung.indexOf(b.c));
  for (const t of sortiert) { if (t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy); g.strokeStyle = FARBE.rand; g.lineWidth = (t.b + (t.c === 'footway' || t.c === 'path' || t.c === 'track' ? .5 : 1.1)) * s; g.stroke(); }
  for (const t of sortiert) { if (t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy);
    g.strokeStyle = t.c === 'footway' || t.c === 'path' || t.c === 'pedestrian' ? FARBE.fussweg : t.c === 'steps' ? FARBE.treppe : t.c === 'track' ? FARBE.feldweg : FARBE.asphalt;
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
  // 7 Dächer
  for (const b of bs) zeichneDach(g, b, s, ox, oy);
  // 8 Durchfahrten (Passage unter Gebäuden): gestrichelt markieren
  for (const t of ss) { if (!t.d) continue; g.beginPath(); pfad(g, t.p, s, ox, oy); g.setLineDash([.8 * s, .8 * s]); g.strokeStyle = 'rgba(246,236,214,.75)'; g.lineWidth = .3 * s; g.stroke(); g.setLineDash([]); }
  // 9 Wahrzeichen-Zusätze (Kuppel, Turm)
  for (const w of wz) { if (w.kuppel) kuppel(g, w.kuppel, s, ox, oy); if (w.turm) turm(g, w.turm, s, ox, oy); }
  return c;
}
function zeichneDach(g, b, s, ox, oy) {
  const [f, dunkel, hell] = FARBE.dach[b.m];
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  g.fillStyle = f; g.fill();
  g.save(); g.clip();
  const cx = ((b.bb[0] + b.bb[2]) / 2 - ox) * s, cy = ((b.bb[1] + b.bb[3]) / 2 - oy) * s, r = Math.hypot(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) * s / 2 + 2;
  g.translate(cx, cy); g.rotate(b.a);
  if (b.m === 2) { // Flachdach grau: Brüstung, Fugen, ein Wassertank je größerem Dach [A, typisch für Sizilien]
    g.strokeStyle = dunkel; g.lineWidth = Math.max(1, .1 * s); g.beginPath(); for (let x = -r; x < r; x += 2.2 * s) { g.moveTo(x, -r); g.lineTo(x, r); } g.stroke();
  } else { // Satteldach: First entlang der langen Achse, Ziegelreihen quer dazu, Schattenhälfte unten
    g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(-r, 0, 2 * r, r);
    g.strokeStyle = dunkel; g.lineWidth = Math.max(1, .16 * s); g.beginPath(); const st = .42 * s; for (let x = -r; x < r; x += st) { g.moveTo(x, -r); g.lineTo(x, r); } g.stroke();
    g.strokeStyle = hell; g.lineWidth = Math.max(1.2, .3 * s); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
  }
  g.restore();
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  if (b.m === 3) { g.strokeStyle = FARBE.wzKante; g.lineWidth = .55 * s; g.stroke(); g.strokeStyle = FARBE.kante; g.lineWidth = .2 * s; g.stroke(); }
  else { g.strokeStyle = FARBE.kante; g.lineWidth = Math.max(1, .18 * s); g.stroke(); }
  if (b.m === 2) { const area = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]); if (area > 60 && hash(b.i) > .45) { const tx = ((b.bb[0] + b.bb[2]) / 2 - ox) * s, ty = ((b.bb[1] + b.bb[3]) / 2 - oy) * s; g.fillStyle = '#d9d6cc'; g.beginPath(); g.arc(tx, ty, .7 * s, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke(); } }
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
function zeichneMini() {
  const m = $('mini'); const px = Math.round(116 * dpr); if (m.width !== px) { m.width = m.height = px; }
  const g = m.getContext('2d'); const z = 1.0 * dpr; // 1 css-px Mini = 1/0.35 m -> Sicht ~330 m
  g.fillStyle = '#3c372f'; g.fillRect(0, 0, px, px);
  g.save(); g.translate(px / 2, px / 2); g.scale(z, z); g.translate(-R.x * MINI_S, -R.y * MINI_S); g.drawImage(miniBild, 0, 0); g.restore();
  g.save(); g.translate(px / 2, px / 2); g.rotate(R.kurs); g.fillStyle = '#7fe0c0'; g.strokeStyle = '#1f1c1e'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.moveTo(7 * dpr, 0); g.lineTo(-5 * dpr, -5 * dpr); g.lineTo(-3 * dpr, 0); g.lineTo(-5 * dpr, 5 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------- Roller ----------
const R = spiel.roller = { x: 0, y: 0, kurs: 0, vx: 0, vy: 0, lenk: 0, v: 0, aufStrasse: true, strasse: '' };
function rollerStart() { const [x, y] = D.start; Object.assign(R, { x, y, kurs: -2.25, vx: 0, vy: 0, lenk: 0, v: 0 }); }
const eingabe = { gas: 0, bremse: 0, lenk: 0, tasten: new Set(), touchGas: 0, touchBremse: 0, touchLenk: 0, touchStickGas: 0 };
function physik(dt) {
  const k = eingabe.tasten;
  const gas = Math.max(k.has('up') ? 1 : 0, eingabe.touchGas, eingabe.touchStickGas);
  const bremse = Math.max(k.has('down') || k.has('brake') ? 1 : 0, eingabe.touchBremse);
  const lenkSoll = Math.max(-1, Math.min(1, (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + eingabe.touchLenk));
  R.lenk += (lenkSoll - R.lenk) * Math.min(1, dt * 10);
  const fx = Math.cos(R.kurs), fy = Math.sin(R.kurs);
  let vf = R.vx * fx + R.vy * fy; let vl = -R.vx * fy + R.vy * fx;
  strasseAktualisieren();
  const vmax = R.aufStrasse ? 13.5 : 7;           // ~49 km/h auf Straßen, ~25 km/h abseits
  if (gas > 0 && vf >= -0.3) vf += gas * (vf < 4 ? 6.5 : 4.2) * (vf < vmax ? 1 : -0.6) * dt;
  if (bremse > 0) { if (vf > 0.3) vf -= bremse * 13 * dt; else if (vf > -3) vf -= bremse * 2.5 * dt; }
  if (gas > 0 && vf < -0.3) vf += 10 * dt;
  vf -= vf * (R.aufStrasse ? 0.12 : 0.9) * dt + Math.sign(vf) * Math.min(Math.abs(vf), (R.aufStrasse ? 0.35 : 1.2) * dt);
  vl -= vl * Math.min(1, 9 * dt);                  // Seitenhaftung, leichtes Driften
  const lenkW = 0.62 / (1 + Math.abs(vf) * 0.11);
  R.kurs += vf * Math.tan(lenkW * R.lenk) / 1.35 * dt;
  const nx = Math.cos(R.kurs), ny = Math.sin(R.kurs);
  R.vx = nx * vf - ny * vl; R.vy = ny * vf + nx * vl;
  R.x += R.vx * dt; R.y += R.vy * dt;
  kollision(); R.v = R.vx * nx + R.vy * ny;
}
function inPassage(x, y) { for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + .8) return true; return false; }
function kollision() {
  let getroffen = false;
  R.x = Math.max(2, Math.min(W - 2, R.x)); R.y = Math.max(2, Math.min(H - 2, R.y));
  if (inPassage(R.x, R.y)) return;
  for (let iter = 0; iter < 3; iter++) {
    let beste = null;
    for (const i of ausGitter(gitterGeb, R.x - 2, R.y - 2, R.x + 2, R.y + 2)) {
      const b = geb[i]; if (R.x < b.bb[0] - 2 || R.x > b.bb[2] + 2 || R.y < b.bb[1] - 2 || R.y > b.bb[3] + 2) continue;
      const p = b.p; const innen = punktInPoly(R.x, R.y, p);
      for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(R.x, R.y, p[k], p[k + 1], p[j], p[j + 1]);
        if ((innen || d < ROLLER_R) && (!beste || (innen && !beste.innen) || (innen === beste.innen && d < beste.d))) beste = { d, qx, qy, innen }; }
    }
    if (!beste) break;
    getroffen = true;
    let nx = R.x - beste.qx, ny = R.y - beste.qy; let l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
    if (beste.innen) { nx = -nx; ny = -ny; }
    const tief = beste.innen ? beste.d + ROLLER_R : ROLLER_R - beste.d;
    R.x += nx * (tief + 0.01); R.y += ny * (tief + 0.01);
    const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.08 * nx; R.vy -= vn * 1.08 * ny; R.vx *= .85; R.vy *= .85; }
  }
  for (const a of autos) { const dx = R.x - a.x, dy = R.y - a.y, d = Math.hypot(dx, dy); if (d < 2.1) { const nx = dx / (d || 1), ny = dy / (d || 1); R.x = a.x + nx * 2.1; R.y = a.y + ny * 2.1; const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.4 * nx; R.vy -= vn * 1.4 * ny; } getroffen = true; } }
  if (getroffen) R.kontaktZeit = performance.now();
  if (getroffen) { if (!R.inKontakt && performance.now() - (R.letzterStoss || 0) > 400) { R.letzterStoss = performance.now(); spiel.kollisionen++; wackeln = Math.min(1, Math.hypot(R.vx, R.vy) / 8); } R.inKontakt = true; } else R.inKontakt = false;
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
  const neu = Math.min(7, Math.max(3, Math.round(basis * dpr)));
  if (neu !== kachelSkala) { kachelSkala = neu; kacheln.clear(); }
}
function zoomBasis() { return Math.min(vw, vh) / KAMERA_SICHT_M; }
function zeichne(dt) {
  const v = Math.hypot(R.vx, R.vy);
  const zSoll = zoomBasis() * (1 - Math.min(.16, v / 85));
  kam.z += (zSoll - kam.z) * Math.min(1, dt * 1.5);
  const vorX = R.x + R.vx * .9, vorY = R.y + R.vy * .9 + (document.body.classList.contains('touch') ? 0.10 * vh / kam.z : 0);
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
  ctx.save(); ctx.translate(R.x, R.y); ctx.rotate(R.kurs); ctx.scale(ROLLER_GRAFIK, ROLLER_GRAFIK);
  ctx.strokeStyle = 'rgba(255,248,220,' + (.55 + .3 * Math.sin(performance.now() / 180)).toFixed(2) + ')'; ctx.lineWidth = .12; ctx.beginPath(); ctx.arc(0, 0, 1.45, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(15,10,8,.45)'; ctx.beginPath(); ctx.ellipse(.25, .35, 1.05, .45, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b1b1d'; ctx.fillRect(.55, -.12, .55, .24); ctx.fillRect(-1.05, -.13, .5, .26);           // Räder
  ctx.fillStyle = '#7fd6bd'; ctx.strokeStyle = '#132622'; ctx.lineWidth = .08;
  ctx.beginPath(); ctx.moveTo(1.0, 0); ctx.quadraticCurveTo(.85, -.34, .2, -.33); ctx.lineTo(-.85, -.3); ctx.quadraticCurveTo(-1.1, 0, -.85, .3); ctx.lineTo(.2, .33); ctx.quadraticCurveTo(.85, .34, 1.0, 0); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = .1; ctx.beginPath(); ctx.moveTo(.72, -.42); ctx.lineTo(.72, .42); ctx.stroke(); // Lenker
  ctx.fillStyle = '#c84a3a'; ctx.beginPath(); ctx.ellipse(-.25, 0, .36, .3, 0, 0, 7); ctx.fill();           // Fahrer
  ctx.fillStyle = '#f4f1e6'; ctx.strokeStyle = '#222'; ctx.lineWidth = .06; ctx.beginPath(); ctx.arc(-.12, 0, .2, 0, 7); ctx.fill(); ctx.stroke(); // Helm
  ctx.fillStyle = '#fff8c8'; ctx.beginPath(); ctx.arc(1.02, 0, .08, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- Eingabe ----------
const TASTEN = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake' };
window.addEventListener('keydown', (e) => { const t = TASTEN[e.code]; if (t) { eingabe.tasten.add(t); e.preventDefault(); } if (e.code === 'KeyR') rollerStart(); if (e.code === 'KeyM') $('mini').style.display = $('mini').style.display === 'none' ? '' : 'none'; });
window.addEventListener('keyup', (e) => { const t = TASTEN[e.code]; if (t) eingabe.tasten.delete(t); });
window.addEventListener('blur', () => eingabe.tasten.clear());
function touchAn() { document.body.classList.add('touch'); }
if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) touchAn();
window.addEventListener('touchstart', touchAn, { passive: true, once: true });
function knopf(id, feld) { const el = $(id); const an = (e) => { e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId); eingabe[feld] = 1; el.classList.add('an'); }; const aus = (e) => { e.preventDefault(); eingabe[feld] = 0; el.classList.remove('an'); };
  el.addEventListener('pointerdown', an); el.addEventListener('pointerup', aus); el.addEventListener('pointercancel', aus); el.addEventListener('lostpointercapture', aus); }
knopf('gas', 'touchGas'); knopf('bremse', 'touchBremse');
(function stick() {
  const zone = $('stickzone'), basis = $('stickbasis'), kn = $('stickknopf'); let id = null, mx = 0, my = 0;
  const setz = (e) => { let dx = e.clientX - mx, dy = e.clientY - my; const l = Math.hypot(dx, dy), max = 50; if (l > max) { dx *= max / l; dy *= max / l; }
    kn.style.transform = `translate(${dx}px,${dy}px)`; eingabe.touchLenk = Math.abs(dx) < 6 ? 0 : dx / max; eingabe.touchStickGas = dy < -14 ? Math.min(1, -dy / max) : 0; };
  zone.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; zone.setPointerCapture && zone.setPointerCapture(id); const r = basis.getBoundingClientRect(); mx = r.left + r.width / 2; my = r.top + r.height / 2; setz(e); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) setz(e); });
  const ende = (e) => { if (e.pointerId !== id) return; id = null; kn.style.transform = ''; eingabe.touchLenk = 0; eingabe.touchStickGas = 0; };
  zone.addEventListener('pointerup', ende); zone.addEventListener('pointercancel', ende);
})();
$('neustart').addEventListener('click', () => rollerStart());
['gesturestart', 'contextmenu'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));

// ---------- Schleife ----------
let zuletzt = 0, akku = 0, fpsZeit = 0, fpsZaehl = 0, hudZeit = 0;
function schleife(t) {
  const dt = Math.min(.1, (t - zuletzt) / 1000 || 0); zuletzt = t;
  akku += dt; const SCHRITT = 1 / 60; let n = 0; while (akku >= SCHRITT && n < 6) { physik(SCHRITT); autosBewegen(SCHRITT); akku -= SCHRITT; n++; } if (n === 6) akku = 0;
  zeichne(dt);
  spiel.frames++; fpsZaehl++; fpsZeit += dt; if (fpsZeit >= 1) { spiel.fps = Math.round(fpsZaehl / fpsZeit); fpsZaehl = 0; fpsZeit = 0; if (spiel.zeigFps) $('fps').textContent = spiel.fps + ' fps'; }
  hudZeit += dt; if (hudZeit > .1) { hudZeit = 0; $('kmh').textContent = Math.round(Math.abs(R.v) * 3.6); const s = R.strasse; if ($('strasse').textContent !== s) $('strasse').textContent = s; zeichneMini(); }
  if (!spiel.bereit) { spiel.bereit = true; spiel.ladeMs = Math.round(performance.now()); $('laden').classList.add('weg'); }
  requestAnimationFrame(schleife);
}
// Test-Schnittstelle (nur lesen bzw. Position setzen; keine Netzwerkfunktion)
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
