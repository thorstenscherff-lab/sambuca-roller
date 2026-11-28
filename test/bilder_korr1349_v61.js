// V6.1 Korr. 13:49: Belegbilder vorher/nachher an Alfreds Orten. Roller fährt mit echter physik() schräg an die Wand bzw. in den Durchgang,
// dann Bildschirmfoto im Fahrzoom (1920 x 1072 wie Alfreds Bilder). Aufruf: node bilder_korr1349_v61.js <URL> <Ordner> <vorher|nach>
const { chromium } = require('playwright'); const fs = require('fs');
const [URL, OUT, TAG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const ORTE = [
  { n: 'santa_caterina_wand_schraeg', pos: 'sc', sim: 45 },
  { n: 'municipio_eingang', pos: 'muni', sim: 60 },
  { n: 'via_roma_lokal', x: 1405.0, y: 979.0, k: 2.2, sim: 30 },
  { n: 'corso_gruppe_parker', x: 1278.5, y: 1101.0, k: 2.4, sim: 30 },
];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1072 } });
  await p.goto(URL + '?seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  const erg = [];
  for (const o of ORTE) {
    const r = await p.evaluate((o) => { const S = __spiel, R = S.roller, D = S.daten(); S.neustart(1); let x = o.x, y = o.y, k = o.k;
      if (o.pos === 'sc') { const g = D.gebaeude.find((g) => g.i === 238053634), q = g.p; let best = null; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length, mx = (q[i] + q[j]) / 2, my = (q[i + 1] + q[j + 1]) / 2, d = Math.hypot(mx - 1299.9, my - 1032.1); if (!best || d < best.d) best = { d, mx, my, tx: q[j] - q[i], ty: q[j + 1] - q[i + 1] }; }
        const l = Math.hypot(best.tx, best.ty), tx = best.tx / l, ty = best.ty / l; let nx = ty, ny = -tx; if (S.inGebRoh(best.mx + nx * .5, best.my + ny * .5)) { nx = -nx; ny = -ny; }
        x = best.mx + nx * 2.2 - tx * 3; y = best.my + ny * 2.2 - ty * 3; k = Math.atan2(-ny, -nx) + 1.0 * (Math.atan2(ty, tx) - Math.atan2(-ny, -nx) > 0 ? 1 : -1); k = Math.atan2(ty, tx) - .45 * Math.sign(Math.sin(Math.atan2(-ny, -nx) - Math.atan2(ty, tx))) * -1; }
      if (o.pos === 'muni') { const mu = D.wahrzeichen.find((w) => w.n === 'Municipio'); const pas = D.strassen.filter((s) => s.d).map((s) => [s, Math.min(...[0, s.p.length - 2].map((q) => Math.hypot(s.p[q] - mu.c[0], s.p[q + 1] - mu.c[1])))]).sort((a, b) => a[1] - b[1])[0][0];
        const e0 = [pas.p[0], pas.p[1]], e1 = [pas.p[2], pas.p[3]], l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]); const ax = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]); k = ax + .35; x = e0[0] - Math.cos(ax) * 4 - Math.cos(ax + Math.PI / 2) * (pas.b / 2 + 1.2); y = e0[1] - Math.sin(ax) * 4 - Math.sin(ax + Math.PI / 2) * (pas.b / 2 + 1.2); }
      Object.assign(R, { x, y, kurs: k, vx: 0, vy: 0, delta: 0, lenk: 0, wendet: false }); S.simSchritte(o.sim, ['up']); const v = Math.hypot(R.vx, R.vy); R.vx = R.vy = 0;
      S.kamera.x = R.x; S.kamera.y = R.y; S.setzeZoom(1.25);
      const c = Math.cos(R.kurs), s = Math.sin(R.kurs); const um = [[1.24, 0], [.72, .52], [.72, -.52], [-1.05, 0]].map(([u, w]) => S.inGebRoh(R.x + u * c - w * s, R.y + u * s + w * c));
      return { x: R.x, y: R.y, kurs: R.kurs, v, mitte_im_haus: S.inGebRoh(R.x, R.y), umriss_im_haus: um.filter(Boolean).length, passage: S.inPassage(R.x, R.y) }; }, o);
    await p.waitForTimeout(500); const f = OUT + '/' + TAG + '_' + o.n + '.png'; await p.screenshot({ path: f }); erg.push({ ort: o.n, bild: f, ...r });
  }
  fs.writeFileSync(OUT + '/' + TAG + '_bilder.json', JSON.stringify(erg, null, 1)); console.log(JSON.stringify(erg)); await b.close(); })();
