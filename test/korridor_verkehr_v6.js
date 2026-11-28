// Verkehr auf dem Korridor: 60 s beobachten, Seeds 1–5, keine Dauerblockade (Fahrzeug >20 s unbewegt auf dem Korridor).
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', '..', 'v6-test', 'korridor');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const erg = { zeit: new Date().toString(), seeds: [] };
  for (const sd of [1, 2, 3, 4, 5]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
    await p.goto('http://127.0.0.1:8770/?seed=' + sd, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 20000 });
    const r = await p.evaluate(async () => {
      const S = window.__spiel, D = S.daten();
      // Korridor-Mittel: Accursio-Einmündung
      // Spieler aus dem Korridor, sonst halten die KI-Fahrzeuge vor ihm
      S.setzePose(1198, 731, 0);
      const namen = ['Via Accursio Miraglia', 'Strada Comunale Madrice', 'Piazza Duomo', 'Via Belvedere', 'Piazza Baldi Centellis', 'Strada Comunale Delfino'];
      const warte = (ms) => new Promise((res) => setTimeout(res, ms));
      const still = new Map(); let dauerblock = 0; const samples = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 60000) {
        const autos = S.autos || [];
        let aufKor = 0, still20 = 0;
        for (const a of autos) {
          const auf = namen.some((n) => (a.strasse === n) || (D.namen && false)) || (a.x > 1600 && a.x < 1750 && a.y > 600 && a.y < 790);
          if (!auf) { still.delete(a); continue; }
          aufKor++;
          const v = Math.hypot(a.vx || 0, a.vy || 0, a.v || 0);
          const st = still.get(a) || { t: 0, x: a.x, y: a.y };
          if (Math.hypot(a.x - st.x, a.y - st.y) < 1.0) st.t += 1; else { st.t = 0; st.x = a.x; st.y = a.y; }
          still.set(a, st);
          if (st.t >= 20) still20++;
        }
        if (still20) dauerblock++;
        samples.push({ t: +((performance.now() - t0) / 1000).toFixed(1), aufKor, still20, nAutos: autos.length });
        await warte(1000);
      }
      return { nAutos: (S.autos || []).length, samples, sekunden_mit_stillstand20: dauerblock };
    });
    await p.screenshot({ path: path.join(OUT, `seed${sd}_60s.png`) });
    erg.seeds.push({ seed: sd, ...r, fehler });
    console.log('seed', sd, 'still20s', r.sekunden_mit_stillstand20, 'autos', r.nAutos, 'fehler', fehler.length);
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'verkehr.json'), JSON.stringify(erg, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
