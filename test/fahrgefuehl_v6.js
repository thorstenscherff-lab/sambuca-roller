// Fahrgefühl: Höchsttempo, Beschleunigung, Wenden, Gassenfahrt – V6 gegen V5, gleicher Seed, ohne Verkehr.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const W = require('./wenden.js');
const V6 = process.env.V6_URL || 'http://127.0.0.1:8770/?seed=1&verkehr=0';
const V5 = process.env.V5_URL || 'http://127.0.0.1:8769/?seed=1&verkehr=0';
const OUT = process.env.TEST_AUSGABE || path.join(__dirname, '..', '..', 'v6-test');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
async function seite(browser, url) {
  const ctx = await browser.newContext(HANDY); const p = await ctx.newPage();
  const log = { fehler: [] }; p.on('pageerror', (e) => log.fehler.push(String(e)));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 20000 });
  return { ctx, p, log };
}
function route(D, von, nach) {
  const G = D.graph, n = G.knoten.length, adj = G.knoten.map(() => []);
  G.kanten.forEach((e, i) => { let L = 0; for (let k = 0; k < e.p.length - 2; k += 2) L += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); adj[e.a].push([e.b, L, i, false]); adj[e.b].push([e.a, L, i, true]); });
  const nah = (x, y) => { let b = 0, bd = 1e9; G.knoten.forEach(([a, c], i) => { const d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = i; } }); return b; };
  const s = nah(...von), z = nah(...nach);
  const dist = new Array(n).fill(1e18), vor = new Array(n).fill(null); dist[s] = 0; const offen = new Set([s]);
  while (offen.size) { let u = null; for (const k of offen) if (u === null || dist[k] < dist[u]) u = k; offen.delete(u); if (u === z) break; for (const [v, L, ei, rueck] of adj[u]) if (dist[u] + L < dist[v]) { dist[v] = dist[u] + L; vor[v] = [u, ei, rueck]; offen.add(v); } }
  const kette = []; let u = z; while (u !== s) { const [w, ei, rueck] = vor[u]; const p = G.kanten[ei].p; const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]); if (rueck) pts.reverse(); kette.unshift(pts); u = w; }
  const pfad = []; for (const pts of kette) for (const q of pts) if (!pfad.length || Math.hypot(q[0] - pfad[pfad.length - 1][0], q[1] - pfad[pfad.length - 1][1]) > .1) pfad.push(q);
  let L = 0; for (let i = 1; i < pfad.length; i++) L += Math.hypot(pfad[i][0] - pfad[i - 1][0], pfad[i][1] - pfad[i - 1][1]);
  return { pfad, laenge: L };
}
async function schnellfahrt(p, R, maxS) {
  return p.evaluate(async ({ pfad, maxS }) => {
    const S = window.__spiel, r = S.roller; const k0 = S.kollisionen;
    const a = Math.atan2(pfad[3][1] - pfad[0][1], pfad[3][0] - pfad[0][0]);
    S.setzePose(pfad[0][0], pfad[0][1], a); await new Promise((res) => setTimeout(res, 600));
    let idx = 0; const t0 = performance.now(); let halt = 0, haltSeit = null, letzt = t0, vSumme = 0, n = 0, strecke = 0, px = r.x, py = r.y;
    return await new Promise((fertig) => {
      const iv = setInterval(() => {
        const t = performance.now();
        while (idx < pfad.length - 1 && Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) < 7) idx++;
        for (let j = idx; j < Math.min(pfad.length, idx + 12); j++) if (Math.hypot(pfad[j][0] - r.x, pfad[j][1] - r.y) < Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) - 2) idx = j;
        const ziel = pfad[idx]; const dx = ziel[0] - r.x, dy = ziel[1] - r.y, l = Math.hypot(dx, dy) || 1;
        let diff = Math.atan2(dy, dx) - r.kurs; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        const v = Math.hypot(r.vx, r.vy);
        const m = Math.abs(diff) > .9 ? .55 : 1; S.stick(dx / l * m, dy / l * m);
        const sek = (t - t0) / 1000; vSumme += v; n++; strecke += Math.hypot(r.x - px, r.y - py); px = r.x; py = r.y;
        if (sek > 1.2) { if (v < 1.0) { if (haltSeit === null) haltSeit = t; } else { if (haltSeit !== null && t - haltSeit >= 300) halt++; haltSeit = null; } }
        const amZiel = idx >= pfad.length - 1 && Math.hypot(pfad[pfad.length - 1][0] - r.x, pfad[pfad.length - 1][1] - r.y) < 8;
        if (amZiel || sek > maxS) { clearInterval(iv); if (haltSeit !== null && t - haltSeit >= 300) halt++; S.stick(0, 0);
          fertig({ erreicht: amZiel, zeit_s: +sek.toFixed(1), strecke_m: +strecke.toFixed(0), schnitt_kmh: +(vSumme / n * 3.6).toFixed(1), haltepunkte: halt, kollisionen: S.kollisionen - k0 }); }
      }, 16);
    });
  }, { pfad: R.pfad, maxS });
}
async function tempo(p) {
  const seg = await p.evaluate(() => { const D = window.__spiel.daten(), M = D.meta, Sp = window.__spiel; let best = null;
    for (const s of D.strassen) for (let k = 0; k < s.p.length - 2; k += 2) {
      const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay);
      if (L < 60) continue;
      let frei = true; for (let t = 0; t <= 1; t += .02) if (Sp.inGebaeude(ax + (bx - ax) * t, ay + (by - ay) * t)) frei = false;
      if (frei && Sp.imKern && !(Sp.imKern(ax, ay) && Sp.imKern(bx, by))) frei = false;
      if (frei && (!best || L > best.L)) best = { L, a: [ax, ay], b: [bx, by], name: s.n || '', klasse: s.c };
    } return best; });
  const r = await p.evaluate(async (seg) => {
    const Sp = window.__spiel, r = Sp.roller, k = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
    Sp.setzePose(seg.a[0], seg.a[1], k); await new Promise((q) => setTimeout(q, 400));
    Sp.stick(Math.cos(k), Math.sin(k)); const t0 = performance.now(); let vmax = 0, t40 = null, t48 = null, t55 = null; const k0 = Sp.kollisionen;
    await new Promise((q) => { const iv = setInterval(() => { const v = Math.hypot(r.vx, r.vy) * 3.6, t = (performance.now() - t0) / 1000, s = (r.x - seg.a[0]) * Math.cos(k) + (r.y - seg.a[1]) * Math.sin(k); vmax = Math.max(vmax, v); if (t40 === null && v >= 40) t40 = +t.toFixed(2); if (t48 === null && v >= 48) t48 = +t.toFixed(2); if (t55 === null && v >= 55) t55 = +t.toFixed(2); if (s > seg.L - 6 || t > 15) { clearInterval(iv); q(); } }, 16); });
    Sp.stick(0, 0); return { vmax_konstante_ms: Sp.vmax, vmax_gemessen_kmh: +vmax.toFixed(1), zeit_bis_40kmh_s: t40, zeit_bis_48kmh_s: t48, zeit_bis_55kmh_s: t55, kollisionen: Sp.kollisionen - k0, gerade_m: +seg.L.toFixed(0) };
  }, seg);
  return r;
}
(async () => {
  const browser = await chromium.launch(); const erg = { zeit: new Date().toString() };
  const D6 = await (async () => { const S = await seite(browser, V6); const D = await S.p.evaluate(() => window.__spiel.daten()); await S.ctx.close(); return D; })();
  const Rcorso = route(D6, [979.0, 1391.3], [1671.7, 754.2]);
  const Rgasse = route(D6, [1336.4, 1038.8], [1539.2, 753.6]);
  erg.routen = { corso_m: +Rcorso.laenge.toFixed(0), gasse_m: +Rgasse.laenge.toFixed(0) };
  for (const [ver, url] of [['v6', V6], ['v5', V5]]) {
    const S = await seite(browser, url);
    const hoechst = await tempo(S.p);
    const FELD = [1198, 731];
    const wenden = { feld: {}, strasse: {} };
    for (const v0 of [0, 10, 20]) wenden.feld['v' + v0] = await W.wendeTest(S.p, { x: FELD[0], y: FELD[1], kurs: 0, v0, m: 1, seite: 1 });
    // in-Kern, 62-m-Segment bei (1107.6, 676.7), gleiche Stelle wie im V5-Bericht
    for (const v0 of [30, 40]) wenden.strasse['v' + v0] = await W.wendeTest(S.p, { x: 1107.6, y: 676.7, kurs: 0, v0, m: 1, seite: 1 });
    const vivani = await W.gassenWende(S.p, { mitte: [1193.2, 1116.2], kurs: -2.317, v0: 10, seite: 1 });
    wenden.vivani_links = vivani;
    const fC = await schnellfahrt(S.p, Rcorso, 90);
    const fG = await schnellfahrt(S.p, Rgasse, 60);
    const vers = await S.p.evaluate(() => window.__spiel.version);
    erg[ver] = { version: vers, hoechst, wenden, corso: fC, gasse: fG, seitenfehler: S.log.fehler };
    await S.ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'fahrgefuehl.json'), JSON.stringify(erg, null, 1));
  console.log(JSON.stringify(erg, null, 1));
  await browser.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
