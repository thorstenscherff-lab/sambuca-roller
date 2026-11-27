// Selbsttest Sambuca Roller V2 – Playwright, headless Chromium. Vergleich mit V1 (lokal). Ergebnis: v2-test/ergebnis.json
// Start: python3 -m http.server 8766 im Ordner v2, python3 -m http.server 8765 im Ordner v1
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const V2 = process.env.V2_URL || 'http://127.0.0.1:8766/', V1 = process.env.V1_URL || 'http://127.0.0.1:8765/';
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
const zustand = (p) => p.evaluate(() => { const r = window.__spiel.roller; return { x: r.x, y: r.y, v: Math.hypot(r.vx, r.vy), vf: r.v, kurs: r.kurs, kol: window.__spiel.kollisionen, fps: window.__spiel.fps }; });
async function fpsMessen(p, ms) { const f0 = await p.evaluate(() => window.__spiel.frames); const t0 = Date.now(); await sleep(ms); const f1 = await p.evaluate(() => window.__spiel.frames); return +((f1 - f0) / ((Date.now() - t0) / 1000)).toFixed(1); }
// Route Corso Umberto I (SW-Ende) -> Chiesa Madre über den OSM-Straßengraph (Dijkstra), identisch für V1 und V2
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
// Autopilot im Browser: V2 per Stick-Schnittstelle (gleicher Eingabeweg wie Touch-Stick), V1 per Tastaturereignissen (W/A/D/Leertaste)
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

(async () => {
  const browser = await chromium.launch({ args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
  // ---------- V2 Handy hoch: Laden, Touch-Stick ----------
  const M = await seite(browser, V2, HANDY, true); const p = M.p;
  const D = await p.evaluate(() => window.__spiel.daten()); const R = route(D);
  ERG.route = { start: R.start, ziel: R.ziel, punkte: R.pfad.length, laenge_m: +R.laenge.toFixed(0), beschreibung: 'Corso Umberto I (SW-Ende) -> Corso -> Via Belvedere -> Chiesa Madre, kürzester Weg im OSM-Straßengraph' };
  const ui = await p.evaluate(() => ({ gasKnopf: !!document.getElementById('gas'), bremseKnopf: !!document.getElementById('bremse'), touch: document.body.classList.contains('touch'), stick: document.getElementById('stickbasis').getBoundingClientRect().toJSON(), titel: document.getElementById('titel').textContent, credit: document.getElementById('lizenz').textContent.trim(), version: window.__spiel.version }));
  await sleep(500); await p.screenshot({ path: path.join(OUT, 'v2_m01_start.png') });
  await p.evaluate(() => window.__spiel.setzePose(985, 1380, -1.57)); await sleep(700); // offene Stelle am SW-Ende des Corso
  const T = await cdpTouch(p); const z0 = await zustand(p);
  await T.start(110, 720); for (let i = 1; i <= 10; i++) { await T.bewege(110, 720 - i * 6); await sleep(16); } // Stick nach oben = Norden
  await sleep(1500); const z1 = await zustand(p); await p.screenshot({ path: path.join(OUT, 'v2_m02_stick_nord.png') });
  for (let i = 1; i <= 10; i++) { await T.bewege(110 + i * 6, 660 + i * 6); await sleep(16); } // Stick nach rechts = Osten
  await sleep(1500); const z2 = await zustand(p);
  await T.bewege(110 + 26, 720); await sleep(1800); const z2b = await zustand(p); const pos2b = [z2b.x, z2b.y]; // halber Ausschlag nach Osten
  await T.ende(); const tLos = Date.now(); let z3; for (;;) { z3 = await zustand(p); if (z3.v < .3 || Date.now() - tLos > 8000) break; await sleep(50); } const ausroll_s = (Date.now() - tLos) / 1000;
  ERG.pruefungen.handy_hoch = { ladeMs: M.log.ladeMs, ui, stick_nord: { strecke_m: +Math.hypot(z1.x - z0.x, z1.y - z0.y).toFixed(1), richtung_grad: +(Math.atan2(z1.y - z0.y, z1.x - z0.x) * 180 / Math.PI).toFixed(0), tempo_kmh: +(z1.v * 3.6).toFixed(1), erwartet: 'ca. -90° (Norden/oben)' },
    stick_ost: { kurs_grad: +(z2.kurs * 180 / Math.PI % 360).toFixed(0), tempo_kmh: +(z2.v * 3.6).toFixed(1), erwartet: 'Kurs gegen 0° (Osten/rechts)' }, halber_ausschlag_kmh: +(z2b.v * 3.6).toFixed(1), ausrollen_bis_stand_s: +ausroll_s.toFixed(1), tempo_vor_loslassen_kmh: +(z2b.v * 3.6).toFixed(1) };
  // Gleit-Test V2: lange gerade Wand suchen (Kante >= 25 m, außen frei)
  const wand = await p.evaluate(() => { const D = window.__spiel.daten(); const S = window.__spiel; let best = null;
    for (const b of D.gebaeude) { const q = b.p; for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length; const ax = q[k], ay = q[k + 1], bx = q[j], by = q[j + 1]; const L = Math.hypot(bx - ax, by - ay); if (L < 25 || L > 45) continue;
      let nx = -(by - ay) / L, ny = (bx - ax) / L; const mx = (ax + bx) / 2, my = (ay + by) / 2; if (S.inGebaeude(mx + nx * 1, my + ny * 1)) { nx = -nx; ny = -ny; } let frei = true; for (let t = .05; t <= .95; t += .05) for (const d of [1.5, 4, 7]) if (S.inGebaeude(ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d)) frei = false; if (!frei) continue;
      if (!best || Math.hypot(mx - 1400, my - 950) < Math.hypot(best[6] - 1400, best[7] - 950)) best = [ax, ay, bx, by, nx, ny, mx, my, b.i]; } } return best; });
  ERG.wand = { osmGebaeude: wand[8], laenge_m: +Math.hypot(wand[2] - wand[0], wand[3] - wand[1]).toFixed(1), mitte: [wand[6].toFixed(1), wand[7].toFixed(1)] };
  const g2 = await gleittest(p, wand, 'stick'); await p.screenshot({ path: path.join(OUT, 'v2_m03_gleiten_wand.png') });
  // Schnellfahrt V2 (mit Video)
  const f2 = await schnellfahrt(p, R, 'stick', 150); await p.screenshot({ path: path.join(OUT, 'v2_m04_ziel_chiesa_madre.png') });
  const fps2 = await fpsMessen(p, 3000);
  ERG.pruefungen.handy_hoch.konsole = M.log.konsole; ERG.pruefungen.handy_hoch.seitenfehler = M.log.fehler; ERG.pruefungen.handy_hoch.netzFehler = M.log.netzFehler; ERG.pruefungen.handy_hoch.fps_ruhe = fps2;
  const vid = await p.video().path(); await M.ctx.close(); fs.copyFileSync(vid, path.join(OUT, 'v2_testfahrt_handy.webm'));
  // ---------- V1 zum Vergleich (gleiche Wand, gleiche Route, Tastatur-Autopilot) ----------
  const A = await seite(browser, V1, HANDY, false);
  const g1 = await gleittest(A.p, wand, 'tasten');
  const R2 = route(D, [1336.4, 1038.8], [1539.2, 753.6]); ERG.route_gassen = { punkte: R2.pfad.length, laenge_m: +R2.laenge.toFixed(0), beschreibung: 'Via Roma (Süd) -> Gassen der Altstadt -> Via Fantasma, kürzester Weg im OSM-Straßengraph' };
  const f1g = await schnellfahrt(A.p, R2, 'tasten', 150);
  const f1 = await schnellfahrt(A.p, R, 'tasten', 150); await A.p.screenshot({ path: path.join(OUT, 'v1_m04_ende_schnellfahrt.png') });
  ERG.pruefungen.v1_vergleich = { konsole: A.log.konsole, seitenfehler: A.log.fehler };
  await A.ctx.close();
  // V2 Schnellfahrt zusätzlich mit Fps-Messung während der Fahrt (ohne Video)
  const M2 = await seite(browser, V2, HANDY, false); let fpsFahrt = []; const fpsIv = setInterval(async () => { try { fpsFahrt.push(await M2.p.evaluate(() => window.__spiel.fps)); } catch (_) {} }, 1000);
  const f2b = await schnellfahrt(M2.p, R, 'stick', 150); clearInterval(fpsIv);
  const f2g = await schnellfahrt(M2.p, R2, 'stick', 150); await M2.p.screenshot({ path: path.join(OUT, 'v2_m05_ziel_via_fantasma.png') }); await M2.ctx.close();
  ERG.pruefungen.gleiten = { v2: { ...g2, proben: undefined }, v1: { ...g1, proben: undefined }, v2_proben: g2.proben, v1_proben: g1.proben };
  ERG.pruefungen.schnellfahrt = { v2: { ...f2, spur: undefined }, v2_wiederholung: { ...f2b, spur: undefined, fps_waehrend_fahrt: fpsFahrt.slice(1) }, v1: { ...f1, spur: undefined } };
  ERG.pruefungen.gassenfahrt = { v2: { ...f2g, spur: undefined }, v1: { ...f1g, spur: undefined } };
  fs.writeFileSync(path.join(OUT, 'spuren.json'), JSON.stringify({ v2: f2.spur, v1: f1.spur, route: R.pfad }));
  // ---------- Vorher/Nachher-Bilder gleiche Stelle ----------
  const ORTE = [['piazza_della_vittoria', null], ['corso_umberto_I', [1150, 1230, -0.8]], ['quartiere_saraceno', [1600, 745, 0]], ['chiesa_madre', [1660, 745, -1.57]], ['via_roma_gasse', [1305, 900, -1.6]]];
  for (const [ver, url] of [['v1', V1], ['v2', V2]]) { const S = await seite(browser, url, HANDY, false);
    for (const [name, pose] of ORTE) { if (pose) await S.p.evaluate(([x, y, k]) => window.__spiel.setzePose(x, y, k), pose); else await S.p.evaluate(() => { const D = window.__spiel.daten(); window.__spiel.setzePose(D.start[0], D.start[1], -2.25); }); await sleep(1600); await S.p.screenshot({ path: path.join(OUT, 'vergleich_' + name + '_' + ver + '.png') }); }
    ERG.pruefungen['vergleich_' + ver] = { konsole: S.log.konsole, seitenfehler: S.log.fehler }; await S.ctx.close(); }
  // ---------- Handy quer (R5) ----------
  const Q = await seite(browser, V2, QUER, false); const qp = Q.p;
  const Tq = await cdpTouch(qp); await Tq.start(120, 300); for (let i = 1; i <= 8; i++) { await Tq.bewege(120 + i * 5, 300 - i * 3); await sleep(16); } await sleep(1500);
  const zq = await zustand(qp); await qp.screenshot({ path: path.join(OUT, 'v2_q01_quer_fahrt.png') });
  const quer = await qp.evaluate(() => { const b = document.getElementById('stickbasis').getBoundingClientRect(), t = document.getElementById('touch').getBoundingClientRect(); return { stick_px: Math.round(b.height), stick_anteil_hoehe: +(b.height / innerHeight).toFixed(2), touchfeld: [Math.round(t.width), Math.round(t.height)], hoehe: innerHeight, breite: innerWidth, pedale: !!document.getElementById('gas') }; });
  await Tq.ende(); await sleep(300);
  ERG.pruefungen.handy_quer = { ...quer, tempo_kmh: +(zq.v * 3.6).toFixed(1), v1_zum_vergleich: 'V1 quer: Gas 120 px + Abstand 30 px auf 390 px ≈ 1/3 der Höhe', konsole: Q.log.konsole, seitenfehler: Q.log.fehler };
  await Q.ctx.close();
  // ---------- Desktop Tastatur ----------
  const Dk = await seite(browser, V2, { viewport: { width: 1280, height: 800 } }, false); const q = Dk.p;
  await sleep(500); const a0 = await zustand(q); await q.keyboard.down('KeyW'); await sleep(1800); const a1 = await zustand(q); await q.keyboard.down('KeyD'); await sleep(600); await q.keyboard.up('KeyD'); const a2 = await zustand(q); await q.keyboard.up('KeyW');
  await q.keyboard.down('Space'); await sleep(1200); await q.keyboard.up('Space'); const a3 = await zustand(q);
  const fpsD = await fpsMessen(q, 4000); await q.screenshot({ path: path.join(OUT, 'v2_d01_desktop.png') });
  ERG.pruefungen.desktop = { ladeMs: Dk.log.ladeMs, touchSichtbar: await q.evaluate(() => document.body.classList.contains('touch')), strecke_m: +Math.hypot(a1.x - a0.x, a1.y - a0.y).toFixed(1), tempo_kmh: +(a1.v * 3.6).toFixed(1), kursAenderung_rad: +(a2.kurs - a1.kurs).toFixed(2), tempoNachBremse_kmh: +(a3.v * 3.6).toFixed(1), fps: fpsD, konsole: Dk.log.konsole, seitenfehler: Dk.log.fehler };
  await Dk.ctx.close(); await browser.close();
  fs.writeFileSync(path.join(OUT, 'ergebnis.json'), JSON.stringify(ERG, null, 1));
  console.log(JSON.stringify(ERG, (k, v) => (k.endsWith('proben') || k === 'spur' ? undefined : v), 1));
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
