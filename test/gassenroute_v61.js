// V6.1 Korr. 16:16: Gassenroute (Fahrgefühl-Test, (1336,1039) -> (1539,754)) mit Parkerseed; meldet Ort des Stopps und nahe Parker (Gassenparker = gewollt, t946u).
// Aufruf: node gassenroute_v61.js <URL-Basis> <out.json> [Seeds=1,2,3]
const { chromium } = require('playwright'); const fs = require('fs');
const W = null;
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
          fertig({ pos: [+r.x.toFixed(1), +r.y.toFixed(1)], idx, n: pfad.length, nahe_parker: S.parker.filter((o) => Math.hypot(o.x - r.x, o.y - r.y) < 8).map((o) => ({ x: +o.x.toFixed(1), y: +o.y.toFixed(1), gasse: !!o.gasse, fest: !!o.fest })), erreicht: amZiel, zeit_s: +sek.toFixed(1), strecke_m: +strecke.toFixed(0), schnitt_kmh: +(vSumme / n * 3.6).toFixed(1), haltepunkte: halt, kollisionen: S.kollisionen - k0 }); }
      }, 16);
    });
  }, { pfad: R.pfad, maxS });
}

(async () => { const [base, out, sl = '1,2,3,4,5,6'] = process.argv.slice(2); const b = await chromium.launch(); const erg = [];
  const c0 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const p0 = await c0.newPage(); await p0.goto(base + '?seed=1&verkehr=0'); await p0.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  const D = await p0.evaluate(() => window.__spiel.daten()); await c0.close(); const R = route(D, [1336.4, 1038.8], [1539.2, 753.6]);
  for (const sd of sl.split(',').map(Number)) for (const pk of [1, 0]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    await p.goto(base + '?seed=' + sd + '&verkehr=0' + (pk ? '' : '&parker=0'), { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
    const r = await schnellfahrt(p, R, 60); erg.push({ seed: sd, parker: pk, ...r }); await ctx.close(); }
  fs.writeFileSync(out, JSON.stringify({ base, laenge_m: Math.round(R.laenge), liste: erg }, null, 1));
  console.log(JSON.stringify(erg.map((e) => [e.seed, e.parker, e.erreicht, e.zeit_s, e.strecke_m, e.pos, e.nahe_parker.length, e.kollisionen]))); await b.close(); })();
