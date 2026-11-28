// V6.1 Korr. 16:16: Orte aller Personen (Daten, Seed-unabhängig): nicht im/auf einem Gebäude (Dach), Abstand zum nächsten Haus, nicht auf der nominellen Fahrbahn,
// nicht in einer Dachszene, Anzahl, Verteilung. Aufruf: node personen_ort_v61.js <URL> <out.json>
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const [url, out] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(url + '?verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  const r = await p.evaluate(() => { const S = __spiel, D = S.daten(), V = S.v5(); const FAHR = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street']);
    const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
    const hausAbst = (x, y) => { let m = 1e9; for (const g of D.gebaeude) { const q = g.p; if (x < Math.min(...q.filter((_, i) => i % 2 === 0)) - 8) continue; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; m = Math.min(m, seg(x, y, q[i], q[i + 1], q[j], q[j + 1])); } } return m; };
    const L = (V.menschen || []).map((m) => { const x = m.c[0], y = m.c[1]; let fb = 1e9; for (const s of D.strassen) { if (!FAHR.has(s.c)) continue; for (let k = 0; k < s.p.length - 2; k += 2) fb = Math.min(fb, seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) - s.b / 2); }
      return { x, y, im_haus: S.inGebRoh(x, y) ? 1 : 0, haus_abstand: +hausAbst(x, y).toFixed(2), fahrbahn_rand: +fb.toFixed(2), in_szene: (V.dachszenen || []).some((d) => Math.hypot(d.c[0] - x, d.c[1] - y) < d.g * .6 + 1.2) ? 1 : 0 }; });
    return { anzahl: L.length, im_haus: L.filter((q) => q.im_haus).length, in_szene: L.filter((q) => q.in_szene).length, kleinster_hausabstand: Math.min(...L.map((q) => q.haus_abstand)), kleinster_abstand_zur_fahrbahnkante: Math.min(...L.map((q) => q.fahrbahn_rand)), liste: L }; });
  fs.writeFileSync(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify({ anzahl: r.anzahl, im_haus: r.im_haus, in_szene: r.in_szene, hausabst_min: r.kleinster_hausabstand, fahrbahnkante_min: r.kleinster_abstand_zur_fahrbahnkante })); await b.close(); })();
