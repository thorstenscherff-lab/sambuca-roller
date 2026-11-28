// D: Ruckeln, für alle Versionen gleich gemessen: Fahrt über dieselbe feste Route (Corso, 979/1391 → 1672/754, Autopilot über den Stick), Hochformat 390×844,
// CPU-Drosselung 4× und 6×, devicePixelRatio 2 und 3. Rahmenzeiten extern über requestAnimationFrame-Abstände (gleiche Methode für V4–V6.1), Long Tasks > 50 ms.
// Aufruf: node ruckeln_extern_v61.js <Ausgabe.json> "<name>=<url>" ... (optional env DPRS=2,3 RATES=4,6 DAUER=20)
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2]; const VERS = process.argv.slice(3).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
const DPRS = (process.env.DPRS || '2.75').split(',').map(Number), RATES = (process.env.RATES || '4,6').split(',').map(Number), DAUER = +(process.env.DAUER || 20);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function stat(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; return { n: s.length, mean: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p50: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), max: +s[s.length - 1].toFixed(1) }; }
function route(D, von, nach, erlaubt) { const G = D.graph, n = G.knoten.length, adj = G.knoten.map(() => []);
  G.kanten.forEach((e, i) => { if (erlaubt && !erlaubt[i]) return; let L = 0; for (let k = 0; k < e.p.length - 2; k += 2) L += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); adj[e.a].push([e.b, L, i, false]); adj[e.b].push([e.a, L, i, true]); });
  const nah = (x, y) => { let b = 0, bd = 1e9; G.knoten.forEach(([a, c], i) => { if (!adj[i].length) return; const d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = i; } }); return b; }; const s = nah(...von), z = nah(...nach);
  const dist = new Array(n).fill(1e18), vor = new Array(n).fill(null); dist[s] = 0; const offen = new Set([s]);
  while (offen.size) { let u = null; for (const k of offen) if (u === null || dist[k] < dist[u]) u = k; offen.delete(u); if (u === z) break; for (const [v, L, ei, rueck] of adj[u]) if (dist[u] + L < dist[v]) { dist[v] = dist[u] + L; vor[v] = [u, ei, rueck]; offen.add(v); } }
  const kette = []; let u = z; while (u !== s) { const [w, ei, rueck] = vor[u]; const p = G.kanten[ei].p; const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]); if (rueck) pts.reverse(); kette.unshift(pts); u = w; }
  const pfad = []; for (const pts of kette) for (const q of pts) if (!pfad.length || Math.hypot(q[0] - pfad[pfad.length - 1][0], q[1] - pfad[pfad.length - 1][1]) > .1) pfad.push(q); return pfad; }
(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
  const tmp = await browser.newPage(); await tmp.goto('http://127.0.0.1:8770/?seed=1&verkehr=0'); await tmp.waitForFunction(() => window.__spiel && window.__spiel.bereit); const D = await tmp.evaluate(() => window.__spiel.daten()); const KIK = await tmp.evaluate(() => window.__spiel.v5().kante_im_kern); const t2 = await browser.newPage(); await t2.goto('http://127.0.0.1:8770/?rand=s&seed=1&verkehr=0'); await t2.waitForFunction(() => window.__spiel && window.__spiel.bereit); const KIKS = await t2.evaluate(() => window.__spiel.v5().kante_im_kern); await t2.close(); await tmp.close();
  // Route nur über Kanten, die in V6 und V6.1 ganz im Spielfeld liegen (V4/V5 fahren dieselbe Route); Start Corso Süd → Corso Nord
  let pfad = process.env.ROUTE === 'madrice' ? route(D, D.start, [1671.7, 754.2], KIKS) : route(D, [1080.7, 1291.2], [1539.2, 753.6], KIK); if (process.env.ROUTE === 'madrice') { const r0 = pfad.slice(); for (let q = 0; q < 6; q++) pfad = pfad.concat(q % 2 ? r0 : r0.slice().reverse().slice(1)); } const erg = { zeit: new Date().toString(), route_punkte: pfad.length, route_laenge_m: Math.round(pfad.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - pfad[i - 1][0], q[1] - pfad[i - 1][1]) : 0), 0)), dauer_s: DAUER, laeufe: [] };
  for (const [name, url] of VERS) for (const dpr of DPRS) for (const rate of RATES) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 11; Pixel 4a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36' }); const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
    await p.addInitScript(() => { window.__ft = []; window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch (e) { } });
    await p.goto(url + (url.includes('?') ? '&' : '?') + 'seed=1', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
    await sleep(1500); await p.evaluate(({ pfad }) => { const S = window.__spiel; const a = Math.atan2(pfad[3][1] - pfad[0][1], pfad[3][0] - pfad[0][0]); S.setzePose(pfad[0][0], pfad[0][1], a); }, { pfad }); await sleep(2500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await p.evaluate(({ pfad }) => { window.__ft = []; window.__lt = []; let last = performance.now(); const tick = (t) => { window.__ft.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
      const S = window.__spiel, r = S.roller; let idx = 0; window.__x0 = [r.x, r.y]; window.__iv = setInterval(() => { while (idx < pfad.length - 1 && Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) < 7) idx++; const z = pfad[idx], dx = z[0] - r.x, dy = z[1] - r.y, l = Math.hypot(dx, dy) || 1; let df = Math.atan2(dy, dx) - r.kurs; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; const m = Math.abs(df) > .9 ? .55 : 1; S.stick(dx / l * m, dy / l * m); }, 16); }, { pfad });
    await sleep(DAUER * 1000);
    const r = await p.evaluate(() => { clearInterval(window.__iv); window.__spiel.stick(0, 0); const rr = window.__spiel.roller; return { ft: window.__ft.slice(1), lt: window.__lt, x: rr.x, y: rr.y, x0: window.__x0, frames: window.__spiel.frames }; });
    const weg = Math.hypot(r.x - r.x0[0], r.y - r.x0[1]); const jank = r.ft.filter((v) => v > 50).length; const nBei = r.ft.length;
    erg.laeufe.push({ version: name, dpr, cpu: rate, rahmen_ms: stat(r.ft), rahmen_n: nBei, ruckler_ueber_50ms: jank, ruckler_je_min: +(jank / (DAUER / 60)).toFixed(1), longtasks_ueber_50ms: r.lt.filter((v) => v > 50).length, fps_mittel: +(nBei / (r.ft.reduce((a, b) => a + b, 0) / 1000)).toFixed(1), luftlinie_m: +weg.toFixed(0), fehler });
    const L = erg.laeufe[erg.laeufe.length - 1]; console.log(name, 'dpr', dpr, 'cpu', rate, JSON.stringify(L.rahmen_ms), 'ruckler>50', jank, 'weg', L.luftlinie_m);
    await ctx.close(); fs.writeFileSync(OUT, JSON.stringify(erg, null, 1));
  }
  await browser.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
