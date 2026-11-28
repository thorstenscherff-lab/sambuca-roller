// Selbsttest Sambuca Roller V5 – Playwright, headless Chromium. Vergleich mit V5 (lokal, 2c80ee3 = live). Ergebnis: v5-test/ergebnis.json
// Start: python3 -m http.server 8769 im Ordner v5, python3 -m http.server 8768 im Ordner v4
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
// V5 wird für die Vergleichsfahrten ohne fahrenden Verkehr (?verkehr=0) und mit festem Seed geladen; parkende Autos sind dabei aktiv.
const V5 = process.env.V5_URL || 'http://127.0.0.1:8769/?seed=1&verkehr=0', V4 = process.env.V4_URL || 'http://127.0.0.1:8768/';
const W = require('./wenden.js');
const OUT = process.env.TEST_AUSGABE || path.join(__dirname, 'ergebnis');
fs.mkdirSync(OUT, { recursive: true });
const ERG = { zeit: new Date().toString(), pruefungen: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
const QUER = { ...HANDY, viewport: { width: 844, height: 390 } };
async function seite(browser, url, opt, video) {
  const o = { ...opt }; if (video) o.recordVideo = { dir: path.join(OUT, 'video-roh'), size: opt.viewport };
  const ctx = await browser.newContext(o); const p = await ctx.newPage();
  const log = { konsole: [], fehler: [], netzFehler: [] };
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.konsole.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => log.fehler.push(String(e))); p.on('requestfailed', (r) => log.netzFehler.push(r.url()));
  const t0 = Date.now(); await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 20000 });
  log.ladeMs = Date.now() - t0; return { ctx, p, log };
}
const zustand = (p) => p.evaluate(() => { const r = window.__spiel.roller; return { x: r.x, y: r.y, v: Math.hypot(r.vx, r.vy), vf: r.v, kurs: r.kurs, delta: r.delta || 0, kol: window.__spiel.kollisionen, fps: window.__spiel.fps }; });
async function fpsMessen(p, ms) { const f0 = await p.evaluate(() => window.__spiel.frames); const t0 = Date.now(); await sleep(ms); const f1 = await p.evaluate(() => window.__spiel.frames); return +((f1 - f0) / ((Date.now() - t0) / 1000)).toFixed(1); }
// Route Corso Umberto I (SW-Ende) -> Chiesa Madre über den OSM-Straßengraph (Dijkstra), identisch für V1 und V4
function route(D, von = [979.0, 1391.3], nach = [1671.7, 754.2]) {
  const G = D.graph, n = G.knoten.length, adj = G.knoten.map(() => []);
  G.kanten.forEach((e, i) => { let L = 0; for (let k = 0; k < e.p.length - 2; k += 2) L += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); adj[e.a].push([e.b, L, i, false]); adj[e.b].push([e.a, L, i, true]); });
  const nah = (x, y) => { let b = 0, bd = 1e9; G.knoten.forEach(([a, c], i) => { const d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = i; } }); return b; };
  const s = nah(...von), z = nah(...nach);
  const dist = new Array(n).fill(1e18), vor = new Array(n).fill(null); dist[s] = 0; const offen = new Set([s]);
  while (offen.size) { let u = null; for (const k of offen) if (u === null || dist[k] < dist[u]) u = k; offen.delete(u); if (u === z) break; for (const [v, L, ei, rueck] of adj[u]) if (dist[u] + L < dist[v]) { dist[v] = dist[u] + L; vor[v] = [u, ei, rueck]; offen.add(v); } }
  const kette = []; let u = z; while (u !== s) { const [w, ei, rueck] = vor[u]; const p = G.kanten[ei].p; const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]); if (rueck) pts.reverse(); kette.unshift(pts); u = w; }
  const pfad = []; for (const pts of kette) for (const q of pts) if (!pfad.length || Math.hypot(q[0] - pfad[pfad.length - 1][0], q[1] - pfad[pfad.length - 1][1]) > .1) pfad.push(q);
  let L = 0; for (let i = 1; i < pfad.length; i++) L += Math.hypot(pfad[i][0] - pfad[i - 1][0], pfad[i][1] - pfad[i - 1][1]);
  return { pfad, laenge: L, start: G.knoten[s], ziel: G.knoten[z] };
}
// Autopilot im Browser: V4 per Stick-Schnittstelle (gleicher Eingabeweg wie Touch-Stick), V1 per Tastaturereignissen (W/A/D/Leertaste)
async function schnellfahrt(p, R, art, maxS) {
  return p.evaluate(async ({ pfad, art, maxS, start }) => {
    const S = window.__spiel, r = S.roller; const k0 = S.kollisionen;
    const a = Math.atan2(pfad[3][1] - pfad[0][1], pfad[3][0] - pfad[0][0]);
    S.setzePose(pfad[0][0], pfad[0][1], a); await new Promise((res) => setTimeout(res, 800));
    const taste = (code, an) => window.dispatchEvent(new KeyboardEvent(an ? 'keydown' : 'keyup', { code }));
    let idx = 0; const t0 = performance.now(); let halt = 0, haltSeit = null, kontaktMs = 0, letzt = t0, vSumme = 0, n = 0, strecke = 0, px = r.x, py = r.y, vmin = 99; const spur = [];
    const gedrueckt = new Set(); const setze = (code, an) => { if (an && !gedrueckt.has(code)) { gedrueckt.add(code); taste(code, true); } if (!an && gedrueckt.has(code)) { gedrueckt.delete(code); taste(code, false); } };
    return await new Promise((fertig) => {
      const iv = setInterval(() => {
        const t = performance.now(), dt = t - letzt; letzt = t;
        while (idx < pfad.length - 1 && Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) < 7) idx++;
        // nächster Pfadpunkt nicht hinter dem Roller suchen (Fortschritt)
        for (let j = idx; j < Math.min(pfad.length, idx + 12); j++) if (Math.hypot(pfad[j][0] - r.x, pfad[j][1] - r.y) < Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) - 2) idx = j;
        const ziel = pfad[idx]; const dx = ziel[0] - r.x, dy = ziel[1] - r.y, l = Math.hypot(dx, dy) || 1;
        let diff = Math.atan2(dy, dx) - r.kurs; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        const v = Math.hypot(r.vx, r.vy);
        if (art === 'stick') { const m = Math.abs(diff) > .9 ? .55 : 1; S.stick(dx / l * m, dy / l * m); }
        else { setze('KeyW', !(Math.abs(diff) > 1.0 && v > 7)); setze('Space', Math.abs(diff) > 1.0 && v > 7); setze('KeyA', diff < -.08); setze('KeyD', diff > .08); }
        const sek = (t - t0) / 1000; vSumme += v; n++; strecke += Math.hypot(r.x - px, r.y - py); px = r.x; py = r.y;
        if (sek > 1.2) { vmin = Math.min(vmin, v); if (v < 1.0) { if (haltSeit === null) haltSeit = t; } else { if (haltSeit !== null && t - haltSeit >= 300) halt++; haltSeit = null; } }
        if (r.inKontakt) kontaktMs += dt;
        if (spur.length < 2000 && n % 6 === 0) spur.push([+r.x.toFixed(1), +r.y.toFixed(1), +v.toFixed(1)]);
        const amZiel = idx >= pfad.length - 1 && Math.hypot(pfad[pfad.length - 1][0] - r.x, pfad[pfad.length - 1][1] - r.y) < 8;
        if (amZiel || sek > maxS) { clearInterval(iv); if (haltSeit !== null && t - haltSeit >= 300) halt++; if (art === 'stick') S.stick(0, 0); else for (const c of [...gedrueckt]) setze(c, false);
          fertig({ erreicht: amZiel, zeit_s: +sek.toFixed(1), strecke_m: +strecke.toFixed(0), schnitt_kmh: +(vSumme / n * 3.6).toFixed(1), haltepunkte: halt, kollisionen: S.kollisionen - k0, wandkontakt_s: +(kontaktMs / 1000).toFixed(1), fortschritt_punkte: idx + '/' + (pfad.length - 1), spur }); }
      }, 16);
    });
  }, { pfad: R.pfad, art, maxS, start: R.start });
}
// Gleit-Test: schräg (25°) gegen eine lange gerade Hauswand
// fps-Vergleich V4/V5/V5 mit Verkehr: gleiche Route (Corso -> Chiesa Madre), Anzeige-fps je Sekunde, 2 Durchgänge je Version
(async () => { const browser = await chromium.launch({ args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] }); const out = {};
  for (const [name, url] of [['v4', V4], ['v5_ohne_verkehr', V5], ['v5_mit_verkehr', 'http://127.0.0.1:8769/?seed=1']]) { out[name] = [];
    for (let d = 0; d < 2; d++) { const S = await seite(browser, url, HANDY, false); const D = await S.p.evaluate(() => window.__spiel.daten()); const R = route(D); await sleep(800);
      const ruhe = await fpsMessen(S.p, 3000); const fl = []; const iv = setInterval(async () => { try { fl.push(await S.p.evaluate(() => window.__spiel.fps)); } catch (_) {} }, 1000);
      const f = await schnellfahrt(S.p, R, 'stick', 150); clearInterval(iv); const fs2 = fl.slice(1);
      out[name].push({ fps_ruhe: ruhe, fahrt_fps_schnitt: +(fs2.reduce((a, b) => a + b, 0) / fs2.length).toFixed(1), fahrt_fps_min: Math.min(...fs2), zeit_s: f.zeit_s, kollisionen: f.kollisionen, erreicht: f.erreicht, fehler: S.log.fehler }); await S.ctx.close(); } }
  fs.writeFileSync(path.join(OUT, 'fps_vergleich.json'), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out)); await browser.close(); })();
