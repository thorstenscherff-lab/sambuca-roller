// V5b (t946u): Maßstab Roller/Auto – Nahaufnahme V4 und V5 nebeneinander (Roller neben einem Auto)
const { chromium } = require('playwright'); const path = require('path'); const OUT = process.env.TEST_AUSGABE || path.join(__dirname, 'ergebnis');
(async () => { const b = await chromium.launch(); const opt = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
  for (const [v, u] of [['v5', 'http://127.0.0.1:8769/?seed=7&verkehr=0'], ['v4', 'http://127.0.0.1:8768/']]) { const c = await b.newContext(opt); const p = await c.newPage(); await p.goto(u); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
    const r = await p.evaluate(async (v) => { const S = window.__spiel; let o; if (v === 'v5') o = S.parker.find((q) => q.fest); else { const a = S.autos[0]; o = { x: a.x, y: a.y, k: a.kurs }; S.autos.forEach((q) => { q.vmax = 0; q.v = 0; }); }
      S.setzePose(o.x - Math.sin(o.k) * 1.9, o.y + Math.cos(o.k) * 1.9, o.k); await new Promise((r) => setTimeout(r, 4000)); const k = S.kamera; return { z: k.z, px: [(o.x - k.x) * k.z + innerWidth / 2, (o.y - k.y) * k.z + innerHeight / 2] }; }, v);
    await p.screenshot({ path: path.join(OUT, `massstab_${v}.png`), clip: { x: Math.max(0, r.px[0] - 90), y: Math.max(0, r.px[1] - 90), width: 180, height: 180 } }); console.log(v, JSON.stringify(r)); await c.close(); }
  await b.close(); })();
