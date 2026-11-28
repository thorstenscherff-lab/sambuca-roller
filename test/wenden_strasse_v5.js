// V5: Wenden auf der Straße bei 30/40 km/h auf einem Abschnitt IM Spielfeld (der V4-Abschnitt 909,175->742,79 liegt außerhalb des V5-Spielfelds).
// Abschnitt: längstes gerades Stück secondary/tertiary/unclassified ganz im Spielfeld (in V5 gesucht, für V4 gleich verwendet).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const W = require('./wenden.js');
const V5 = process.env.V5_URL || 'http://127.0.0.1:8769/?seed=1&verkehr=0', V4 = process.env.V4_URL || 'http://127.0.0.1:8768/'; const OUT = process.env.TEST_AUSGABE || path.join(__dirname, 'ergebnis');
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
(async () => { const b = await chromium.launch(); const erg = {}; let seg = null;
  for (const [v, url] of [['v5', V5], ['v4', V4]]) { const c = await b.newContext(HANDY); const p = await c.newPage(); const f = []; p.on('pageerror', (e) => f.push(String(e)));
    await p.goto(url); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await new Promise((r) => setTimeout(r, 600));
    if (!seg) seg = await p.evaluate(() => { const S = window.__spiel, D = S.daten(); let best = null; for (const s of D.strassen) { if (!['secondary', 'tertiary', 'unclassified'].includes(s.c)) continue; for (let k = 0; k < s.p.length - 2; k += 2) { const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay); let ok = true; for (let t = 0; t <= 1; t += .05) { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (!S.imKern(x, y) || S.inGebaeude(x, y) || S.parker.some((o) => Math.hypot(o.x - x, o.y - y) < 8)) ok = false; } if (ok && (!best || L > best.L)) best = { L, a: [ax, ay], b: [bx, by] }; } } return best; });
    const kurs = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]); erg[v] = { abschnitt: { laenge_m: +seg.L.toFixed(0), von: seg.a, nach: seg.b } };
    for (const v0 of [30, 40]) { const r = await W.wendeTest(p, { x: seg.a[0], y: seg.a[1], kurs, v0, m: 1, seite: 1 }); delete r.spur; erg[v]['v' + v0] = r; }
    erg[v].seitenfehler = f; await c.close(); }
  fs.writeFileSync(path.join(OUT, 'wenden_strasse.json'), JSON.stringify(erg, null, 1)); console.log(JSON.stringify(erg)); await b.close(); })();
