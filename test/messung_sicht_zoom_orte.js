// Sichtbarkeit, Zoom, Orte, Dächer-Stichprobe. Keine Nahclips: immer normales Spiel-Zoom (Stand bzw. erzwungenes Vmax).
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const V6 = process.env.V6_URL || 'http://127.0.0.1:8770/?seed=7';
const V5 = process.env.V5_URL || 'http://127.0.0.1:8769/?seed=7';
const OUT = process.env.TEST_AUSGABE || path.join(__dirname, '..', '..', 'v6-test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
const QUER = { ...HANDY, viewport: { width: 844, height: 390 } };
async function seite(browser, url, opt) {
  const ctx = await browser.newContext(opt); const p = await ctx.newPage();
  const log = { fehler: [] }; p.on('pageerror', (e) => log.fehler.push(String(e)));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 20000 });
  return { ctx, p, log };
}

async function zoomEinfrieren(p, f) {
  await p.evaluate((f) => {
    const S = window.__spiel;
    if (S.setzeZoom) { S.setzeZoom(f); return; }
    const kam = S.kamera, basis = Math.min(innerWidth, innerHeight) / 48, z = basis * f;
    Object.defineProperty(kam, 'z', { configurable: true, get: () => z, set: () => {} });
  }, f);
}

(async () => {
  const browser = await chromium.launch();
  const erg = { zeit: new Date().toString(), fehler: [] };
  fs.mkdirSync(path.join(OUT, 'sichtbarkeit'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'zoom'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'orte'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'daecher'), { recursive: true });

  // Daten: Menschen-Cluster und nächste Dachszene
  const info = await (async () => {
    const S = await seite(browser, V6, HANDY);
    const d = await S.p.evaluate(() => {
      const S = window.__spiel, V = S.v5(), D = S.daten();
      const menschen = V.menschen;
      // dichteste 3er-Gruppe
      let best = menschen[0], bestN = 0;
      for (const m of menschen) {
        const n = menschen.filter((q) => Math.hypot(q.c[0] - m.c[0], q.c[1] - m.c[1]) < 12).length;
        if (n > bestN) { bestN = n; best = m; }
      }
      const szenen = V.dachszenen; let sz = szenen[0], sd = 1e9;
      for (const s of szenen) { const d = Math.hypot(s.c[0] - best.c[0], s.c[1] - best.c[1]); if (d < sd) { sd = d; sz = s; } }
      // nächste Szene zum Start (für Fahrzoom-Nachweis in typischer Startlage, falls sichtbar)
      let szStart = szenen[0], ds = 1e9;
      for (const s of szenen) { const d = Math.hypot(s.c[0] - D.start[0], s.c[1] - D.start[1]); if (d < ds) { ds = d; szStart = s; } }
      return { mensch: best, menschN: bestN, szeneNah: sz, szeneStart: szStart, ds, orte: D.orte, zoom: S.zoomInfo(), version: S.version, menschen: menschen.length, szenen: szenen.length };
    });
    await S.ctx.close(); return d;
  })();
  erg.info = info;

  // Sichtbarkeit + Zoom V5/V6, hoch/quer, Stand/Vmax – volles Handybild, kein Zuschnitt
  for (const [ver, url] of [['v6', V6], ['v5', V5]]) {
    for (const [lage, opt] of [['hoch', HANDY], ['quer', QUER]]) {
      const S = await seite(browser, url, opt); const p = S.p;
      const zInfo0 = await p.evaluate(() => window.__spiel.zoomInfo ? window.__spiel.zoomInfo() : null);
      // Stand: Kamera 14 m südlich der Menschengruppe, Blick nach N, Zoom Stand erzwingen (nach dem Einschwingen)
      const m = info.mensch.c;
      await p.evaluate(({ x, y }) => { const S = window.__spiel; S.setzePose(x, y + 14, -Math.PI / 2); }, { x: m[0], y: m[1] });
      await zoomEinfrieren(p, ver === 'v6' ? 1.55 : 1.35);
      await sleep(900);
      const standPath = path.join(OUT, 'sichtbarkeit', `${ver}_${lage}_stand_menschen.png`);
      await p.screenshot({ path: standPath });
      // Szene: 16 m Abstand, normales Stand-Zoom (Szene typischerweise im oberen Mittelfeld, kein Nahclip)
      const sz = info.szeneNah.c;
      await p.evaluate(({ x, y }) => { const S = window.__spiel; S.setzePose(x, y + 16, -Math.PI / 2); }, { x: sz[0], y: sz[1] });
      await zoomEinfrieren(p, ver === 'v6' ? 1.55 : 1.35);
      await sleep(800);
      await p.screenshot({ path: path.join(OUT, 'sichtbarkeit', `${ver}_${lage}_stand_dachszene.png`) });
      // Fahrt-Zoom: gleiche Orte, Zoom = vmax (59 km/h), Roller steht nur für die Aufnahme (Zoom entspricht Fahrt)
      await p.evaluate(({ x, y }) => { const S = window.__spiel; S.setzePose(x, y + 14, -Math.PI / 2); }, { x: m[0], y: m[1] });
      await zoomEinfrieren(p, ver === 'v6' ? 0.82 : 0.66);
      await sleep(600);
      await p.screenshot({ path: path.join(OUT, 'sichtbarkeit', `${ver}_${lage}_fahrtzoom_menschen.png`) });
      await p.evaluate(({ x, y }) => { const S = window.__spiel; S.setzePose(x, y + 16, -Math.PI / 2); }, { x: sz[0], y: sz[1] });
      await zoomEinfrieren(p, ver === 'v6' ? 0.82 : 0.66);
      await sleep(600);
      await p.screenshot({ path: path.join(OUT, 'sichtbarkeit', `${ver}_${lage}_fahrtzoom_dachszene.png`) });
      // Zoom-Vergleich am Start (gleicher Ort, Stand und Vmax)
      await p.evaluate(() => { const S = window.__spiel, D = S.daten(); S.setzePose(D.start[0], D.start[1], D.startkurs ?? -2.25); });
      await zoomEinfrieren(p, ver === 'v6' ? 1.55 : 1.35);
      await sleep(700);
      const ziStand = await p.evaluate(() => window.__spiel.zoomInfo ? window.__spiel.zoomInfo() : { z: window.__spiel.kamera.z, faktor: window.__spiel.kamera.z / (Math.min(innerWidth, innerHeight) / 48), vw: innerWidth, vh: innerHeight });
      await p.screenshot({ path: path.join(OUT, 'zoom', `${ver}_${lage}_stand_start.png`) });
      await zoomEinfrieren(p, ver === 'v6' ? 0.82 : 0.66);
      await sleep(400);
      const ziVmax = await p.evaluate(() => window.__spiel.zoomInfo ? window.__spiel.zoomInfo() : { z: window.__spiel.kamera.z, faktor: window.__spiel.kamera.z / (Math.min(innerWidth, innerHeight) / 48), vw: innerWidth, vh: innerHeight });
      await p.screenshot({ path: path.join(OUT, 'zoom', `${ver}_${lage}_vmax_start.png`) });
      erg[`${ver}_${lage}`] = { zoomStand: ziStand, zoomVmax: ziVmax, zInfo0, fehler: S.log.fehler };
      await S.ctx.close();
    }
  }

  // Orte V6
  {
    const S = await seite(browser, V6, HANDY); const p = S.p;
    const orte = await p.evaluate(() => window.__spiel.daten().orte);
    for (const o of orte) {
      const name = (o.typ || o.t) + '_' + Math.round(o.c[0]);
      await p.evaluate((c) => { const S = window.__spiel; S.setzePose(c[0], c[1] + 16, -Math.PI / 2); if (S.setzeZoom) S.setzeZoom(S.zoomInfo().stand); }, o.c);
      await sleep(900);
      await p.screenshot({ path: path.join(OUT, 'orte', `v6_${name}.png`) });
    }
    // Minikarte-Ausschnitt: Seite mit beiden neuen Orten (Polizia / Werkstatt Catena liegen weit auseinander – je ein Bild)
    erg.orte = orte;
    await S.ctx.close();
  }

  // Dach-Pixel: gleiche Weltpunkte, pixelWelt V5 vs V6, Punkte > 8 m von jeder Dachszene
  {
    const S5 = await seite(browser, V5, HANDY);
    const S6 = await seite(browser, V6, HANDY);
    const pts = await S6.p.evaluate(() => {
      const D = window.__spiel.daten(), V = window.__spiel.v5(), szenen = V.dachszenen;
      const pts = [];
      for (const b of D.gebaeude) {
        if (b.m === 2) continue; // Brüstung/Flachdach-Variante ok, aber wir nehmen Satteldächer und Flachdächer
        let sx = 0, sy = 0, n = 0;
        for (let i = 0; i < b.p.length; i += 2) { sx += b.p[i]; sy += b.p[i + 1]; n++; }
        const x = sx / n, y = sy / n;
        if (szenen.some((s) => Math.hypot(s.c[0] - x, s.c[1] - y) < 8)) continue;
        if (!window.__spiel.imKern(x, y)) continue;
        pts.push([+x.toFixed(2), +y.toFixed(2)]);
        if (pts.length >= 80) break;
      }
      return pts;
    });
    const farbe = async (p, liste) => p.evaluate((liste) => liste.map(([x, y]) => window.__spiel.pixelWelt(x, y)), liste);
    // Kacheln anwärmen
    await farbe(S5.p, pts.slice(0, 3)); await farbe(S6.p, pts.slice(0, 3)); await sleep(400);
    const a = await farbe(S5.p, pts), b = await farbe(S6.p, pts);
    let maxd = 0, sum = 0, nGleich = 0;
    const abweich = [];
    for (let i = 0; i < pts.length; i++) {
      const d = Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2]);
      if (d === 0) nGleich++;
      if (d > maxd) maxd = d;
      sum += d;
      if (d > 0 && abweich.length < 8) abweich.push({ p: pts[i], v5: a[i], v6: b[i], d });
    }
    erg.daecher = { punkte: pts.length, identisch: nGleich, max_kanalabs_summe: maxd, mittel_kanalabs_summe: +(sum / pts.length).toFixed(3), abweichungen: abweich };
    // Vergleichsbilder gleicher Pose und gleichem Zoom-Faktor 1,35 (V5-Stand), damit der Dachmaßstab gleich ist
    const pose = pts[0];
    for (const [ver, P] of [['v5', S5.p], ['v6', S6.p]]) {
      await P.evaluate((c) => { const S = window.__spiel; S.setzePose(c[0], c[1] + 18, -Math.PI / 2); if (S.setzeZoom) S.setzeZoom(1.35); else S.kamera.z = (Math.min(innerWidth, innerHeight) / 48) * 1.35; }, pose);
      await sleep(800);
      await P.screenshot({ path: path.join(OUT, 'daecher', `${ver}_stand135_dachpunkt.png`) });
    }
    await S5.ctx.close(); await S6.ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'sicht_zoom_orte.json'), JSON.stringify(erg, null, 1));
  console.log(JSON.stringify(erg, null, 1));
  await browser.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
