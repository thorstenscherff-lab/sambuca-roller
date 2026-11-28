// V5: Nahaufnahmen je Dachszene, Menschen vor Bars, parkende Autos vor Geschäften, Spielfeldrand. Ausgabe: TEST_AUSGABE
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.env.V5_URL || 'http://127.0.0.1:8769/'; const OUT = process.env.TEST_AUSGABE || 'ergebnis'; fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const p = await c.newPage();
  const err = []; p.on('pageerror', (e) => err.push(String(e)));
  await p.goto(URL + '?seed=11'); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(800);
  const V = await p.evaluate(() => { const V = window.__spiel.v5(); return { dach: V.dachszenen, menschen: V.menschen, poi: V.pois, poiAutos: V.poi_autos }; });
  const liste = {}; for (const d of V.dach) (liste[d.s] = liste[d.s] || []).push(d);
  const erg = { szenen: {}, fehler: err };
  for (const [sz, ds] of Object.entries(liste)) { const d = ds[0];
    await p.evaluate(([x, y]) => window.__spiel.setzePose(x, y + 7, -1.57), d.c); await p.waitForTimeout(1300);
    const pos = await p.evaluate(([x, y]) => { const S = window.__spiel, k = S.kamera; return [(x - k.x) * k.z + innerWidth / 2, (y - k.y) * k.z + innerHeight / 2, k.z]; }, d.c);
    const r = Math.max(70, d.g * pos[2] * 1.6); await p.screenshot({ path: path.join(OUT, `v5_dach_${sz}.png`), clip: { x: Math.max(0, pos[0] - r), y: Math.max(0, pos[1] - r), width: 2 * r, height: 2 * r } });
    erg.szenen[sz] = { anzahl: ds.length, orte: ds.map((q) => ({ c: q.c, ll: null, osm_gebaeude: q.geb })) };
    for (const q of erg.szenen[sz].orte) q.ll = await p.evaluate(([x, y]) => window.__spiel.w2ll ? window.__spiel.w2ll(x, y) : null, q.c); }
  // Menschen vor einer Bar und POI-Autos
  const m = V.menschen[0]; await p.evaluate(([x, y]) => window.__spiel.setzePose(x, y + 5, -1.57), m.c); await p.waitForTimeout(1300); await p.screenshot({ path: path.join(OUT, 'v5_menschen_vor_bar.png') });
  const a = V.poiAutos[0]; await p.evaluate(([x, y]) => window.__spiel.setzePose(x, y + 5, -1.57), a.c); await p.waitForTimeout(1300); await p.screenshot({ path: path.join(OUT, 'v5_parker_vor_geschaeft.png') });
  fs.writeFileSync(path.join(OUT, 'szenen.json'), JSON.stringify(erg, null, 1)); console.log(JSON.stringify(Object.fromEntries(Object.entries(erg.szenen).map(([k, v]) => [k, v.anzahl]))), err);
  await b.close(); })();
