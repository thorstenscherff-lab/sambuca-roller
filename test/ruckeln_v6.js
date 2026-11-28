// Ruckeln: CPU-Drosselung 1x/4x/6x, Kostenanteile, V5 / V6 opt=0 / V6 opt an. Fahrt entlang Corso, Portrait.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const OUT = path.join(process.env.TEST_AUSGABE || path.join(__dirname, '..', '..', 'v6-test'), 'ruckeln');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
const URLS = [
  ['v5', 'http://127.0.0.1:8769/?seed=1'],
  ['v6_opt0', 'http://127.0.0.1:8770/?seed=1&opt=0'],
  ['v6', 'http://127.0.0.1:8770/?seed=1'],
];
function kenntnis(arr) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  return { n: s.length, mean: +mean.toFixed(2), p50: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), max: +s[s.length - 1].toFixed(2) };
}
(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
  const erg = { zeit: new Date().toString(), laeufe: [] };
  for (const [name, url] of URLS) {
    for (const rate of [1, 4, 6]) {
      const ctx = await browser.newContext(HANDY); const p = await ctx.newPage();
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
      const t0 = Date.now();
      await p.goto(url, { waitUntil: 'load' });
      await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 25000 });
      const ladeMs = Date.now() - t0;
      // Kacheln am Start anwärmen
      await sleep(1200);
      // Pose auf dem Corso, freie Gerade, Kurs nach SW-NE der Strecke
      await p.evaluate(() => { const S = window.__spiel; S.setzePose(1080, 1200, -0.85); });
      await sleep(2000); // Kacheln am neuen Ort anwärmen
      const hatProfil = await p.evaluate(() => !!window.__spiel.profilStart);
      if (hatProfil) await p.evaluate(() => window.__spiel.profilStart());
      const f0 = await p.evaluate(() => window.__spiel.frames);
      const tF0 = Date.now();
      await p.evaluate(() => { const S = window.__spiel, k = S.roller.kurs; S.stick(Math.cos(k), Math.sin(k)); });
      await sleep(8000);
      await p.evaluate(() => window.__spiel.stick(0, 0));
      const tF1 = Date.now();
      const f1 = await p.evaluate(() => window.__spiel.frames);
      const fps = +((f1 - f0) / ((tF1 - tF0) / 1000)).toFixed(2);
      let profil = null, rahmen = [];
      if (hatProfil) {
        profil = await p.evaluate(() => window.__spiel.profilStand());
        rahmen = profil.rahmen || [];
        delete profil.rahmen;
        const sum = (profil.physikMs + profil.autosMs + profil.zeichneMs + profil.tonMs) || 1;
        profil.anteile = {
          physik: +(100 * profil.physikMs / sum).toFixed(1),
          autos: +(100 * profil.autosMs / sum).toFixed(1),
          zeichne: +(100 * profil.zeichneMs / sum).toFixed(1),
          ton: +(100 * profil.tonMs / sum).toFixed(1),
          kachelMs: profil.kachelMs,
          kachelN: profil.kachelN,
          kachelInZeichne_pct: profil.zeichneMs ? +(100 * profil.kachelMs / profil.zeichneMs).toFixed(1) : null,
        };
      } else {
        // V5: Rahmenzeiten über fps-Anzeige und frames; grobe Schätzung 1000/fps
        const fpsHud = await p.evaluate(() => window.__spiel.fps);
        rahmen = [];
        profil = { hinweis: 'V5 hat keine Rahmen-Profilsonden', fpsHud };
      }
      const rahmenStat = kenntnis(rahmen);
      await p.screenshot({ path: path.join(OUT, `${name}_cpu${rate}.png`) });
      const z = await p.evaluate(() => { const r = window.__spiel.roller; return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), kmh: +(Math.hypot(r.vx, r.vy) * 3.6).toFixed(1), fps: window.__spiel.fps, version: window.__spiel.version }; });
      erg.laeufe.push({ name, url, cpu: rate, ladeMs, fps_fahrt: fps, frames: f1 - f0, dauer_ms: tF1 - tF0, rahmen_ms: rahmenStat, profil, pose_ende: z, fehler });
      console.log(name, 'cpu', rate, 'fps', fps, 'p95', rahmenStat && rahmenStat.p95, 'fehler', fehler.length);
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'ruckeln.json'), JSON.stringify(erg, null, 1));
  console.log(JSON.stringify(erg, (k, v) => k === 'rahmen' ? undefined : v, 1));
  await browser.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
