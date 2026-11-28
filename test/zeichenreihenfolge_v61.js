// C: Nebenstraßen dürfen Corso und Viale Gramsci nie überlagern. Pixelprüfung im Kachelbild (Welt-Pixel, wie im Spiel gezeichnet):
// Messpunkte auf der Mittellinie der belebten Straßen (Corso: Kern #47443f, Gramsci: Asphalt) an Einmündungen (≤ 7 m von der Mittellinie einer anderen Straße)
// und überall (alle 2 m). Ein Punkt ist „überdeckt“, wenn das Pixel deutlich heller ist als der Soll-Belag (Summe der Kanäle > Soll + 60) und kein Dach/Durchgang/Platz darüber liegt.
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(URL + '?seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  const erg = await p.evaluate(() => { const S = window.__spiel, D = S.daten(); const nC = D.namen.indexOf('Corso Umberto I'), nG = D.namen.indexOf('Viale Antonio Gramsci');
    const pol = (s) => { const q = []; for (let k = 0; k < s.p.length; k += 2) q.push([s.p[k], s.p[k + 1]]); return q; };
    const dist = (x, y, P) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = dx * dx + dy * dy; let t = l ? ((x - P[i][0]) * dx + (y - P[i][1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); m = Math.min(m, Math.hypot(x - P[i][0] - t * dx, y - P[i][1] - t * dy)); } return m; };
    const andere = D.strassen.map((s, i) => ({ i, P: pol(s), n: s.n, d: s.d, c: s.c, b: s.b }));
    const soll = { [nC]: [71, 68, 63] }; let alle = 0, ueber = 0, jAlle = 0, jUeber = 0; const liste = [];
    for (const t of D.strassen) { if (t.n !== nC && t.n !== nG) continue; if (t.d) continue; const P = pol(t); let acc = 0;
      for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); for (let d = 0; d < L; d += 2) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * d / L, y = P[i][1] + (P[i + 1][1] - P[i][1]) * d / L;
          if (S.inGebaeude(x, y)) continue; const junction = andere.some((o) => o.n !== t.n && !o.d && dist(x, y, o.P) < 7 && o.c !== 'steps');
          const nx = -(P[i + 1][1] - P[i][1]) / L, ny = (P[i + 1][0] - P[i][0]) / L;
          // Gramsci hat gestrichelte Mittellinie: dort 1,2 m seitlich messen (beide Seiten); Corso hat keine Mittellinie
          for (const u of (t.n === nG ? [-1.2, 1.2] : [0])) { const X = x + nx * u, Y = y + ny * u; if (S.inGebaeude(X, Y)) continue; liste.push({ x: +X.toFixed(1), y: +Y.toFixed(1), n: t.n, j: junction, c: S.pixelWelt(X, Y) }); } } } }
    // Referenz Gramsci = häufigster Wert
    const med = (arr) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length / 2)];
    const g = liste.filter((q) => q.n === nG && !q.j); const refG = g.length ? [med(g.map((q) => q.c[0])), med(g.map((q) => q.c[1])), med(g.map((q) => q.c[2]))] : [0, 0, 0];
    const mal = [];
    for (const q of liste) { const ref = q.n === nC ? [71, 68, 63] : refG; const s1 = q.c[0] + q.c[1] + q.c[2], s0 = ref[0] + ref[1] + ref[2]; const ue = s1 > s0 + 60; alle++; if (ue) ueber++; if (q.j) { jAlle++; if (ue) { jUeber++; if (mal.length < 60) mal.push({ x: q.x, y: q.y, pixel: q.c, soll: ref, name: q.n === nC ? 'Corso Umberto I' : 'Viale Antonio Gramsci' }); } } }
    return { punkte: alle, ueberdeckt: ueber, einmuendung_punkte: jAlle, einmuendung_ueberdeckt: jUeber, referenz_gramsci: refG, beispiele: mal }; });
  fs.writeFileSync(OUT, JSON.stringify({ url: URL, zeit: new Date().toString(), ...erg }, null, 1)); console.log(JSON.stringify({ ...erg, beispiele: erg.beispiele.length }));
  await b.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
