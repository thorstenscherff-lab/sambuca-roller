// Dächer pixelgleich (V6 gegen 6.1): Kachelpixel (S.pixelWelt, gleiche Kachelskala, gleiches Handyprofil) an Innenpunkten der Gebäude, mindestens 1,0 m vom Dachrand.
// Ausgenommen sind nur Gebäude mit Dachszene (in V6 oder 6.1) und Gebäude, die ein Durchgang (tunnel=building_passage) schneidet; das sind die beiden gewollten Änderungen.
// Aufruf: node daecher_pixelgleich_v61.js <URL V6> <URL 6.1> <Ausgabe.json> [Gebäude=80] [Punkte je Gebäude=9]
const { chromium } = require('playwright'); const fs = require('fs');
const [U6, U61, OUT, NB = '80', NP = '9'] = process.argv.slice(2);
(async () => { const b = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
  const mk = async (u) => { const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); await p.goto(u + (u.includes('?') ? '&' : '?') + 'seed=1&verkehr=0&parker=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 }); return p; };
  const p6 = await mk(U6), p61 = await mk(U61);
  const info = await p61.evaluate(({ NB, NP }) => { const S = window.__spiel, D = S.daten(), V = S.v5(); const geb = D.gebaeude; const pip = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { if (((P[i + 1] > y) !== (P[j + 1] > y)) && (x < (P[j] - P[i]) * (y - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i])) c = !c; } return c; };
    const dist = (x, y, P) => { let m = 1e9; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], ay = P[j + 1], bx = P[i], by = P[i + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return m; };
    const ausn = new Set((V.dachszenen || []).map((d) => d.geb)); const pass = D.strassen.filter((s) => s.d);
    const kand = []; geb.forEach((g, i) => { if (ausn.has(g.i)) return; let durch = false; for (const s of pass) for (let k = 0; k < s.p.length; k += 2) if (pip(s.p[k], s.p[k + 1], g.p) || dist(s.p[k], s.p[k + 1], g.p) < 3) durch = true; if (!durch) kand.push(i); });
    const schritt = Math.max(1, Math.floor(kand.length / NB)); const wahl = []; for (let q = 0; q < kand.length && wahl.length < NB; q += schritt) wahl.push(kand[q]);
    const punkte = []; for (const i of wahl) { const g = geb[i], P = g.p; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < P.length; k += 2) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); y0 = Math.min(y0, P[k + 1]); y1 = Math.max(y1, P[k + 1]); }
      let n = 0, s = 7919 + i * 31; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; let versuche = 0; while (n < +NP && versuche++ < 400) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (pip(x, y, P) && dist(x, y, P) >= 1.0) { punkte.push({ g: g.i, x, y }); n++; } } }
    return { punkte, kandidaten: kand.length, gesamt: geb.length, ausgenommen_szene: ausn.size, durchgang_gebaeude: geb.length - kand.length - ausn.size }; }, { NB, NP });
  const lies = (p, pts) => p.evaluate((pts) => pts.map((q) => window.__spiel.pixelWelt(q.x, q.y)), pts);
  const a = await lies(p6, info.punkte), c = await lies(p61, info.punkte); let diff = 0; const abw = [];
  info.punkte.forEach((q, i) => { const d = Math.max(Math.abs(a[i][0] - c[i][0]), Math.abs(a[i][1] - c[i][1]), Math.abs(a[i][2] - c[i][2])); if (d > 0) { diff++; abw.push({ gebaeude: q.g, x: +q.x.toFixed(1), y: +q.y.toFixed(1), v6: a[i], v61: c[i] }); } });
  const erg = { gebaeude_gesamt: info.gesamt, ohne_szene_und_durchgang: info.kandidaten, ausgenommen_szene: info.ausgenommen_szene, ausgenommen_durchgang: info.durchgang_gebaeude, geprueft_gebaeude: new Set(info.punkte.map((q) => q.g)).size, punkte: info.punkte.length, abweichend: diff, abweichungen: abw.slice(0, 40) };
  fs.writeFileSync(OUT, JSON.stringify(erg, null, 1)); console.log(JSON.stringify({ ...erg, abweichungen: undefined })); await b.close(); })().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
