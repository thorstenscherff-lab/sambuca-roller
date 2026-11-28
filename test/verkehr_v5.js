// V5: fahrender Verkehr und Zufallsparker – fps mit/ohne Verkehr, Dauerlauf über mehrere Seeds, Durchfahrbarkeit, Bilder.
// Start: python3 -m http.server 8769 im Ordner v5. Ausgabe: TEST_AUSGABE/verkehr.json
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASIS = process.env.V5_BASIS || 'http://127.0.0.1:8769/'; const OUT = process.env.TEST_AUSGABE || path.join(__dirname, 'ergebnis'); fs.mkdirSync(OUT, { recursive: true });
const SEK = +(process.env.DAUER_S || 75); const SEEDS = [1, 2, 3, 4, 5];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
const QUER = { ...HANDY, viewport: { width: 844, height: 390 } };
const ERG = { zeit: new Date().toString(), dauer_je_seed_s: SEK, seeds: SEEDS };
async function seite(b, url, opt) { const c = await b.newContext(opt); const p = await c.newPage(); const f = []; p.on('pageerror', (e) => f.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') f.push(m.text()); }); await p.goto(url); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await sleep(600); return { c, p, f }; }
async function fps(p, ms) { const f0 = await p.evaluate(() => window.__spiel.frames); const t0 = Date.now(); await sleep(ms); const f1 = await p.evaluate(() => window.__spiel.frames); return +((f1 - f0) / ((Date.now() - t0) / 1000)).toFixed(1); }
// Fahrt entlang des Corso (gerade Stick-Eingabe in Kursrichtung der Corso-Kanten, Autopilot an den Kanten entlang)
async function corsoFahrt(p, sek) { return p.evaluate(async (sek) => { const S = window.__spiel, D = S.daten(), V = S.v5(), G = D.graph; const ks = G.kanten.filter((e, i) => V.verkehr[i] === 2);
  const pfad = []; for (const e of ks) for (let k = 0; k < e.p.length; k += 2) pfad.push([e.p[k], e.p[k + 1]]);
  // Pfad entlang der Hauptachse des Corso sortieren
  const mx = pfad.reduce((s, q) => s + q[0], 0) / pfad.length, my = pfad.reduce((s, q) => s + q[1], 0) / pfad.length; let ax = 0, ay = 0; for (const q of pfad) { const dx = q[0] - mx, dy = q[1] - my; if (dx * ax + dy * ay < 0) { ax -= dx; ay -= dy; } else { ax += dx; ay += dy; } } const l = Math.hypot(ax, ay); ax /= l; ay /= l;
  pfad.sort((a, b) => (a[0] - mx) * ax + (a[1] - my) * ay - ((b[0] - mx) * ax + (b[1] - my) * ay));
  S.setzePose(pfad[0][0], pfad[0][1], Math.atan2(pfad[3][1] - pfad[0][1], pfad[3][0] - pfad[0][0])); await new Promise((r) => setTimeout(r, 500));
  const r = S.roller; let idx = 0, vmax = 0, kol0 = S.kollisionen, f0 = S.frames, t0 = performance.now(), fmin = 99; const fl = [];
  await new Promise((fertig) => { const iv = setInterval(() => { while (idx < pfad.length - 1 && Math.hypot(pfad[idx][0] - r.x, pfad[idx][1] - r.y) < 7) idx++; const z = pfad[idx], dx = z[0] - r.x, dy = z[1] - r.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l); vmax = Math.max(vmax, Math.hypot(r.vx, r.vy)); const t = (performance.now() - t0) / 1000; if (t > 1) fmin = Math.min(fmin, S.fps);
    if (t > sek || idx >= pfad.length - 1) { clearInterval(iv); S.stick(0, 0); fertig(); } }, 16); });
  const dauer = (performance.now() - t0) / 1000; return { fps_schnitt: +((S.frames - f0) / dauer).toFixed(1), fps_min_anzeige: fmin, vmax_kmh: +(vmax * 3.6).toFixed(1), kollisionen: S.kollisionen - kol0, corso_punkte: idx + '/' + (pfad.length - 1), dauer_s: +dauer.toFixed(1) }; }, sek); }
(async () => { const b = await chromium.launch({ args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
  // 1) fps mit und ohne Verkehr (Corso, Stillstand und Fahrt), drei Seeds
  ERG.fps = [];
  for (const sd of [1, 2, 3]) for (const vk of [1, 0]) { const S = await seite(b, BASIS + `?seed=${sd}` + (vk ? '' : '&verkehr=0'), HANDY);
    const corso = await S.p.evaluate(() => { const S = window.__spiel, V = S.v5(), G = S.daten().graph; const i = V.verkehr.findIndex((q) => q === 2); const e = G.kanten[i]; return [e.p[0], e.p[1]]; });
    await S.p.evaluate(([x, y]) => window.__spiel.setzePose(x, y, 0), corso); await sleep(1500); const ruhe = await fps(S.p, 4000);
    const fahrt = await corsoFahrt(S.p, 14); const anz = await S.p.evaluate(() => ({ fahrzeuge: window.__spiel.autos.length, roller: window.__spiel.autos.filter((a) => a.typ === 'roller').length, parker: window.__spiel.parker.length }));
    ERG.fps.push({ seed: sd, verkehr: !!vk, fps_ruhe_corso: ruhe, fahrt_corso: fahrt, ...anz, fehler: S.f }); await S.c.close(); }
  // 2) Dauerlauf je Seed: Roller abseits geparkt, Verkehr läuft SEK Sekunden; Festhänger, Wenden, Lage
  ERG.dauerlauf = [];
  for (const sd of SEEDS) { const S = await seite(b, BASIS + `?seed=${sd}`, HANDY);
    await S.p.evaluate(() => window.__spiel.setzePose(1198, 731, 0));
    const r = await S.p.evaluate(async (sek) => { const S = window.__spiel, A = S.autos, P = S.parker; const w0 = S.verkehrWenden || 0;
      const stand = A.map(() => 0), maxStand = A.map(() => 0), weg = A.map(() => 0), alt = A.map((a) => [a.x, a.y]); let imHaus = 0, ausserhalb = 0, inParker = 0, proben = 0, fmin = 99; const f0 = S.frames, t0 = performance.now();
      const inP = (x, y) => P.some((o) => { const dx = x - o.x, dy = y - o.y, c = Math.cos(o.k), s = Math.sin(o.k); return Math.abs(dx * c + dy * s) < 2.1 && Math.abs(-dx * s + dy * c) < .9; });
      await new Promise((fertig) => { const iv = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t > 1) fmin = Math.min(fmin, S.fps);
        A.forEach((a, i) => { const d = Math.hypot(a.x - alt[i][0], a.y - alt[i][1]); weg[i] += d; alt[i] = [a.x, a.y]; if (d < .05) { stand[i] += .5; maxStand[i] = Math.max(maxStand[i], stand[i]); } else stand[i] = 0; proben++; if (S.inGebaeude(a.x, a.y)) imHaus++; if (!S.imKern(a.x, a.y)) ausserhalb++; if (inP(a.x, a.y)) inParker++; });
        if (t > sek) { clearInterval(iv); fertig(); } }, 500); });
      const dauer = (performance.now() - t0) / 1000;
      return { fahrzeuge: A.length, roller: A.filter((a) => a.typ === 'roller').length, autos: A.filter((a) => a.typ !== 'roller').length, corso_fahrzeuge: A.filter((a) => a.corso).length, parker: P.length, parker_corso: P.filter((o) => o.corso).length, parker_fest: P.filter((o) => o.fest).length,
        fps_schnitt: +((S.frames - f0) / dauer).toFixed(1), fps_min_anzeige: fmin, wenden_nach_blockade: (S.verkehrWenden || 0) - w0,
        festhaenger_ueber_20s: maxStand.filter((q) => q > 20).length, laengster_stillstand_s: Math.max(...maxStand), strecke_m_min: Math.round(Math.min(...weg)), strecke_m_schnitt: Math.round(weg.reduce((s, q) => s + q, 0) / weg.length),
        lageproben: proben, mittelpunkt_im_gebaeude: imHaus, mittelpunkt_ausserhalb_spielfeld: ausserhalb, mittelpunkt_in_parkendem_auto: inParker }; }, SEK);
    await S.p.evaluate(() => { const S = window.__spiel, a = S.autos.find((q) => q.corso) || S.autos[0]; S.setzePose(a.x - Math.cos(a.kurs) * 14, a.y - Math.sin(a.kurs) * 14 + 4, -1.57); }); await sleep(1200);
    await S.p.screenshot({ path: path.join(OUT, `v5_verkehr_seed${sd}.png`) });
    ERG.dauerlauf.push({ seed: sd, ...r, fehler: S.f }); console.log('seed', sd, JSON.stringify(r)); await S.c.close(); }
  // 3) Durchfahrbarkeit mit Zufallsparkern, 10 Seeds: freie Breite quer zur Straße (Gebäude und parkende Autos) an Punkten alle 2 m
  ERG.durchfahrbarkeit = [];
  for (let sd = 1; sd <= 10; sd++) { const S = await seite(b, BASIS + `?seed=${sd}&verkehr=0`, HANDY);
    const r = await S.p.evaluate(() => { const S = window.__spiel, D = S.daten(), P = S.parker; const G = D.graph;
      const inP = (x, y) => P.some((o) => Math.abs(x - o.x) < 3 && Math.abs(y - o.y) < 3 && (() => { const dx = x - o.x, dy = y - o.y, c = Math.cos(o.k), s = Math.sin(o.k); return Math.abs(dx * c + dy * s) < 2.1 && Math.abs(-dx * s + dy * c) < .9; })());
      let punkte = 0, engMitP = 0, engOhneP = 0, minMitP = 99; const enge = [];
      for (const e of G.kanten) { if (!(e.w >= 4)) continue; const p = e.p; for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy); if (L < 1) continue; const nx = -dy / L, ny = dx / L;
        for (let s = 1; s < L - 1; s += 2) { const x = p[k] + dx / L * s, y = p[k + 1] + dy / L * s; if (!S.imKern(x, y) || S.inGebaeude(x, y)) continue;
          // nur Punkte, an denen ein Parker näher als 6 m ist
          if (!P.some((o) => Math.hypot(o.x - x, o.y - y) < 6)) continue; punkte++;
          const frei = (mitP) => { let w = 0; for (const sg of [1, -1]) { let d = 0; while (d < 8) { const qx = x + nx * sg * d, qy = y + ny * sg * d; if (S.inGebaeude(qx, qy) || (mitP && inP(qx, qy)) || !S.imKern(qx, qy)) break; d += .2; } w += d; } return w; };
          const a = frei(true), o = frei(false); minMitP = Math.min(minMitP, a); if (a < 2.5) { engMitP++; if (o >= 2.5 && enge.length < 20) enge.push([+x.toFixed(1), +y.toFixed(1), +a.toFixed(1), +o.toFixed(1)]); } if (o < 2.5) engOhneP++; } } }
      return { pruefpunkte_neben_parkern: punkte, freie_breite_min_m: +minMitP.toFixed(1), punkte_unter_2_5m_mit_parkern: engMitP, davon_schon_ohne_parker_unter_2_5m: engOhneP, durch_parker_verengt: enge }; });
    ERG.durchfahrbarkeit.push({ seed: sd, ...r, fehler: S.f }); await S.c.close(); }
  // 4) Bilder: Verkehr auf dem Corso hoch/quer
  for (const [art, opt] of [['hoch', HANDY], ['quer', QUER]]) { const S = await seite(b, BASIS + '?seed=3', opt); await S.p.evaluate(() => { const S = window.__spiel, a = S.autos.find((q) => q.corso) || S.autos[0]; S.setzePose(a.x, a.y + 6, -1.57); }); await sleep(2500); await S.p.screenshot({ path: path.join(OUT, `v5_verkehr_corso_${art}.png`) }); await S.c.close(); }
  await b.close(); fs.writeFileSync(path.join(OUT, 'verkehr.json'), JSON.stringify(ERG, null, 1)); console.log(JSON.stringify({ fps: ERG.fps, durch: ERG.durchfahrbarkeit.map((q) => [q.seed, q.freie_breite_min_m, q.punkte_unter_2_5m_mit_parkern, q.davon_schon_ohne_parker_unter_2_5m, q.durch_parker_verengt.length]) }));
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
