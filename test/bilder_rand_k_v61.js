// Vollbilder Variante K an der Madrice: Anfahrt (Schranke sichtbar), an der Randwand, nach dem Wenden beim Wegfahren. Autopilot über den Spielstick, Handyprofil, normaler Fahrzoom.
// Aufruf: node bilder_rand_k_v61.js <URL> <Ordner> <Kennung> <hoch|quer> [Seite von_a|von_b] [Kante=306]
const { chromium } = require('playwright'); const fs = require('fs'); const [URL, OUT, TAG, FMT, SEITE = 'von_a', EI = '306'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const PROF = { hoch: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, quer: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } }[FMT];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const b = await chromium.launch(); const p = await (await b.newContext(PROF)).newPage();
  await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'seed=1&verkehr=0&parker=0'); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  await p.evaluate(({ SEITE, EI }) => { const S = window.__spiel, R = S.roller, D = S.daten(), V = S.v5(); const P = D.graph.kanten[+EI].p, pts = []; for (let k = 0; k < P.length; k += 2) pts.push([P[k], P[k + 1]]);
    const dicht = []; let L = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / 2)); for (let k = 0; k < n; k++) dicht.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n, L + l * k / n]); L += l; } dicht.push([...pts[pts.length - 1], L]);
    const lk = V.rand_luecken.find((q) => q[0] === +EI), a = lk[1], bb = lk[2]; const richt = SEITE === 'von_a' ? 1 : -1, ref = richt > 0 ? a : bb; let von = ref; const am = (d) => dicht.reduce((m, q) => Math.abs(q[2] - d) < Math.abs(m[2] - d) ? q : m, dicht[0]);
    for (let d = 1; d <= 60; d++) { const q = am(ref - richt * d); if (S.probeStatik(q[0], q[1]).rand) break; von = q[2]; }
    const hin = richt > 0 ? dicht.filter((q) => q[2] >= von) : dicht.filter((q) => q[2] <= von).reverse(); S.setzePose(hin[0][0], hin[0][1], Math.atan2(hin[2][1] - hin[0][1], hin[2][0] - hin[0][0]));
    const sp = V.rand_sperren.filter((q) => q[4] === +EI).sort((u, v) => Math.hypot(u[0] - hin[0][0], u[1] - hin[0][1]) - Math.hypot(v[0] - hin[0][0], v[1] - hin[0][1]))[0];
    const f = window.__f = { phase: 'hin', t0: performance.now(), rk0: S.randKontakte || 0, sp, tK: null, tW: null }; let idx = 0, bx0 = 0, by0 = 0;
    f.iv = setInterval(() => { const t = (performance.now() - f.t0) / 1000, v = Math.hypot(R.vx, R.vy); f.t = t; f.x = R.x; f.y = R.y; f.v = v; f.dSperre = Math.hypot(R.x - sp[0], R.y - sp[1]);
      if (f.phase === 'hin') { while (idx < hin.length - 1 && Math.hypot(hin[idx][0] - R.x, hin[idx][1] - R.y) < 6) idx++; const z = hin[Math.min(hin.length - 1, idx + 1)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l);
        if ((S.randKontakte || 0) > f.rk0 && f.tK === null) f.tK = t; if (f.tK !== null && t - f.tK > 1.6) { f.phase = 'wende'; f.tWende = t; bx0 = R.x; by0 = R.y; } }
      else { let n0 = 0, bd = 1e9; for (let q = 0; q < hin.length; q++) { const d = Math.hypot(hin[q][0] - R.x, hin[q][1] - R.y); if (d < bd) { bd = d; n0 = q; } } const z = hin[Math.max(0, n0 - 7)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l);
        if (Math.hypot(R.x - bx0, R.y - by0) >= 9 && v > 3 && f.tW === null) f.tW = t; if (f.tW !== null && t - f.tW > 1.2) { clearInterval(f.iv); S.stick(0, 0); f.fertig = true; } } }, 16); }, { SEITE, EI });
  const shots = new Set(); for (let n = 0; n < 1200; n++) { await sleep(60); const f = await p.evaluate(() => ({ ...window.__f, iv: undefined })); if (f.fertig) break;
    if (!shots.has('1') && f.phase === 'hin' && f.dSperre < 22 && f.v > 3) { shots.add('1'); await p.screenshot({ path: `${OUT}/${TAG}_${FMT}_1_anfahrt.png` }); }
    if (!shots.has('2') && f.tK !== null && f.t - f.tK > 1.2 && f.phase === 'hin') { shots.add('2'); await p.screenshot({ path: `${OUT}/${TAG}_${FMT}_2_randwand.png` }); }
    if (!shots.has('3') && f.tW !== null && f.t - f.tW > .6) { shots.add('3'); await p.screenshot({ path: `${OUT}/${TAG}_${FMT}_3_wegfahren.png` }); } }
  const f = await p.evaluate(() => ({ ...window.__f, iv: undefined, rk: (window.__spiel.randKontakte || 0) })); console.log(TAG, FMT, JSON.stringify({ bilder: [...shots], tKontakt: f.tK, tWeg: f.tW, fertig: f.fertig })); await b.close(); })();
