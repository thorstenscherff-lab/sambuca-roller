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
async function gleittest(p, wand, art) {
  return p.evaluate(async ({ wand, art }) => {
    const S = window.__spiel, r = S.roller;
    const [ax, ay, bx, by, nx, ny] = wand; const ux = (bx - ax), uy = (by - ay), L = Math.hypot(ux, uy); const tx = ux / L, ty = uy / L;
    const sx = ax + tx * 4 + nx * 6, sy = ay + ty * 4 + ny * 6; // 6 m vor der Wand
    const kurs = Math.atan2(ty * Math.cos(25 * Math.PI / 180) - ny * Math.sin(25 * Math.PI / 180), tx * Math.cos(25 * Math.PI / 180) - nx * Math.sin(25 * Math.PI / 180));
    S.setzePose(sx, sy, kurs); await new Promise((res) => setTimeout(res, 500));
    const k0 = S.kollisionen; const proben = []; const t0 = performance.now();
    if (art === 'stick') S.stick(Math.cos(kurs), Math.sin(kurs)); else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    await new Promise((res) => { const iv = setInterval(() => { const t = (performance.now() - t0) / 1000; proben.push([+t.toFixed(2), +Math.hypot(r.vx, r.vy).toFixed(2), r.inKontakt ? 1 : 0, +((r.x - ax) * tx + (r.y - ay) * ty).toFixed(1)]); if (t > 3.2) { clearInterval(iv); res(); } }, 50); });
    if (art === 'stick') S.stick(0, 0); else window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    const kontakt = proben.filter((q) => q[2]); const nachKontakt = kontakt.length ? proben.filter((q) => q[0] >= kontakt[0][0]) : [];
    let halte = 0, inHalt = false; for (const q of nachKontakt) { if (q[1] < 1.0) { if (!inHalt) { halte++; inHalt = true; } } else inHalt = false; }
    return { kontaktProben: kontakt.length, ersterKontakt_s: kontakt.length ? kontakt[0][0] : null, restTempoMin_kmh: nachKontakt.length ? +(Math.min(...nachKontakt.slice(2).map((q) => q[1])) * 3.6).toFixed(1) : null, tempoEnde_kmh: +(proben[proben.length - 1][1] * 3.6).toFixed(1), strecke_entlang_wand_m: proben[proben.length - 1][3] - proben[0][3], haltepunkte: halte, kollisionen: S.kollisionen - k0, proben };
  }, { wand, art });
}
async function cdpTouch(p) { const c = await p.context().newCDPSession(p); return { start: (x, y) => c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }), bewege: (x, y) => c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] }), ende: () => c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }; }


// Gassen 3–4 m (Breite Fassade–Fassade aus OSM-Umrissen, gemessen quer zur Gassenachse in 1-m-Schritten)
const GASSEN = [['Vicolo Vivani', [1193.2, 1116.2], -2.317, '3,0–3,2 m'], ['Vicolo Vivani (Gegenrichtung)', [1193.2, 1116.2], -2.317 + Math.PI, '3,0–3,2 m'], ['Vicolo Rinchio', [1235.2, 969.3], -0.067, '3,3–3,5 m'], ['Vicolo Gomito', [1274.7, 803.4], 1.393, '3,6–4,1 m'], ['Via Notar Ganci', [1333.5, 982], -0.676, '3,9–4,1 m']];
const FELD = [1198, 731];  // V5: freie Fläche im Spielfeld (≥45 m zu Gebäuden und Rand; (400,800) liegt außerhalb des Kerns)
async function wendeSerie(p) {
  const out = { feld: {}, strasse: {}, gassen: {} };
  for (const v0 of [0, 10, 20]) out.feld['v' + v0] = await W.wendeTest(p, { x: FELD[0], y: FELD[1], kurs: 0, v0, m: 1, seite: 1 });
  const seg = await p.evaluate(() => { const D = window.__spiel.daten(), M = D.meta; const inn = (x, y) => x > 20 && y > 20 && x < M.breite - 20 && y < M.hoehe - 20; let best = null;
    for (const s of D.strassen) { if (!['secondary', 'tertiary', 'unclassified'].includes(s.c)) continue; for (let k = 0; k < s.p.length - 2; k += 2) { const L = Math.hypot(s.p[k + 2] - s.p[k], s.p[k + 3] - s.p[k + 1]); if (!inn(s.p[k], s.p[k + 1]) || !inn(s.p[k + 2], s.p[k + 3])) continue; if (!best || L > best.L) best = { L, a: [s.p[k], s.p[k + 1]], b: [s.p[k + 2], s.p[k + 3]] }; } } return best; });
  const kurs = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
  for (const v0 of [30, 40]) out.strasse['v' + v0] = await W.wendeTest(p, { x: seg.a[0], y: seg.a[1], kurs, v0, m: 1, seite: 1 });
  out.strasse.abschnitt = { laenge_m: +seg.L.toFixed(0), von: seg.a, nach: seg.b };
  for (const [name, mitte, k, breite] of GASSEN) { out.gassen[name] = { breite }; for (const seite of [1, -1]) out.gassen[name][seite > 0 ? 'links' : 'rechts'] = await W.gassenWende(p, { mitte, kurs: k, v0: 10, seite }); }
  return out;
}
const ohneSpur = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'spur' || k === 'proben' ? undefined : v)));

(async () => {
  const browser = await chromium.launch({ args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
  // ---------- V5 Handy hoch: Laden, Touch-Stick, Lenkung sichtbar, Wenden in der Gasse, Gleiten, Fahrt ----------
  const M = await seite(browser, V5, HANDY, true); const p = M.p;
  const D = await p.evaluate(() => window.__spiel.daten()); const R = route(D);
  ERG.route = { start: R.start, ziel: R.ziel, punkte: R.pfad.length, laenge_m: +R.laenge.toFixed(0), beschreibung: 'Corso Umberto I (SW-Ende) -> Corso -> Via Belvedere -> Chiesa Madre, kürzester Weg im OSM-Straßengraph' };
  const ui = await p.evaluate(() => ({ gasKnopf: !!document.getElementById('gas'), bremseKnopf: !!document.getElementById('bremse'), touch: document.body.classList.contains('touch'), stick: document.getElementById('stickbasis').getBoundingClientRect().toJSON(), titel: document.getElementById('titel').textContent, dokumenttitel: document.title, credit: document.getElementById('lizenz').textContent.trim(), version: window.__spiel.version }));
  await sleep(500); await p.screenshot({ path: path.join(OUT, 'v5_m01_start.png') });
  await p.evaluate(() => window.__spiel.setzePose(985, 1380, -1.57)); await sleep(700);
  const T = await cdpTouch(p); const z0 = await zustand(p);
  await T.start(280, 720); for (let i = 1; i <= 10; i++) { await T.bewege(280, 720 - i * 6); await sleep(16); } // Stick nach oben = Norden
  await sleep(1500); const z1 = await zustand(p); await p.screenshot({ path: path.join(OUT, 'v5_m02_stick_nord.png') });
  await p.screenshot({ path: path.join(OUT, 'v5_m02a_stick_rechts_hoch.png') }); const stickHoch = await p.evaluate(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { stickbasis: r('stickbasis'), stickzone: r('touch'), minikarte: r('mini'), kopf: r('kopf'), tacho: r('tacho'), breite: innerWidth, hoehe: innerHeight }; });
  for (let i = 1; i <= 10; i++) { await T.bewege(280 + i * 6, 660 + i * 6); await sleep(16); } // Stick nach rechts = Osten
  await sleep(250); const zl = await zustand(p); await p.screenshot({ path: path.join(OUT, 'v5_m02b_lenkt_ein.png') }); // Vorderrad eingeschlagen
  await sleep(1250); const z2 = await zustand(p);
  await T.bewege(280 + 26, 720); await sleep(1800); const z2b = await zustand(p);
  await T.ende(); const tLos = Date.now(); let z3; for (;;) { z3 = await zustand(p); if (z3.v < .3 || Date.now() - tLos > 8000) break; await sleep(50); } const ausroll_s = (Date.now() - tLos) / 1000;
  ERG.pruefungen.handy_hoch = { ladeMs: M.log.ladeMs, ui, stick_nord: { strecke_m: +Math.hypot(z1.x - z0.x, z1.y - z0.y).toFixed(1), richtung_grad: +(Math.atan2(z1.y - z0.y, z1.x - z0.x) * 180 / Math.PI).toFixed(0), tempo_kmh: +(z1.v * 3.6).toFixed(1), erwartet: 'ca. -90° (Norden/oben)' },
    lenkwinkel_beim_einlenken_grad: +(zl.delta * 180 / Math.PI).toFixed(0), tempo_beim_einlenken_kmh: +(zl.v * 3.6).toFixed(1),
    stick_ost: { kurs_grad: +(z2.kurs * 180 / Math.PI % 360).toFixed(0), tempo_kmh: +(z2.v * 3.6).toFixed(1), erwartet: 'Kurs gegen 0° (Osten/rechts)' }, halber_ausschlag_kmh: +(z2b.v * 3.6).toFixed(1), ausrollen_bis_stand_s: +ausroll_s.toFixed(1), stick_hoch_beim_fahren_px: stickHoch };
  { const ruhe = await p.evaluate(() => { const b = document.getElementById('stickbasis').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; });
    await p.evaluate(() => window.__spiel.setzePose(985, 1380, -1.57)); await sleep(500); const l0 = await zustand(p); await T.start(60, 720); for (let i = 1; i <= 8; i++) { await T.bewege(60, 720 - i * 6); await sleep(16); } await sleep(800); const l1 = await zustand(p); await T.ende();
    ERG.pruefungen.handy_hoch.stick_ruhe_px = ruhe; ERG.pruefungen.handy_hoch.touch_links_wirkungslos = { strecke_m: +Math.hypot(l1.x - l0.x, l1.y - l0.y).toFixed(2), tempo_kmh: +(l1.v * 3.6).toFixed(1) }; }
  // Wenden in der engsten Gasse mit Bildern während der Wende (Vorderrad eingeschlagen)
  { const [name, mitte, k] = GASSEN[0]; const tx = Math.cos(k), ty = Math.sin(k);
    await p.evaluate(([x, y, kk]) => { window.__spiel.stick(0, 0); window.__spiel.setzePose(x, y, kk); }, [mitte[0] - tx * 6, mitte[1] - ty * 6, k]); await sleep(400);
    await p.evaluate(([a, b]) => window.__spiel.stick(a, b), [tx * .45, ty * .45]); for (let i = 0; i < 200; i++) { const z = await zustand(p); if ((z.x - mitte[0]) * tx + (z.y - mitte[1]) * ty >= 0) break; await sleep(16); }
    const zz = k + Math.PI - 0.02; await p.evaluate(([a, b]) => window.__spiel.stick(a, b), [Math.cos(zz), Math.sin(zz)]);
    for (let i = 1; i <= 4; i++) { await sleep(450); await p.screenshot({ path: path.join(OUT, `v5_m03_wende_vicolo_vivani_${i}.png`) }); }
    await sleep(1500); await p.evaluate(() => window.__spiel.stick(0, 0)); }
  // Gleit-Test (gleiche Wand wie V4-Test: OSM 1077970584)
  const wand = await p.evaluate(() => { const D = window.__spiel.daten(); const S = window.__spiel; let best = null;
    for (const b of D.gebaeude) { const q = b.p; for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length; const ax = q[k], ay = q[k + 1], bx = q[j], by = q[j + 1]; const L = Math.hypot(bx - ax, by - ay); if (L < 25 || L > 45) continue;
      let nx = -(by - ay) / L, ny = (bx - ax) / L; const mx = (ax + bx) / 2, my = (ay + by) / 2; if (S.inGebaeude(mx + nx * 1, my + ny * 1)) { nx = -nx; ny = -ny; } let frei = true; for (let t = .05; t <= .95; t += .05) for (const d of [1.5, 4, 7]) if (S.inGebaeude(ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d)) frei = false; if (!frei) continue;
      if (!best || Math.hypot(mx - 1400, my - 950) < Math.hypot(best[6] - 1400, best[7] - 950)) best = [ax, ay, bx, by, nx, ny, mx, my, b.i]; } } return best; });
  ERG.wand = { osmGebaeude: wand[8], laenge_m: +Math.hypot(wand[2] - wand[0], wand[3] - wand[1]).toFixed(1), mitte: [wand[6].toFixed(1), wand[7].toFixed(1)] };
  const g3 = await gleittest(p, wand, 'stick'); await p.screenshot({ path: path.join(OUT, 'v5_m04_gleiten_wand.png') });
  const f3 = await schnellfahrt(p, R, 'stick', 150); await p.screenshot({ path: path.join(OUT, 'v5_m05_ziel_chiesa_madre.png') });
  const fps3 = await fpsMessen(p, 3000);
  Object.assign(ERG.pruefungen.handy_hoch, { konsole: M.log.konsole, seitenfehler: M.log.fehler, netzFehler: M.log.netzFehler, fps_ruhe: fps3 });
  const vid = await p.video().path(); await M.ctx.close(); fs.copyFileSync(vid, path.join(OUT, 'v5_testfahrt_handy.webm'));
  // ---------- Wendekreis-Messung V4 und V5 (gleiche Stellen, gleiche Stick-Eingabe) ----------
  ERG.pruefungen.wenden = {};
  for (const [ver, url] of [['v4', V4], ['v5', V5]]) { const S = await seite(browser, url, HANDY, false); ERG.pruefungen.wenden[ver] = await wendeSerie(S.p); ERG.pruefungen.wenden[ver].konsole = S.log.konsole; ERG.pruefungen.wenden[ver].seitenfehler = S.log.fehler; await S.ctx.close(); }
  fs.writeFileSync(path.join(OUT, 'wenden_spuren.json'), JSON.stringify(ERG.pruefungen.wenden));
  ERG.pruefungen.wenden = ohneSpur(ERG.pruefungen.wenden);
  // ---------- V4 zum Vergleich: gleiche Wand, gleiche Routen ----------
  const A = await seite(browser, V4, HANDY, false);
  const g2 = await gleittest(A.p, wand, 'stick');
  const R2 = route(D, [1336.4, 1038.8], [1539.2, 753.6]); ERG.route_gassen = { punkte: R2.pfad.length, laenge_m: +R2.laenge.toFixed(0), beschreibung: 'Via Roma (Süd) -> Gassen der Altstadt -> Via Fantasma, kürzester Weg im OSM-Straßengraph' };
  const f2g = await schnellfahrt(A.p, R2, 'stick', 150);
  const f2 = await schnellfahrt(A.p, R, 'stick', 150);
  ERG.pruefungen.v4_vergleich = { konsole: A.log.konsole, seitenfehler: A.log.fehler }; await A.ctx.close();
  // V5 Fahrt zusätzlich mit Fps-Messung während der Fahrt (ohne Video) + Gassenroute
  const M2 = await seite(browser, V5, HANDY, false); let fpsFahrt = []; const fpsIv = setInterval(async () => { try { fpsFahrt.push(await M2.p.evaluate(() => window.__spiel.fps)); } catch (_) {} }, 1000);
  const f3b = await schnellfahrt(M2.p, R, 'stick', 150); clearInterval(fpsIv);
  const f3g = await schnellfahrt(M2.p, R2, 'stick', 150); await M2.p.screenshot({ path: path.join(OUT, 'v5_m06_ziel_via_fantasma.png') });
  ERG.pruefungen.v5_wiederholung = { konsole: M2.log.konsole, seitenfehler: M2.log.fehler }; await M2.ctx.close();
  ERG.pruefungen.gleiten = { v5: { ...g3, proben: undefined }, v4: { ...g2, proben: undefined } };
  ERG.pruefungen.schnellfahrt = { v5: { ...f3, spur: undefined }, v5_wiederholung: { ...f3b, spur: undefined, fps_waehrend_fahrt: fpsFahrt.slice(1) }, v4: { ...f2, spur: undefined } };
  ERG.pruefungen.gassenfahrt = { v5: { ...f3g, spur: undefined }, v4: { ...f2g, spur: undefined } };
  fs.writeFileSync(path.join(OUT, 'spuren.json'), JSON.stringify({ v5: f3.spur, v4: f2.spur, route: R.pfad }));
  // ---------- Dächer: gleiche Stelle V4 / V5 (+ Lage im Design v4.5 für den Ausschnitt) ----------
  // Stellen = Bildmitte der Designbilder v4.5 (rahmen_v45.py), damit der Ausschnitt ganz im Designbild liegt
  const ORTE = [['quartiere_saraceno', [37.64945, 13.1139], '02'], ['corso_umberto_I', [37.6472, 13.1108], '01'], ['chiesa_madre', [37.649842, 13.114992], '06'], ['municipio', [37.648539, 13.112439], '07']];
  for (const [ver, url] of [['v4', V4], ['v5', V5]]) { const S = await seite(browser, url, HANDY, false);
    for (const o of ORTE) { const pose = await S.p.evaluate(([la, lo]) => [...window.__spiel.ll2w(la, lo), 0], o[1]);
      await S.p.evaluate(([x, y, k]) => window.__spiel.setzePose(x, y, k), pose); await sleep(1600); await S.p.screenshot({ path: path.join(OUT, 'dach_' + o[0] + '_' + ver + '.png') });
      if (ver === 'v5') { o.push(await S.p.evaluate(([x, y]) => ({ ll: window.__spiel.w2ll(x, y), sicht_m: [innerWidth / window.__spiel.kamera.z, innerHeight / window.__spiel.kamera.z], kamera: [window.__spiel.kamera.x, window.__spiel.kamera.y] }), pose)); } }
    ERG.pruefungen['dach_' + ver] = { konsole: S.log.konsole, seitenfehler: S.log.fehler }; await S.ctx.close(); }
  fs.writeFileSync(path.join(OUT, 'dach_orte.json'), JSON.stringify(ORTE));
  // ---------- Handy quer ----------
  const Q = await seite(browser, V5, QUER, false); const qp = Q.p;
  const quer0 = await qp.evaluate(() => { const b = document.getElementById('stickbasis').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }); await qp.screenshot({ path: path.join(OUT, 'v5_q00_quer_stick_rechts_ruhe.png') });
  const Tq = await cdpTouch(qp); await Tq.start(720, 300); for (let i = 1; i <= 8; i++) { await Tq.bewege(720 + i * 5, 300 - i * 3); await sleep(16); } await sleep(1500);
  const zq = await zustand(qp); await qp.screenshot({ path: path.join(OUT, 'v5_q01_quer_fahrt.png') });
  const quer = await qp.evaluate(() => { const b = document.getElementById('stickbasis').getBoundingClientRect(), t = document.getElementById('touch').getBoundingClientRect(); const m = document.getElementById('mini').getBoundingClientRect(); return { stick_px: Math.round(b.height), stick_anteil_hoehe: +(b.height / innerHeight).toFixed(2), stick_beim_fahren: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)], touchfeld: [Math.round(t.left), Math.round(t.top), Math.round(t.right), Math.round(t.bottom)], minikarte: [Math.round(m.left), Math.round(m.top), Math.round(m.right), Math.round(m.bottom)], ueberlappung_touchfeld_minikarte: !(t.top >= m.bottom || t.left >= m.right || t.right <= m.left), hoehe: innerHeight, breite: innerWidth, pedale: !!document.getElementById('gas') }; });
  await Tq.ende(); await sleep(300); const fpsQ = await fpsMessen(qp, 3000);
  ERG.pruefungen.handy_quer = { stick_ruhe_px: quer0, ...quer, tempo_kmh: +(zq.v * 3.6).toFixed(1), fps: fpsQ, konsole: Q.log.konsole, seitenfehler: Q.log.fehler };
  await Q.ctx.close();
  // ---------- Desktop Tastatur ----------
  const Dk = await seite(browser, V5, { viewport: { width: 1280, height: 800 } }, false); const q = Dk.p;
  await sleep(500); const a0 = await zustand(q); await q.keyboard.down('KeyW'); await sleep(1800); const a1 = await zustand(q); await q.keyboard.down('KeyD'); await sleep(600); const aL = await zustand(q); await q.screenshot({ path: path.join(OUT, 'v5_d01_desktop_lenkt.png') }); await q.keyboard.up('KeyD'); const a2 = await zustand(q); await q.keyboard.up('KeyW');
  await q.keyboard.down('Space'); await sleep(1200); await q.keyboard.up('Space'); const a3 = await zustand(q);
  const fpsD = await fpsMessen(q, 4000); await q.screenshot({ path: path.join(OUT, 'v5_d02_desktop.png') });
  ERG.pruefungen.desktop = { ladeMs: Dk.log.ladeMs, touchSichtbar: await q.evaluate(() => document.body.classList.contains('touch')), strecke_m: +Math.hypot(a1.x - a0.x, a1.y - a0.y).toFixed(1), tempo_kmh: +(a1.v * 3.6).toFixed(1), lenkwinkel_D_grad: +(aL.delta * 180 / Math.PI).toFixed(0), kursAenderung_rad: +(a2.kurs - a1.kurs).toFixed(2), tempoNachBremse_kmh: +(a3.v * 3.6).toFixed(1), fps: fpsD, konsole: Dk.log.konsole, seitenfehler: Dk.log.fehler };
  await Dk.ctx.close();
  // ---------- V5: Höchsttempo vorher/nachher, Knopf „Motor aufheulen“, Rollergeräusch ----------
  { const tempo = {};
    let segV5 = null; // gleiche Gerade für beide Versionen: in V5 gesucht (ganz im Spielfeld), in V4 wiederverwendet
    for (const [ver, url] of [['v5', V5], ['v4', V4]]) { const S = await seite(browser, url, HANDY, false);
      const seg = segV5 || await S.p.evaluate(() => { const D = window.__spiel.daten(), M = D.meta, Sp = window.__spiel; let best = null;
        for (const s of D.strassen) for (let k = 0; k < s.p.length - 2; k += 2) { const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay); if (L < 60 || ax < 20 || ay < 20 || bx < 20 || by < 20 || ax > M.breite - 20 || bx > M.breite - 20 || ay > M.hoehe - 20 || by > M.hoehe - 20) continue;
          let frei = true; for (let t = 0; t <= 1; t += .02) if (Sp.inGebaeude(ax + (bx - ax) * t, ay + (by - ay) * t)) frei = false; if (frei && Sp.imKern && !(Sp.imKern(ax, ay) && Sp.imKern(bx, by) && Sp.imKern((ax + bx) / 2, (ay + by) / 2))) frei = false; if (frei && (!best || L > best.L)) best = { L, a: [ax, ay], b: [bx, by], name: s.n || '', klasse: s.c }; } return best; });
      const r = await S.p.evaluate(async (seg) => { const Sp = window.__spiel, r = Sp.roller, k = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]); Sp.setzePose(seg.a[0], seg.a[1], k); await new Promise((q) => setTimeout(q, 500));
        Sp.stick(Math.cos(k), Math.sin(k)); const t0 = performance.now(); let vmax = 0, t40 = null, t48 = null, t55 = null; const k0 = Sp.kollisionen;
        await new Promise((q) => { const iv = setInterval(() => { const v = Math.hypot(r.vx, r.vy) * 3.6, t = (performance.now() - t0) / 1000, s = (r.x - seg.a[0]) * Math.cos(k) + (r.y - seg.a[1]) * Math.sin(k); vmax = Math.max(vmax, v); if (t40 === null && v >= 40) t40 = +t.toFixed(2); if (t48 === null && v >= 48) t48 = +t.toFixed(2); if (t55 === null && v >= 55) t55 = +t.toFixed(2); if (s > seg.L - 6 || t > 15) { clearInterval(iv); q(); } }, 16); });
        Sp.stick(0, 0); return { vmax_konstante_ms: Sp.vmax, vmax_gemessen_kmh: +vmax.toFixed(1), zeit_bis_40kmh_s: t40, zeit_bis_48kmh_s: t48, zeit_bis_55kmh_s: t55, kollisionen: Sp.kollisionen - k0 }; }, seg);
      segV5 = seg; tempo[ver] = { ...r, gerade: { laenge_m: +seg.L.toFixed(0), osm_name: seg.name, klasse: seg.klasse } }; await S.ctx.close(); }
    ERG.pruefungen.hoechsttempo = tempo; }
  for (const [art, opt] of [['hoch', HANDY], ['quer', QUER]]) { const S = await seite(browser, V5, opt, false); const p4 = S.p; await sleep(600);
    const rechteck = () => p4.evaluate(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { aufheulen: r('aufheulen'), stickbasis_ruhe: r('stickbasis'), stickzone: r('touch'), minikarte: r('mini'), lizenz: r('lizenz'), tacho: r('tacho'), breite: innerWidth, hoehe: innerHeight }; });
    const R0 = await rechteck(); const ueb = (a, b) => !(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]);
    const tonVorher = await p4.evaluate(() => ({ ...window.__spiel.ton }));
    await p4.screenshot({ path: path.join(OUT, `v5_k_${art}_knopf_ruhe.png`) });
    const T = await cdpTouch(p4); const cx = (R0.aufheulen[0] + R0.aufheulen[2]) / 2, cy = (R0.aufheulen[1] + R0.aufheulen[3]) / 2; const z0 = await zustand(p4);
    await T.start(cx, cy); await sleep(900); const tonHeul = await p4.evaluate(() => ({ ...window.__spiel.ton })); const z1 = await zustand(p4); await p4.screenshot({ path: path.join(OUT, `v5_k_${art}_knopf_gedrueckt.png`) }); await T.ende(); await sleep(1200);
    const tonLeer = await p4.evaluate(() => ({ ...window.__spiel.ton }));
    // Stick rechts fahren, dann Tonhöhe bei Fahrt messen; Knopf darf den Stick nicht stören
    const sx = R0.stickbasis_ruhe[0] + (R0.stickbasis_ruhe[2] - R0.stickbasis_ruhe[0]) / 2, sy = R0.stickbasis_ruhe[1] + (R0.stickbasis_ruhe[3] - R0.stickbasis_ruhe[1]) / 2;
    await p4.evaluate(() => window.__spiel.setzePose(985, 1380, -1.57)); await sleep(400); await T.start(sx, sy); for (let i = 1; i <= 10; i++) { await T.bewege(sx, sy - i * 6); await sleep(16); } await sleep(2200);
    const tonFahrt = await p4.evaluate(() => ({ ...window.__spiel.ton })); const zf = await zustand(p4); const R1 = await rechteck(); await p4.screenshot({ path: path.join(OUT, `v5_k_${art}_fahrt_stick.png`) }); await T.ende(); await sleep(300);
    const fps = await fpsMessen(p4, 3000);
    ERG.pruefungen['knopf_ton_' + art] = { rechtecke_ruhe: R0, stick_beim_fahren: R1.stickbasis_ruhe,
      ueberlappung: { knopf_stickzone: ueb(R0.aufheulen, R0.stickzone), knopf_stick_ruhe: ueb(R0.aufheulen, R0.stickbasis_ruhe), knopf_stick_fahrt: ueb(R0.aufheulen, R1.stickbasis_ruhe), knopf_minikarte: ueb(R0.aufheulen, R0.minikarte), knopf_lizenz: ueb(R0.aufheulen, R0.lizenz), knopf_tacho: ueb(R0.aufheulen, R0.tacho) },
      ton_vor_erster_beruehrung: tonVorher, ton_beim_aufheulen: tonHeul, ton_leerlauf_danach: tonLeer, ton_bei_fahrt: { ...tonFahrt, tempo_kmh: +(zf.v * 3.6).toFixed(1) },
      knopf_bewegt_roller_m: +Math.hypot(z1.x - z0.x, z1.y - z0.y).toFixed(2), fps_nach_fahrt: fps, konsole: S.log.konsole, seitenfehler: S.log.fehler };
    await S.ctx.close(); }
  // Werkstatt-Ort (bestätigt: 1 von 2) im Bild
  { const S = await seite(browser, V5, HANDY, false); const o = await S.p.evaluate(() => window.__spiel.daten().orte); await S.p.evaluate((c) => window.__spiel.setzePose(c[0], c[1] + 14, -1.57), o[0].c); await sleep(1500);
    await S.p.screenshot({ path: path.join(OUT, 'v5_o01_werkstatt.png') }); const st = await S.p.evaluate(() => { const D = window.__spiel.daten(); return { start: D.start, startkurs: D.startkurs }; });
    ERG.pruefungen.orte = { orte: o, startpunkt: st, seitenfehler: S.log.fehler }; await S.ctx.close(); }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ergebnis.json'), JSON.stringify(ERG, null, 1));
  console.log(JSON.stringify(ERG, (k, v) => (k.endsWith('proben') || k === 'spur' ? undefined : v), 1));
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
