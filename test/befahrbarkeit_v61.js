// V6.1: Befahrbarkeit aller Graphkanten mit der echten Spielkollision (Rollerradius 0,6 m), 200 Seeds für Zufallsparker.
// Je Kante Stichpunkte alle 1 m auf 5 Fahrspuren (Versatz 0, ±o/2, ±o mit o = Breite/2 − 0,6). Blockiert = alle 5 Spuren gesperrt.
// Ursachen: rand (Spielfeldrand = Wand), geb (Gebäude), mensch, fest (festes Auto vor POI), gasse (Gassenparker, Pacman-Regel erlaubt), zufall (Zufallsparker).
// Vegetation: Baumkrone (OSM und generiert), Dachszene, Deko (Kuppel/Turm) über Fahrfläche + 0,6 m Puffer: Punkte bei 0, ±o/2, ±o, ±(Breite/2+0,6).
// Aufruf: node befahrbarkeit_v61.js <URL-Basis> <Ausgabe.json> [Seeds=200]
const { chromium } = require('playwright'); const fs = require('fs');
const BASIS = process.argv[2] || 'http://127.0.0.1:8770/'; const OUT = process.argv[3] || '/tmp/befahrbarkeit.json'; const NS = +(process.argv[4] || 200);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
  await p.goto(BASIS + (BASIS.includes('?') ? '&' : '?') + 'verkehr=0&seed=1', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  const stat = await p.evaluate(() => {
    const S = window.__spiel, D = S.daten(), K = D.graph.kanten; const T = window.__T = { kanten: [], punkte: 0 };
    K.forEach((e, ei) => {
      const P = []; for (let k = 0; k < e.p.length; k += 2) P.push([e.p[k], e.p[k + 1]]);
      let L = 0; const seg = []; for (let k = 1; k < P.length; k++) { const l = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); seg.push(l); L += l; }
      const n = Math.max(2, Math.round(L) + 1), sm = [];
      for (let q = 0; q < n; q++) { let d = L * q / (n - 1), k = 0; while (k < seg.length - 1 && d > seg[k]) { d -= seg[k]; k++; } const t = seg[k] ? d / seg[k] : 0;
        const x = P[k][0] + (P[k + 1][0] - P[k][0]) * t, y = P[k][1] + (P[k + 1][1] - P[k][1]) * t, tx = (P[k + 1][0] - P[k][0]) / (seg[k] || 1), ty = (P[k + 1][1] - P[k][1]) / (seg[k] || 1); sm.push([x, y, -ty, tx]); }
      const o = Math.max(0, e.w / 2 - 0.6), lanes = [0, -o / 2, o / 2, -o, o], veg = [0, -o / 2, o / 2, -o, o, -(e.w / 2 + 0.6), e.w / 2 + 0.6];
      const rec = { ei, w: e.w, L, n, lanes, sm: [], inFeld: false };
      for (const [x, y, nx, ny] of sm) {
        const kurs = Math.atan2(-nx, ny); const ls = lanes.map((u) => { const X = x + nx * u, Y = y + ny * u; const s = S.probeStatik(X, Y, kurs); return { X, Y, s }; }); // V6.1 Korr. 13:49: Rollerkörper längs der Kante (Kreise entlang der Grafik)
        const vg = veg.map((u, vi) => { const s = S.probeStatik(x + nx * u, y + ny * u); return s.baum ? s.baum : vi >= 5 ? '' : s.szene ? 'szene' : s.deko ? 'deko' : ''; });
        const stat = ls.map((l) => (l.s.rand ? 'rand' : l.s.geb ? 'geb' : l.s.mensch ? 'mensch' : ''));
        rec.sm.push({ x, y, nx, ny, ls: ls.map((l) => [l.X, l.Y]), stat, vg, rand0: ls[0].s.rand }); if (!ls[0].s.rand) rec.inFeld = true; }
      T.kanten.push(rec); T.punkte += rec.sm.length * 5;
    });
    return { kanten: T.kanten.length, inFeld: T.kanten.filter((k) => k.inFeld).length, laenge: Math.round(T.kanten.filter((k) => k.inFeld).reduce((a, k) => a + k.L, 0)), samples: T.kanten.reduce((a, k) => a + (k.inFeld ? k.sm.length : 0), 0) };
  });
  console.log('Kanten', JSON.stringify(stat));
  // Konsistenz Prädikat gegen die echte kollision(): 4000 Spurpunkte, Seed 1 (mit Parkern)
  const kons = await p.evaluate(() => { const S = window.__spiel, T = window.__T; let n = 0, ungleich = 0, beisp = []; const mix = [];
    for (const k of T.kanten) { if (!k.inFeld) continue; for (let q = 0; q < k.sm.length; q += 3) for (let l = 0; l < 5; l++) mix.push([k.sm[q].ls[l][0], k.sm[q].ls[l][1], Math.atan2(-k.sm[q].nx, k.sm[q].ny)]); }
    for (let i = 0; i < mix.length; i += Math.max(1, Math.floor(mix.length / 6000))) { const [x, y, ku] = mix[i]; const st = S.probeStatik(x, y, ku), pk = S.probeParker(x, y); const mein = !!(st.rand || st.geb || st.mensch || pk); const echt = S.probeEcht(x, y, ku) > 1e-4; n++; if (mein !== echt) { ungleich++; if (beisp.length < 5) beisp.push({ x, y, mein, echt, st, pk }); } } return { geprueft: n, ungleich, beisp }; });
  console.log('Konsistenz', JSON.stringify(kons));
  // Seeds
  const alle = []; const CH = 20;
  for (let s0 = 1; s0 <= NS; s0 += CH) {
    const teil = await p.evaluate(({ s0, s1 }) => { const S = window.__spiel, T = window.__T; const out = [];
      for (let sd = s0; sd <= s1; sd++) { S.neustart(sd); const st = []; // Stücke: [ei, i0, i1, ursache]
        for (const k of T.kanten) { if (!k.inFeld) continue; let cur = null;
          for (let q = 0; q < k.sm.length; q++) { const m = k.sm[q]; let alleGesperrt = true, ur = {}, nurStatik = true, pk = {};
            for (let l = 0; l < 5; l++) { let c = m.stat[l]; if (!c) { nurStatik = false; const pp = S.probeParker(m.ls[l][0], m.ls[l][1]); if (pp) { c = pp; pk[pp] = 1; } } if (!c) { alleGesperrt = false; break; } if (m.stat[l]) ur[m.stat[l]] = 1; }
            if (alleGesperrt) { const c = nurStatik ? ['rand', 'geb', 'mensch'].find((z) => ur[z]) : pk.gasse ? 'gasse' : pk.zufall ? 'zufall' : 'fest'; if (!cur) { cur = { i0: q, i1: q, c: {} }; } cur.i1 = q; cur.c[c] = (cur.c[c] || 0) + 1; } else if (cur) { st.push([k.ei, cur.i0, cur.i1, cur.c]); cur = null; } }
          if (cur) st.push([k.ei, cur.i0, cur.i1, cur.c]); }
        out.push({ seed: sd, gesperrteGassen: S.gesperrteGassen, parker: S.parker.length, stuecke: st }); }
      return out; }, { s0, s1: Math.min(NS, s0 + CH - 1) });
    alle.push(...teil); process.stdout.write('.');
  }
  console.log();
  // Vegetation / Szene / Deko (seedunabhängig)
  const veg = await p.evaluate(() => { const T = window.__T, res = []; for (const k of T.kanten) { if (!k.inFeld) continue; let cur = null;
      for (let q = 0; q < k.sm.length; q++) { const m = k.sm[q]; if (m.rand0) { if (cur) { res.push(cur); cur = null; } continue; } const art = m.vg.filter((a) => a); const alle = m.vg.slice(0, 5).every((a) => a);
        if (art.length) { if (!cur) cur = { ei: k.ei, i0: q, i1: q, arten: {}, alleSpuren: 0, x: m.x, y: m.y }; cur.i1 = q; for (const a of art) cur.arten[a] = (cur.arten[a] || 0) + 1; if (alle) cur.alleSpuren++; } else if (cur) { res.push(cur); cur = null; } }
      if (cur) res.push(cur); } return res; });
  // Koordinaten je Stück
  const geo = await p.evaluate(() => { const T = window.__T; return T.kanten.map((k) => ({ ei: k.ei, n: k.sm.length, w: k.w, L: k.L, inFeld: k.inFeld, pt: k.sm.map((m) => [+m.x.toFixed(1), +m.y.toFixed(1)]), r0: k.sm.map((m) => (m.rand0 ? 1 : 0)).join('') })); });
  fs.writeFileSync(OUT, JSON.stringify({ zeit: new Date().toString(), basis: BASIS, stat, kons, fehler, seeds: alle, vegetation: veg, geo }));
  console.log('seeds', alle.length, 'veg-Stücke', veg.length, 'Seitenfehler', fehler.length, '->', OUT);
  await b.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
