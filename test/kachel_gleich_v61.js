// Kachelprüfsummen (FNV-1a über alle 512×512 RGBA-Pixel) zweier Stände gegen ein Raster von Kacheln; Stände müssen dasselbe Handyprofil und dieselbe Kachelskala haben.
// Aufruf: node kachel_gleich_v61.js <URL A> <URL B> <Ausgabe.json> [Schritt=1]
const { chromium } = require('playwright'); const fs = require('fs'); const [A, B, OUT, STEP = '1'] = process.argv.slice(2);
(async () => { const b = await chromium.launch(); const mk = async (u) => { const p = await (await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, hasTouch: true, isMobile: true })).newPage(); await p.goto(u + (u.includes('?') ? '&' : '?') + 'seed=1&verkehr=0&parker=0'); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); return p; };
  const pa = await mk(A), pb = await mk(B);
  const g = await pa.evaluate(() => { const S = window.__spiel, k = S.zoomInfo(), km = 512 / k.kachelSkala, D = S.daten(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < S.v5().kern.length; i += 2) { x0 = Math.min(x0, S.v5().kern[i]); x1 = Math.max(x1, S.v5().kern[i]); y0 = Math.min(y0, S.v5().kern[i + 1]); y1 = Math.max(y1, S.v5().kern[i + 1]); } return { km, skala: k.kachelSkala, tx0: Math.floor(x0 / km), tx1: Math.floor(x1 / km), ty0: Math.floor(y0 / km), ty1: Math.floor(y1 / km) }; });
  const liste = []; for (let ty = g.ty0; ty <= g.ty1; ty += +STEP) for (let tx = g.tx0; tx <= g.tx1; tx += +STEP) liste.push([tx, ty]);
  const h = (p) => p.evaluate((l) => l.map(([x, y]) => window.__spiel.kachelHash(x, y)), liste); const ha = await h(pa), hb = await h(pb);
  const abw = liste.filter((_, i) => ha[i] !== hb[i]); const erg = { skala: g.skala, kachel_m: g.km, kacheln: liste.length, gleich: liste.length - abw.length, abweichend: abw.length, abweichende: abw.slice(0, 30) };
  fs.writeFileSync(OUT, JSON.stringify(erg, null, 1)); console.log(JSON.stringify(erg)); await b.close(); })();
