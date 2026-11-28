// V6.1 Variante K: An jedem Straßenstück, das der Spielfeldrand in der Mitte abschneidet, fährt der Roller (Autopilot über den Spielstick, Touch-Handyprofil)
// von beiden Seiten auf den Rand zu, wird dort von der Randwand gestoppt, wendet (Stick in Gegenrichtung) und fährt >= 6 m mit > 10 km/h auf der Straße zurück (Anlauf ist je nach Straße nur 6–60 m lang). Gemessen: Zeit bis
// zum Wegfahren, Randkontakte, Hänger (v < 0,8 m/s länger als 2,5 s nach dem Wenden). In Variante S darf es keinen Randkontakt geben (Durchfahrt).
// Aufruf: node rand_wenden_v61.js <URL> <Ausgabe.json> [portrait|landscape]
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3], FMT = process.argv[4] || 'hoch';
const PROF = { hoch: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, quer: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } }[FMT];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(PROF); const p = await ctx.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
  await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  const ziel = await p.evaluate(() => { const S = window.__spiel, D = S.daten(), V = window.SAMBUCA_V61; return { v: V.rand_variante, luecken: (V.rand_luecken && V.rand_luecken.length ? V.rand_luecken : V.kern_erweitert_stuecke), K: D.graph.kanten.map((e) => e.p) }; });
  const erg = { url: URL, format: FMT, variante: ziel.v, laeufe: [], fehler };
  for (const [ei, a, bb] of ziel.luecken) for (const seite of ['von_a', 'von_b']) { if (process.env.NUR && process.env.NUR !== ei + ':' + seite) continue;
    const r = await p.evaluate(async ({ P, a, b, seite }) => {
      const S = window.__spiel, R = S.roller; const pts = []; for (let k = 0; k < P.length; k += 2) pts.push([P[k], P[k + 1]]);
      const dicht = []; let L = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / 2)); for (let k = 0; k < n; k++) dicht.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n, L + l * k / n]); L += l; } dicht.push([...pts[pts.length - 1], L]);
      const am = (d) => { let best = dicht[0]; for (const q of dicht) if (Math.abs(q[2] - d) < Math.abs(best[2] - d)) best = q; return best; };
      const richt = seite === 'von_a' ? 1 : -1; const ref = seite === 'von_a' ? a : b; let von = ref; // Anlauf bis 60 m vor der Lücke, nur über Punkte, die sicher im Feld liegen
      for (let d = 1; d <= 60; d++) { const q = am(ref - richt * d); if (S.probeStatik(q[0], q[1]).rand) break; von = q[2]; }
      const pf = dicht.filter((q) => richt > 0 ? q[2] >= von : q[2] <= von); if (richt < 0) pf.reverse();
      // Hinweg: vom Start Richtung Lücke und weiter (bis zur Wand). Rückweg: Gegenrichtung
      const hin = richt > 0 ? dicht.filter((q) => q[2] >= von) : dicht.filter((q) => q[2] <= von).reverse();
      const s0 = hin[0], s1 = hin[Math.min(3, hin.length - 1)]; S.setzePose(s0[0], s0[1], Math.atan2(s1[1] - s0[1], s1[0] - s0[0]));
      const rk0 = S.randKontakte || 0; const f = { phase: 'hin', t0: performance.now(), tKontakt: null, tWeg: null, rk0, hänger: 0, minVnachWende: 99 }; let idx = 0; let bx0 = 0, by0 = 0, haltSeit = null, rueckIdx = 0, rueck = null;
      return await new Promise((res) => { const iv = setInterval(() => { const t = performance.now(), sek = (t - f.t0) / 1000, v = Math.hypot(R.vx, R.vy);
        if (f.phase === 'hin') { while (idx < hin.length - 1 && Math.hypot(hin[idx][0] - R.x, hin[idx][1] - R.y) < 6) idx++; const z = hin[Math.min(hin.length - 1, idx + 1)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l);
          const rk = (S.randKontakte || 0) - rk0; if (rk > 0 && f.tKontakt === null) { f.tKontakt = sek; f.kontaktPos = [R.x, R.y]; { let bd = 1e9; for (const q of dicht) { const d = Math.hypot(q[0] - R.x, q[1] - R.y); if (d < bd) { bd = d; f.kontaktBogen = +q[2].toFixed(1); } } } f.randKontakteBeiStopp = rk; }
          if (f.tKontakt !== null && (sek - f.tKontakt > 1.5 || (v < 1.2 && sek - f.tKontakt > .6))) { f.phase = 'wende'; f.tWende = sek; bx0 = R.x; by0 = R.y; rueck = hin.slice(0, idx + 1).reverse(); if (rueck.length < 3) rueck = hin.slice().reverse(); rueckIdx = 0; }
          else if (idx >= hin.length - 1 || sek > 40) { f.ende = idx >= hin.length - 1 ? 'durchgefahren' : 'zeitueberschreitung'; clearInterval(iv); S.stick(0, 0); res(f); } }
        else { // Wenden und Wegfahren: Ziel = Punkt 14 m hinter der eigenen Position auf der Straße (Gegenrichtung)
          let n0 = 0, bd = 1e9; for (let q = 0; q < hin.length; q++) { const d = Math.hypot(hin[q][0] - R.x, hin[q][1] - R.y); if (d < bd) { bd = d; n0 = q; } } const z = hin[Math.max(0, n0 - 7)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l);
          const w = sek - f.tWende; (f.spur = f.spur || []).push([+w.toFixed(2), +R.x.toFixed(1), +R.y.toFixed(1), +R.kurs.toFixed(2), +v.toFixed(2), +R.delta.toFixed(2)]); const abstand = Math.hypot(R.x - bx0, R.y - by0); f.maxAbstand = Math.max(f.maxAbstand || 0, abstand);
          if (w > .6) { f.minVnachWende = Math.min(f.minVnachWende, v); if (v < .5) { if (haltSeit === null) haltSeit = t; if (t - haltSeit > 2500) { f.haenger = true; } } else haltSeit = null; }
          if (abstand >= 6 && v > 3 && f.tWeg === null) { f.tWeg = w; }
          if (f.tWeg !== null || w > 20 || f.haenger) { f.ende = f.tWeg !== null ? 'weggefahren' : f.haenger ? 'haenger' : 'zeitueberschreitung'; f.randKontakteGesamt = (S.randKontakte || 0) - rk0; clearInterval(iv); S.stick(0, 0); res(f); } } }, 16); });
    }, { P: ziel.K[ei], a, b: bb, seite });
    erg.laeufe.push({ kante: ei, stueck: [a, bb], seite, ...r }); }
  const ok = erg.laeufe.every((l) => erg.variante === 'S' ? (l.ende === 'durchgefahren' || (l.kontaktBogen !== undefined && (l.seite === 'von_a' ? l.kontaktBogen > l.stueck[1] : l.kontaktBogen < l.stueck[0]))) : l.ende === 'weggefahren');
  erg.ok = ok; fs.writeFileSync(OUT, JSON.stringify(erg, null, 1)); console.log(erg.variante, FMT, ok ? 'OK' : 'FEHLER'); for (const l of erg.laeufe) console.log(l.kante, l.seite, l.ende, 'Kontakt', l.tKontakt && +l.tKontakt.toFixed(1), 'Wende→weg', l.tWeg && +l.tWeg.toFixed(1), 'Bogen', l.kontaktBogen, 'Randkontakte', l.randKontakteGesamt || l.randKontakteBeiStopp || 0);
  await b.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
