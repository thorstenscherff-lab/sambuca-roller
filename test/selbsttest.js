// Selbsttest Sambuca Roller v1 – Playwright, headless Chromium. Ergebnis: v1-test/ergebnis.json + Screenshots + Video
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const URL = 'http://127.0.0.1:8765/';
const OUT = process.env.TEST_AUSGABE || require('path').join(__dirname, 'ergebnis');
const STICH = require('./stichprobe.json');
const ERG = { zeit: new Date().toString(), pruefungen: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Vincenty-Inverse auf WGS84 (unabhängige Referenz für Abstände)
function vincenty(lat1, lon1, lat2, lon2) { const a = 6378137, f = 1 / 298.257223563, b = a * (1 - f), r = Math.PI / 180; const L = (lon2 - lon1) * r; const U1 = Math.atan((1 - f) * Math.tan(lat1 * r)), U2 = Math.atan((1 - f) * Math.tan(lat2 * r)); const sU1 = Math.sin(U1), cU1 = Math.cos(U1), sU2 = Math.sin(U2), cU2 = Math.cos(U2); let l = L, lp, sS, cS, sig, sA, c2A, c2Sm;
  for (let i = 0; i < 200; i++) { const sl = Math.sin(l), cl = Math.cos(l); sS = Math.sqrt((cU2 * sl) ** 2 + (cU1 * sU2 - sU1 * cU2 * cl) ** 2); if (sS === 0) return 0; cS = sU1 * sU2 + cU1 * cU2 * cl; sig = Math.atan2(sS, cS); sA = cU1 * cU2 * sl / sS; c2A = 1 - sA * sA; c2Sm = c2A ? cS - 2 * sU1 * sU2 / c2A : 0; const C = f / 16 * c2A * (4 + f * (4 - 3 * c2A)); lp = l; l = L + (1 - C) * f * sA * (sig + C * sS * (c2Sm + C * cS * (-1 + 2 * c2Sm * c2Sm))); if (Math.abs(l - lp) < 1e-12) break; }
  const u2 = c2A * (a * a - b * b) / (b * b); const A = 1 + u2 / 16384 * (4096 + u2 * (-768 + u2 * (320 - 175 * u2))), B = u2 / 1024 * (256 + u2 * (-128 + u2 * (74 - 47 * u2))); const dS = B * sS * (c2Sm + B / 4 * (cS * (-1 + 2 * c2Sm * c2Sm) - B / 6 * c2Sm * (-3 + 4 * sS * sS) * (-3 + 4 * c2Sm * c2Sm))); return b * A * (sig - dS); }
const hav = (a, b, c, d) => { const R = 6371008.8, r = Math.PI / 180; const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
function farbeKlasse([r, g, b]) {
  const nah = (h, t = 30) => { const n = parseInt(h.slice(1), 16); return Math.abs(r - (n >> 16)) + Math.abs(g - ((n >> 8) & 255)) + Math.abs(b - (n & 255)) < t; };
  if (['#4a494e', '#55545a', '#1f1c1e', '#b9b39c'].some((h) => nah(h))) return 'strasse';
  if (Math.max(r, g, b) - Math.min(r, g, b) < 14 && r < 72) return 'strasse'; // Asphalt im Hausschatten
  if (['#d8c8a0', '#c2b08a', '#bfae8a', '#a8987a', '#9b8458'].some((h) => nah(h))) return 'platz/weg';
  if (['#7c6b5b', '#655649', '#8f7d6b', '#b5694c', '#93523b', '#c47b5c', '#8d8c88', '#7a7975', '#9c9b97', '#c8865a', '#a86a44', '#dc9a6c', '#2a2420', '#f4e3b2', '#d9d6cc'].some((h) => nah(h, 40))) return 'dach';
  return 'anderes';
}
async function neueSeite(browser, mobil, video) {
  const opt = mobil ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' } : { viewport: { width: 1280, height: 800 } };
  if (video) opt.recordVideo = { dir: path.join(OUT, 'video-roh'), size: mobil ? { width: 390, height: 844 } : { width: 1280, height: 800 } };
  const ctx = await browser.newContext(opt); const p = await ctx.newPage();
  const log = { konsole: [], fehler: [], netzFehler: [], bytes: 0, anfragen: [] };
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.konsole.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => log.fehler.push(String(e)));
  p.on('requestfailed', (r) => log.netzFehler.push(r.url()));
  p.on('response', async (r) => { try { const b = await r.body(); log.bytes += b.length; log.anfragen.push([r.url().replace(URL, ''), r.status(), b.length]); } catch (e) {} });
  const t0 = Date.now();
  await p.goto(URL + '?fps');
  await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 20000 });
  log.wandMs = Date.now() - t0;
  log.timing = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), ersterFrame: window.__spiel.ladeMs, datenBereit: window.__spiel.datenMs }; });
  return { ctx, p, log };
}
const zustand = (p) => p.evaluate(() => { const s = window.__spiel; return { x: s.roller.x, y: s.roller.y, kurs: s.roller.kurs, v: s.roller.v, strasse: s.roller.strasse, kamX: s.kamera.x, kamY: s.kamera.y, kollisionen: s.kollisionen, fps: s.fps, frames: s.frames }; });
async function fpsMessen(p, ms) { return p.evaluate((ms) => new Promise((res) => { const t = []; let l = performance.now(); const f = (n) => { t.push(n - l); l = n; if (t.length && n - t0 < ms) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); const mittel = t.reduce((a, b) => a + b, 0) / t.length; res({ frames: t.length, fpsMittel: +(1000 / mittel).toFixed(1), frameMsMedian: +t[Math.floor(t.length / 2)].toFixed(1), frameMsP95: +t[Math.floor(t.length * .95)].toFixed(1) }); } }; const t0 = performance.now(); requestAnimationFrame(f); }), ms); }
async function autopilot(p, punkte, maxMs, schussPrefix, schussAlleMs) {
  // fährt per Tastatur (Pfeiltasten) zu Wegpunkten (Weltkoordinaten); Bildserie optional
  const k = p.keyboard; let i = 0; const t0 = Date.now(); let naechsterSchuss = 0, nr = 0; const spur = [];
  await k.down('ArrowUp');
  while (i < punkte.length && Date.now() - t0 < maxMs) {
    const z = await zustand(p); spur.push([+z.x.toFixed(1), +z.y.toFixed(1)]);
    const [tx, ty] = punkte[i]; const d = Math.hypot(tx - z.x, ty - z.y);
    if (d < 6) { i++; continue; }
    let w = Math.atan2(ty - z.y, tx - z.x) - z.kurs; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI;
    if (w > .08) { await k.up('ArrowLeft'); await k.down('ArrowRight'); } else if (w < -.08) { await k.up('ArrowRight'); await k.down('ArrowLeft'); } else { await k.up('ArrowLeft'); await k.up('ArrowRight'); }
    if (Math.abs(w) > .9 && z.v > 5) await k.down('Space'); else await k.up('Space');
    if (schussPrefix && Date.now() - t0 >= naechsterSchuss) { naechsterSchuss += schussAlleMs; nr++; await p.screenshot({ path: `${schussPrefix}_${String(nr).padStart(2, '0')}.png` }); }
    await sleep(40);
  }
  for (const t of ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space']) await k.up(t);
  return { erreicht: i, von: punkte.length, ms: Date.now() - t0, spur };
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(path.join(OUT, 'fahrt'), { recursive: true });
  const browser = await chromium.launch();
  // ================= MOBIL =================
  const M = await neueSeite(browser, true, true); const p = M.p;
  const D = await p.evaluate(() => { const d = window.__spiel.daten(); return { meta: d.meta, start: d.start, wz: d.wahrzeichen, namen: d.namen, corso: d.strassen.filter((s) => d.namen[s.n] === 'Corso Umberto I').map((s) => ({ p: s.p, d: s.d })) }; });
  await sleep(800);
  await p.screenshot({ path: path.join(OUT, 'm01_start_piazza_della_vittoria.png') });
  ERG.pruefungen.laden_mobil = { ok: M.log.fehler.length === 0 && M.log.konsole.length === 0 && M.log.netzFehler.length === 0, ...M.log.timing, wandMs: M.log.wandMs, uebertragenBytes: M.log.bytes, anfragen: M.log.anfragen, konsole: M.log.konsole, seitenfehler: M.log.fehler, netzFehler: M.log.netzFehler };
  ERG.pruefungen.touch_sichtbar = await p.evaluate(() => getComputedStyle(document.getElementById('touch')).display !== 'none');
  // --- Touch: Gas-Knopf halten (CDP-Touch) + Stick lenken
  const cdp = await p.context().newCDPSession(p);
  const box = async (sel) => { const b = await p.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const gas = await box('#gas'), stick = await box('#stickbasis');
  let z0 = await zustand(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }] });
  await sleep(2000);
  let z1 = await zustand(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }, { x: stick.x, y: stick.y, id: 2 }] });
  for (let s = 1; s <= 5; s++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }, { x: stick.x - 9 * s, y: stick.y, id: 2 }] }); await sleep(30); }
  await sleep(900);
  let z2 = await zustand(p);
  await p.screenshot({ path: path.join(OUT, 'm02_touch_fahrt_lenken.png') });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(200);
  const bremse = await box('#bremse');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bremse.x, y: bremse.y, id: 3 }] }); await sleep(1200);
  let z3 = await zustand(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  let dk = z2.kurs - z1.kurs;
  ERG.pruefungen.touch = { ok: Math.hypot(z1.x - z0.x, z1.y - z0.y) > 5 && z1.v > 3 && dk < -0.2 && Math.abs(z3.v) < 1, gasStrecke_m: +Math.hypot(z1.x - z0.x, z1.y - z0.y).toFixed(1), tempoNachGas_kmh: +(z1.v * 3.6).toFixed(1), kursAenderungStickLinks_rad: +dk.toFixed(2), tempoNachBremse_kmh: +(z3.v * 3.6).toFixed(1), kollisionenDabei: z3.kollisionen - z0.kollisionen };
  // --- Fahrt über den Corso (Tastatur-Autopilot), Bildserie, Video läuft mit
  const corso = D.corso.find((c) => !c.d && c.p.length > 30).p; const wp = []; for (let i = 0; i < corso.length; i += 2) wp.push([corso[i], corso[i + 1]]);
  // Startpunkt: Corso-Punkt nahe der Piazza, Richtung Nordost
  let si = 0, sb = 1e9; wp.forEach(([x, y], i) => { const d = Math.hypot(x - D.start[0], y - D.start[1]); if (d < sb) { sb = d; si = i; } });
  const start = wp[Math.max(0, si - 4)];
  await p.evaluate(([x, y, k]) => window.__spiel.setzePose(x, y, k), [start[0], start[1], Math.atan2(wp[si][1] - start[1], wp[si][0] - start[0])]);
  await sleep(300);
  const fps0 = fpsMessen(p, 8000);
  const fahrt = await autopilot(p, wp.slice(Math.max(0, si - 3)), 45000, path.join(OUT, 'fahrt', 'corso'), 2500);
  ERG.pruefungen.fps_mobil_waehrendFahrt = await fps0;
  // Durchfahrt Municipio + weiter Richtung Chiesa Madre
  const nachMadre = D.corso.filter((c) => c.p.length <= 10).flatMap((c) => { const r = []; for (let i = 0; i < c.p.length; i += 2) r.push([c.p[i], c.p[i + 1]]); return r; });
  const fahrt2 = await autopilot(p, nachMadre, 15000, path.join(OUT, 'fahrt', 'zur_chiesa_madre'), 2500);
  const zEnde = await zustand(p);
  ERG.pruefungen.fahrt_corso = { wegpunkteErreicht: `${fahrt.erreicht}/${fahrt.von}`, dauer_s: fahrt.ms / 1000, weiterBisChiesaMadre: `${fahrt2.erreicht}/${fahrt2.von}`, kollisionenGesamt: zEnde.kollisionen, ende: zEnde };
  // Kamera folgt: Abstand Kamera–Roller über die Spur
  await p.evaluate(([x, y, k]) => window.__spiel.setzePose(x, y, k), [start[0], start[1], Math.atan2(wp[si][1] - start[1], wp[si][0] - start[0])]); await sleep(400);
  ERG.pruefungen.kamera = await (async () => { const proben = []; const z0 = await zustand(p); await p.keyboard.down('ArrowUp'); for (let i = 0; i < 40; i++) { if (i === 20) await p.keyboard.down('ArrowLeft'); { const bp = await p.evaluate(() => window.__spiel.bildschirmPos()); proben.push(bp); await sleep(80); } } await p.keyboard.up('ArrowUp'); await p.keyboard.up('ArrowLeft'); const z = await zustand(p);
    const xs = proben.map((b) => b[0]), ys = proben.map((b) => b[1]); const [, , vw, vh] = proben[0];
    return { ok: Math.min(...xs) > vw * .2 && Math.max(...xs) < vw * .8 && Math.min(...ys) > vh * .15 && Math.max(...ys) < vh * .75, rollerStrecke_m: +Math.hypot(z.x - z0.x, z.y - z0.y).toFixed(1), rollerBildschirm_x_px: [Math.round(Math.min(...xs)), Math.round(Math.max(...xs))], rollerBildschirm_y_px: [Math.round(Math.min(...ys)), Math.round(Math.max(...ys))], viewport: [vw, vh], hinweis: 'Roller bleibt im mittleren Bildbereich, obwohl er fährt und kurvt → Kamera folgt (Touch: Kamera 10 % nach unten versetzt, damit der Roller über den Bedienknöpfen sitzt)' }; })();
  // --- Screenshots an Orten
  const orte = [
    { n: 'm10_corso_umberto_I', xy: wp[Math.max(0, si - 6)], kurs: Math.atan2(wp[si][1] - wp[Math.max(0, si - 6)][1], wp[si][0] - wp[Math.max(0, si - 6)][0]) },
    { n: 'm11_piazza_della_vittoria', xy: D.start, kurs: -0.7 },
    { n: 'm12_chiesa_madre', ll: [37.65021, 13.11520], kurs: 0.6 },
    { n: 'm13_municipio_durchfahrt', ll: [37.648858, 13.1129047], kurs: 0.85 },
  ];
  ERG.pruefungen.orte = [];
  for (const o of orte) {
    const [x, y] = o.xy || await p.evaluate(([a, b]) => window.__spiel.ll2w(a, b), o.ll);
    await p.evaluate(([x, y, k]) => window.__spiel.setzePose(x, y, k), [x, y, o.kurs]); await sleep(1300);
    const f = path.join(OUT, o.n + '.png'); await p.screenshot({ path: f }); const z = await zustand(p);
    const ll = await p.evaluate(([x, y]) => window.__spiel.w2ll(x, y), [x, y]);
    ERG.pruefungen.orte.push({ datei: f, welt: [+x.toFixed(1), +y.toFixed(1)], latlon: ll.map((v) => +v.toFixed(6)), hudStrasse: z.strasse });
  }
  // --- Kollision: frontal gegen Gebäude (Santa Caterina und 5 zufällige Hauswände)
  const koll = await p.evaluate(() => { const d = window.__spiel.daten(); const res = [];
    const ziele = [d.gebaeude.find((b) => b.i === 238053634)].concat(d.gebaeude.filter((b, i) => i % 41 === 5).slice(0, 14));
    for (const b of ziele) { const p = b.p; // längste Kante, Mittelpunkt, Außennormale
      let best = 0, bk = 0; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const l = Math.hypot(p[j] - p[k], p[j + 1] - p[k + 1]); if (l > best) { best = l; bk = k; } }
      const j = (bk + 2) % p.length; const mx = (p[bk] + p[j]) / 2, my = (p[bk + 1] + p[j + 1]) / 2; let nx = -(p[j + 1] - p[bk + 1]) / best, ny = (p[j] - p[bk]) / best;
      if (window.__spiel.inGebaeude(mx + nx * 1.5, my + ny * 1.5)) { nx = -nx; ny = -ny; }
      res.push({ id: b.i, x: mx + nx * 9, y: my + ny * 9, kurs: Math.atan2(-ny, -nx), wand: [mx, my] }); }
    return res; });
  ERG.pruefungen.kollision = [];
  for (const k of koll) {
    if (await p.evaluate(([x, y]) => window.__spiel.inGebaeude(x, y), [k.x, k.y])) { ERG.pruefungen.kollision.push({ id: k.id, uebersprungen: 'Startpunkt liegt in Nachbargebäude' }); continue; }
    await p.evaluate(([x, y, kk]) => window.__spiel.setzePose(x, y, kk), [k.x, k.y, k.kurs]);
    const vorher = (await zustand(p)).kollisionen; await p.keyboard.down('ArrowUp'); let drin = 0, minAbst = 1e9;
    for (let i = 0; i < 45; i++) { await sleep(60); const z = await zustand(p); if (await p.evaluate(([x, y]) => window.__spiel.inGebaeude(x, y), [z.x, z.y])) drin++; minAbst = Math.min(minAbst, Math.hypot(z.x - k.wand[0], z.y - k.wand[1])); }
    await p.keyboard.up('ArrowUp'); const z = await zustand(p);
    if (k.id === 238053634) await p.screenshot({ path: path.join(OUT, 'm14_kollision_santa_caterina.png') });
    ERG.pruefungen.kollision.push({ osmWay: k.id, kollisionGezaehlt: z.kollisionen - vorher, probenImGebaeude: drin, minAbstandWandmitte_m: +minAbst.toFixed(2) });
  }
  // --- Positionsabgleich OSM ↔ Spiel
  const pos = await p.evaluate((S) => { const s = window.__spiel; const d = s.daten().meta; const f = (o) => { const [x, y] = s.ll2w(o.lat, o.lon); const n9 = []; for (const dx of [-.5, 0, .5]) for (const dy of [-.5, 0, .5]) n9.push(s.pixelWelt(x + dx, y + dy)); return { ...o, x, y, px: s.pixelWelt(x, y), n9, imAusschnitt: x >= 0 && y >= 0 && x <= d.breite && y <= d.hoehe }; }; return { str: S.strassen.map(f), geb: S.gebaeude.map(f) }; }, STICH);
  const mehrheit = (o) => { const m = {}; for (const px of o.n9) { const c = farbeKlasse(px); m[c] = (m[c] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; };
  const kl = (a) => a.reduce((m, o) => { const c = farbeKlasse(o.px); m[c] = (m[c] || 0) + 1; return m; }, {});
  const kl9 = (a) => a.reduce((m, o) => { const c = mehrheit(o); m[c] = (m[c] || 0) + 1; return m; }, {});
  // Maßstab: Abstände im Spiel gegen Haversine (unabhängig gerechnet)
  const fehler = []; for (let i = 0; i + 1 < pos.str.length; i++) { const a = pos.str[i], b = pos.str[i + 1]; const dS = Math.hypot(a.x - b.x, a.y - b.y), dH = vincenty(a.lat, a.lon, b.lat, b.lon); fehler.push(Math.abs(dS - dH)); }
  ERG.pruefungen.positionsabgleich = { strassenknoten: pos.str.length, ausserhalbAusschnitt: pos.str.filter((o) => !o.imAusschnitt).length, pixelklassen_strassenknoten_1px: kl(pos.str), pixelklassen_strassenknoten_3x3mehrheit: kl9(pos.str), pixelklassen_gebaeude_3x3mehrheit: kl9(pos.geb), gebaeude_innenpunkte: pos.geb.length, pixelklassen_gebaeude: kl(pos.geb), abstandsfehler_gegenVincentyWGS84_m_max: +Math.max(...fehler).toFixed(2), abstandsfehler_gegenVincentyWGS84_m_mittel: +(fehler.reduce((a, b) => a + b, 0) / fehler.length).toFixed(3), abstand_mittel_m: +(pos.str.slice(1).reduce((a, b, i) => a + Math.hypot(b.x - pos.str[i].x, b.y - pos.str[i].y), 0) / (pos.str.length - 1)).toFixed(0), abweichler: pos.str.filter((o) => mehrheit(o) !== 'strasse').map((o) => ({ way: o.osm_way, name: o.name, px: o.px, klasse3x3: mehrheit(o), imAusschnitt: o.imAusschnitt })).concat(pos.geb.filter((o) => farbeKlasse(o.px) !== 'dach').map((o) => ({ gebaeude: o.osm_way, px: o.px, klasse: farbeKlasse(o.px) }))) };
  ERG.pruefungen.konsole_nach_test_mobil = { konsole: M.log.konsole, seitenfehler: M.log.fehler };
  const vid = await p.video().path(); await M.ctx.close(); fs.copyFileSync(vid, path.join(OUT, 'testfahrt_mobil.webm'));
  // ================= DESKTOP =================
  const Dk = await neueSeite(browser, false, false); const q = Dk.p;
  await sleep(600); await q.screenshot({ path: path.join(OUT, 'd01_desktop_start.png') });
  const a0 = await zustand(q); await q.keyboard.down('KeyW'); await sleep(1800); const a1 = await zustand(q); await q.keyboard.down('KeyD'); await sleep(700); await q.keyboard.up('KeyD'); const a2 = await zustand(q); await q.keyboard.up('KeyW');
  await q.keyboard.down('Space'); await sleep(1500); await q.keyboard.up('Space'); const a3 = await zustand(q);
  const fpsD = await fpsMessen(q, 5000);
  await q.screenshot({ path: path.join(OUT, 'd02_desktop_tastatur.png') });
  ERG.pruefungen.desktop = { ladenOk: Dk.log.fehler.length === 0 && Dk.log.konsole.length === 0, ...Dk.log.timing, touchSteuerungSichtbar: await q.evaluate(() => document.body.classList.contains('touch')), tastaturStrecke_m: +Math.hypot(a1.x - a0.x, a1.y - a0.y).toFixed(1), tempo_kmh: +(a1.v * 3.6).toFixed(1), kursAenderungRechts_rad: +(a2.kurs - a1.kurs).toFixed(2), tempoNachBremse_kmh: +(a3.v * 3.6).toFixed(1), fps: fpsD, konsole: Dk.log.konsole, seitenfehler: Dk.log.fehler };
  await Dk.ctx.close(); await browser.close();
  fs.writeFileSync(path.join(OUT, 'ergebnis.json'), JSON.stringify(ERG, null, 1));
  console.log(JSON.stringify(ERG, (k, v) => (k === 'anfragen' || k === 'spur' ? undefined : v), 1));
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
