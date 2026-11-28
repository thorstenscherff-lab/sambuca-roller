// Wenden am Spielfeldrand: Straßen, die am Kernrand enden (Sackgasse am Feld, nicht die durch S geschlossenen Lücken).
// Autopilot fährt auf den Rand zu, wendet und fährt >= 6 m mit > 3 m/s (~10 km/h) zurück. Erwartet: 0 Hänger.
// Aufruf: node rand_wenden_ende_v61.js <URL> <Ausgabe.json> [hoch|quer]
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3], FMT = process.argv[4] || 'hoch';
const PROF = { hoch: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, quer: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } }[FMT];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(PROF); const p = await ctx.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
  await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'seed=1&verkehr=0&parker=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  const kanten = await p.evaluate(() => {
    const S = window.__spiel, D = S.daten(), G = D.graph, im = S.imKern;
    const out = [];
    G.kanten.forEach((e, i) => {
      const p = e.p; const n = p.length / 2; const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]);
      let L = 0; const acc = [0]; for (let k = 1; k < pts.length; k++) { L += Math.hypot(pts[k][0]-pts[k-1][0], pts[k][1]-pts[k-1][1]); acc.push(L); }
      if (L < 12) return;
      const innen = pts.map(([x, y]) => !!(im && im(x, y)));
      // Ende am Rand: ein Endpunkt im Feld, der andere draußen, und ab einem Punkt bleibt die Mittellinie draußen
      const aIn = innen[0], bIn = innen[innen.length - 1];
      if (aIn === bIn) return;
      const vonInnen = aIn ? 0 : n - 1;
      out.push({ i, L, vonInnen, P: p, name: (D.namen && e.n >= 0 && D.namen[e.n]) || '' });
    });
    return { v: (window.SAMBUCA_V61 || {}).rand_variante, n: out.length, kanten: out.slice(0, 8) };
  });
  const erg = { url: URL, format: FMT, variante: kanten.v, kanten_am_rand: kanten.n, laeufe: [], fehler };
  for (const k of kanten.kanten) {
    const r = await p.evaluate(async ({ P, vonInnen }) => {
      const S = window.__spiel, R = S.roller;
      const pts = []; for (let i = 0; i < P.length; i += 2) pts.push([P[i], P[i + 1]]);
      const dicht = []; let L = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / 2));
        for (let k = 0; k < n; k++) { const t = k / n; dicht.push([ax + (bx - ax) * t, ay + (by - ay) * t, L + l * t]); }
        L += l;
      }
      dicht.push([pts[pts.length - 1][0], pts[pts.length - 1][1], L]);
      const startIstA = vonInnen === 0;
      const hin = startIstA ? dicht.slice() : dicht.slice().reverse();
      // Start 20–40 m im Feld, Ziel Richtung Rand
      let sIdx = 0;
      for (let i = 0; i < hin.length; i++) {
        if (!S.imKern(hin[i][0], hin[i][1])) { sIdx = Math.max(0, i - Math.min(20, Math.floor(i * 0.7))); break; }
        sIdx = i;
      }
      const start = hin[Math.max(0, sIdx)];
      const z0 = hin[Math.min(hin.length - 1, sIdx + 3)];
      S.setzePose(start[0], start[1], Math.atan2(z0[1] - start[1], z0[0] - start[0]));
      const rk0 = S.randKontakte || 0;
      const f = { phase: 'hin', t0: performance.now(), tKontakt: null, tWeg: null, tWende: null, haenger: 0, minVnachWende: 99, ende: '' };
      let idx = sIdx, bx0 = 0, by0 = 0, haltSeit = null;
      return await new Promise((res) => {
        const iv = setInterval(() => {
          const t = performance.now(), sek = (t - f.t0) / 1000, v = Math.hypot(R.vx, R.vy);
          if (f.phase === 'hin') {
            while (idx < hin.length - 1 && Math.hypot(hin[idx][0] - R.x, hin[idx][1] - R.y) < 6) idx++;
            const z = hin[Math.min(hin.length - 1, idx + 1)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1;
            S.stick(dx / l, dy / l);
            const rk = (S.randKontakte || 0) - rk0;
            if (rk > 0 && f.tKontakt === null) { f.tKontakt = sek; f.kontaktPos = [+R.x.toFixed(1), +R.y.toFixed(1)]; }
            if (f.tKontakt !== null && (sek - f.tKontakt > 1.5 || (v < 1.2 && sek - f.tKontakt > .6))) {
              f.phase = 'wende'; f.tWende = sek; bx0 = R.x; by0 = R.y;
            } else if (sek > 25) { f.ende = 'kein_randkontakt'; clearInterval(iv); S.stick(0, 0); res(f); }
          } else {
            let n0 = 0, bd = 1e9; for (let q = 0; q < hin.length; q++) { const d = Math.hypot(hin[q][0] - R.x, hin[q][1] - R.y); if (d < bd) { bd = d; n0 = q; } }
            const z = hin[Math.max(0, n0 - 7)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1;
            S.stick(dx / l, dy / l);
            const w = sek - f.tWende; const abstand = Math.hypot(R.x - bx0, R.y - by0);
            if (w > .6) { f.minVnachWende = Math.min(f.minVnachWende, v); if (v < .5) { if (haltSeit === null) haltSeit = t; if (t - haltSeit > 2500) f.haenger = true; } else haltSeit = null; }
            if (abstand >= 6 && v > 3 && f.tWeg === null) f.tWeg = +w.toFixed(2);
            if (f.tWeg !== null || w > 20 || f.haenger) {
              f.ende = f.tWeg !== null ? 'weggefahren' : (f.haenger ? 'haenger' : 'zeitueberschreitung');
              f.abstand = +abstand.toFixed(1); f.randKontakteGesamt = (S.randKontakte || 0) - rk0;
              clearInterval(iv); S.stick(0, 0); res(f);
            }
          }
        }, 16);
      });
    }, { P: k.P, vonInnen: k.vonInnen });
    erg.laeufe.push({ kante: k.i, name: k.name, L: +k.L.toFixed(1), ...r });
    console.log(k.i, k.name, r.ende, 'Kontakt', r.tKontakt, 'Weg', r.tWeg, 'Hänger', r.haenger);
  }
  erg.ok = erg.laeufe.length > 0 && erg.laeufe.every((l) => l.ende === 'weggefahren' && !l.haenger);
  fs.writeFileSync(OUT, JSON.stringify(erg, null, 1));
  console.log('ENDE', erg.variante, FMT, erg.ok ? 'OK' : 'FEHLER', 'n', erg.laeufe.length, 'von', erg.kanten_am_rand);
  await b.close(); process.exit(erg.ok ? 0 : 1);
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(2); });
