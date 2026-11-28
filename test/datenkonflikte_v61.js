// V6.1 Korr. 13:49 (Punkt 2): echte Datenkonflikte OSM-Straße gegen OSM-Gebäude (nur Messung, nichts wird verschoben).
// Je Fahrstraße ohne Durchgang (s.d leer): Rasterpunkte (0,5 m) im Band Mittellinie ± b/2, die in einem Gebäudeumriss liegen.
// Folge im Spiel: das Gebäude bleibt fest, die befahrbare Breite dort ist kürzer als die nominelle OSM-Breite.
// Aufruf: node datenkonflikte_v61.js <URL> <out.json>
const { chromium } = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const S = window.__spiel, D = S.daten(), R = 0.5, treffer = new Map(); let felder = 0;
    for (const s of D.strassen) { if (s.d || !s.b) continue;
      for (let k = 0; k < s.p.length - 2; k += 2) { const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay); if (!L) continue; const tx = (bx - ax) / L, ty = (by - ay) / L;
        for (let u = R / 2; u < L; u += R) for (let v = -s.b / 2 + R / 2; v < s.b / 2; v += R) { const x = ax + tx * u - ty * v, y = ay + ty * u + tx * v; felder++; const gi = S.inGebRoh(x, y);
          if (gi) { const key = gi + '|' + s.n + '|' + (s.id || ''); const e = treffer.get(key) || { geb: gi, strasse: s.n >= 0 ? D.namen[s.n] : '(ohne Namen)', weg: s.id || '', b: s.b, m2: 0, max_rand_m: 0, bsp: [+x.toFixed(1), +y.toFixed(1)] }; e.m2 += R * R; e.max_rand_m = Math.max(e.max_rand_m, +(s.b / 2 - Math.abs(v)).toFixed(2)); treffer.set(key, e); } } } }
    const liste = [...treffer.values()].sort((a, b) => b.m2 - a.m2);
    const jeStrasse = {}; for (const e of liste) jeStrasse[e.strasse] = +((jeStrasse[e.strasse] || 0) + e.m2).toFixed(2);
    return { felder, jeStrasse, konflikte: liste.length, gebaeude: new Set(liste.map((e) => e.geb)).size, m2: liste.reduce((a, e) => a + e.m2, 0), liste };
  });
  r.url = url; require('fs').writeFileSync(out, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ jeStrasse: Object.fromEntries(Object.entries(r.jeStrasse).sort((a, b) => b[1] - a[1]).slice(0, 12)), konflikte: r.konflikte, gebaeude: r.gebaeude, m2: r.m2, top: r.liste.slice(0, 8) }));
  await b.close();
})();
