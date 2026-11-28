// V6.1 Korr. 13:49 (Aufgabe 2): Nachher-Bilder 390x844 (DPR 2) an Alfreds fünf Fundstellen, jeweils per ?pos= angefahren.
// Bei Santa Caterina, Municipio, Via Roma und Corso fährt der Roller danach 45 Schritte mit Gas (echte physik()) gegen/durch die Stelle.
// Aufruf: node bilder_pos_v61.js <Basis-URL> <Ordner>
const { chromium } = require('playwright'); const fs = require('fs');
const [B, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const R2D = 180 / Math.PI;
const ORTE = [
  { n: '1_via_roma_personen', pos: '1317,1008,-100', sim: 40 },   // Alfreds Via-Roma-Stelle (Bild 4_personen_via_roma...): Platz mit 3 Bäumen links, gelber Parker, Straße nach Norden
  { n: '2_santa_caterina_dach', pos: '1301.4,1032.1,180', sim: 45 },
  { n: '3_corso_parker', pos: '1278.5,1101,' + (2.4 * R2D).toFixed(0), sim: 30 },
  { n: '4_municipio_eingang', pos: '1494.3,885.4,-150', sim: 0 },   // Via Belvedere NE des Municipio-Durchgangs (Alfreds Bild 3_municipio_..._auf_dach_rand), Fahrt nach SW an die Hauskante
  { n: '5_dachszene_1_katze', pos: '1237.2,648.2,0', sim: 0 },
];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const erg = [];
  for (const o of ORTE) { const url = B + '?seed=1&verkehr=0&pos=' + o.pos + '&fps=1';
    await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(500);
    const r = await p.evaluate((sim) => { const S = __spiel, R = S.roller; const s0 = [R.x, R.y]; if (sim) { S.simSchritte(sim, ['up']); } const v = Math.hypot(R.vx, R.vy); const c = Math.cos(R.kurs), s = Math.sin(R.kurs);
      const um = [[1.24, 0], [.72, .52], [.72, -.52], [-1.05, 0]].map(([u, w]) => S.inGebRoh(R.x + u * c - w * s, R.y + u * s + w * c));
      const D = S.daten(); const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
      let tiefe = 0; for (const [u, w] of [[1.24, 0], [.9, .55], [.9, -.55], [.72, .52], [.72, -.52], [0, .5], [0, -.5], [-1.05, 0]]) { const px = R.x + u * c - w * s, py = R.y + u * s + w * c; if (!S.inGebRoh(px, py)) continue; let m = 1e9; for (const g of D.gebaeude) { const q = g.p; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; m = Math.min(m, seg(px, py, q[i], q[i + 1], q[j], q[j + 1])); } } tiefe = Math.max(tiefe, m); }
      return { start: s0, x: R.x, y: R.y, v_kmh: +(v * 3.6).toFixed(1), mitte_im_haus: S.inGebRoh(R.x, R.y), umriss_im_haus: um.filter(Boolean).length, grafik_tiefe_im_dach_m: +tiefe.toFixed(2), passage: S.inPassage(R.x, R.y), fehler: S.fehler.slice(), pos_text: document.getElementById('pos').textContent }; }, o.sim);
    await p.waitForTimeout(500);
    const hud = await p.evaluate(() => { const S = __spiel, R = S.roller; return { strasse: document.getElementById('strasse').textContent, kmh: document.getElementById('kmh').textContent, menschen_im_bild_15m: S.menschen.filter((m) => Math.hypot(m.x - R.x, m.y - R.y) < 15).length, parker_15m: S.parker.filter((m) => Math.hypot(m.x - R.x, m.y - R.y) < 15).length }; }); Object.assign(r, { hud }); const f = OUT + '/' + o.n + '.png'; await p.screenshot({ path: f }); erg.push({ ort: o.n, url, bild: f, ...r }); }
  fs.writeFileSync(OUT + '/bilder_pos.json', JSON.stringify(erg, null, 1)); console.log(JSON.stringify(erg.map((e) => [e.ort, e.hud, e.v_kmh, e.mitte_im_haus, e.umriss_im_haus, e.grafik_tiefe_im_dach_m, e.fehler.length]))); await b.close(); })();
