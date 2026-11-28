// Echter Fahrtest (Playwright, Touch-Handyprofil) entlang der Strada Comunale Madrice (OSM-Weg 239029184) mit Autopilot über den Spielstick.
// Hoch- (390×844) und Querformat (844×390), dpr 2,5; Bilder im normalen Fahrzoom (Roller fährt, keine Nahaufnahmen).
// Aufruf: node fahrt_madrice_v61.js <URL> <Ausgabeordner> <Kennung vor|nach>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.argv[2], OUT = process.argv[3], TAG = process.argv[4] || 'x'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFIL = { hoch: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, quer: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } };
(async () => {
  const browser = await chromium.launch(); const erg = { url: URL, zeit: new Date().toString(), laeufe: [] };
  for (const [fmt, prof] of Object.entries(PROFIL)) for (const richtung of ['hin', 'zurueck']) {
    const ctx = await browser.newContext(prof); const p = await ctx.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
    await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
    const info = await p.evaluate(() => { const S = window.__spiel, D = S.daten(); const i = D.strassen.findIndex((s) => s.n >= 0 && D.namen[s.n] === 'Strada Comunale Madrice'); const pf = []; const q = D.strassen[i].p; for (let k = 0; k < q.length; k += 2) pf.push([q[k], q[k + 1]]); return { pfad: pf, b: D.strassen[i].b }; });
    let pfad = info.pfad.slice(); if (richtung === 'zurueck') pfad.reverse();
    // dichter Pfad (alle 3 m)
    const dicht = []; for (let i = 0; i < pfad.length - 1; i++) { const [ax, ay] = pfad[i], [bx, by] = pfad[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) dicht.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); } dicht.push(pfad[pfad.length - 1]);
    await p.evaluate(({ dicht }) => { const S = window.__spiel, r = S.roller; window.__f = { fertig: false, zeit: 0, minV: 99, halt: 0, rk0: S.randKontakte || 0, k0: S.kollisionen };
      const a = Math.atan2(dicht[2][1] - dicht[0][1], dicht[2][0] - dicht[0][0]); S.setzePose(dicht[0][0], dicht[0][1], a); let idx = 0; const t0 = performance.now(); let haltSeit = null; let vmaxPos = 0;
      window.__f.iv = setInterval(() => { const t = performance.now(); while (idx < dicht.length - 1 && Math.hypot(dicht[idx][0] - r.x, dicht[idx][1] - r.y) < 6) idx++;
        const z = dicht[idx], dx = z[0] - r.x, dy = z[1] - r.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l); const v = Math.hypot(r.vx, r.vy); const sek = (t - t0) / 1000;
        if (sek > 2) { window.__f.minV = Math.min(window.__f.minV, v); if (v < .8) { if (haltSeit === null) haltSeit = t; if (t - haltSeit > 1500) window.__f.stuck = [r.x, r.y]; } else haltSeit = null; }
        window.__f.x = r.x; window.__f.y = r.y; window.__f.v = v; window.__f.idx = idx; window.__f.zeit = sek;
        if ((idx >= dicht.length - 1 && Math.hypot(dicht[dicht.length - 1][0] - r.x, dicht[dicht.length - 1][1] - r.y) < 6) || sek > 40 || window.__f.stuck) { clearInterval(window.__f.iv); S.stick(0, 0); window.__f.fertig = true; window.__f.erreicht = idx >= dicht.length - 1; } }, 16); }, { dicht });
    // Bilder: wenn der Roller bei x≈1665/1690 (Mitte/Randbereich des Feldrands) fährt
    const ziele = [[1664, 692], [1688, 670], [1700, 650]]; const gemacht = new Set(); let letzt;
    for (let n = 0; n < 900; n++) { await sleep(50); letzt = await p.evaluate(() => ({ ...window.__f, iv: undefined })); if (!letzt) break;
      for (let j = 0; j < ziele.length; j++) { if (!gemacht.has(j) && Math.hypot(letzt.x - ziele[j][0], letzt.y - ziele[j][1]) < 4 && letzt.v > 3) { gemacht.add(j); await p.screenshot({ path: path.join(OUT, `${TAG}_${fmt}_${richtung}_p${j + 1}.png`) }); } }
      if (letzt.fertig) break; }
    await sleep(300); letzt = await p.evaluate(() => ({ ...window.__f, iv: undefined, rk: window.__spiel.randKontakte || 0, zoom: window.__spiel.zoomInfo().faktor }));
    // Bild am Endzustand (Roller steht oder am Ziel)
    await p.screenshot({ path: path.join(OUT, `${TAG}_${fmt}_${richtung}_ende.png`) });
    erg.laeufe.push({ format: fmt, richtung, erreicht: !!letzt.erreicht, stuck: letzt.stuck || null, zeit_s: +letzt.zeit.toFixed(1), min_v_ms: +letzt.minV.toFixed(2), endpunkt: [+letzt.x.toFixed(1), +letzt.y.toFixed(1)], rand_kontakte: letzt.rk - letzt.rk0, kollisionen: (letzt.k0 !== undefined) ? null : null, zoomfaktor: +letzt.zoom.toFixed(2), bilder: [...gemacht].map((j) => j + 1), seitenfehler: fehler });
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, `fahrt_madrice_${TAG}.json`), JSON.stringify(erg, null, 1)); console.log(JSON.stringify(erg.laeufe, null, 1)); await browser.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
