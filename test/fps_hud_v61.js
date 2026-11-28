// V6.1 Korr. 17:55: Bildrate 390x844 (DPR 2, Touch), ?fps=1, MIT Verkehr, Fahrt ab Alfreds Corso-Stelle Richtung Nordost (Stick), DAUER s.
// Liest die HUD-Anzeige (#fps) aus dem DOM am Ende und misst extern die rAF-Abstände. Aufruf: [DAUER=20] node fps_hud_v61.js <Basis-URL> <out.json> [Name]
const { chromium } = require('playwright'); const fs = require('fs'); const DAUER = +(process.env.DAUER || 20);
const stat = (a) => { const s = a.slice().sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; return { n: s.length, mean: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p50: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), max: +s[s.length - 1].toFixed(1) }; };
(async () => { const [BASIS, OUT, NAME] = process.argv.slice(2); const b = await chromium.launch(); const erg = { basis: BASIS, name: NAME || '', dauer_s: DAUER, laeufe: [] };
  for (const sd of [1, 2, 3]) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    await p.goto(BASIS + '?pos=1170.4,1203.5,0&fps=1&seed=' + sd, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(2000);
    await p.evaluate(() => { window.__ft = []; let last = performance.now(); const tick = (t) => { window.__ft.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
      const S = window.__spiel, R = S.roller; window.__iv = setInterval(() => { S.stick(Math.cos(-0.75), Math.sin(-0.75)); }, 50); });
    await p.waitForTimeout(DAUER * 1000);
    const r = await p.evaluate(() => { clearInterval(window.__iv); window.__spiel.stick(0, 0); return { ft: window.__ft.slice(1), hud_fps: document.getElementById('fps').innerText.replace(/\n/g, ' | '), hud_strasse: document.getElementById('strasse').textContent, hud_kmh: document.getElementById('kmh').textContent }; });
    const L = { seed: sd, hud_fps_ende: r.hud_fps, hud_strasse: r.hud_strasse, hud_kmh: r.hud_kmh, rahmen_ms: stat(r.ft), fps_mittel: +(r.ft.length / (r.ft.reduce((a, x) => a + x, 0) / 1000)).toFixed(1), ruckler_ueber_50ms: r.ft.filter((v) => v > 50).length };
    erg.laeufe.push(L); console.log(JSON.stringify(L)); await ctx.close(); }
  fs.writeFileSync(OUT, JSON.stringify(erg, null, 1)); await b.close(); })();
