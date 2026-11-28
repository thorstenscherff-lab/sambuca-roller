// V6.1 Korr. 13:49 (Punkt 1): Personen zur LAUFZEIT über viele Seeds, gegen die echte Fahrfläche samt Parkern, mit echter Physik.
// Fakt: Personen bewegen sich nicht (statisch, Lage aus baue_v61.py); Parker wechseln je Seed. Je Seed und Person:
//  (a) fahrbahn:   Mittelpunkt < b/2 von der Mittellinie einer Fahrstraße (nominelle OSM-Breite)
//  (b) parker:     Abstand Fußabdruck (0,7 m) zu einem TATSÄCHLICH stehenden Parker (Rechteck 3,9 x 1,7 m) < 2,0 m (Roller 1,2 m + 0,8 m Luft) –
//                  Person steht im Parkstreifen bzw. zwischen/neben Parkern
//  (c) streifen:   Abstand Fußabdruck zu einem MÖGLICHEN Parkplatz (Slots, Gassenslots, POI-Autos) < 2,0 m – Person im Parkstreifen
//  (d) klemmt:     Einklemmtest mit echter physik(): 12 Anfahrrichtungen x 3 Zielversätze, 1,25 s Vollgas auf die Person zu, dann je 4 s
//                  Gas+links, Gas+rechts, Gas geradeaus (ohne Rückwärts). Fährt der Roller in keinem Versuch mehr als 5 m Weg (frei: > 15 m), ist er eingeklemmt.
//                  Gezählt wird nur, wenn er OHNE diese Person frei käme (Person ist Ursache).
// Personen ohne Parker im Umkreis von 12 m werden nur bei Seed 1 geprüft (seedunabhängig). Aufruf: node personen_laufzeit_v61.js <URL> <seeds> <out.json>
const { chromium } = require("playwright"); const ESC_N = +(process.env.ESC || 240);
(async () => {
  const [url, nSeeds, out] = process.argv.slice(2); const N = +nSeeds || 200;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const ges = { url, seeds: N, faelle: [], je_seed: [] };
  for (let sd = 1; sd <= N; sd++) {
    const r = await p.evaluate(([sd, esc]) => {
      const S = window.__spiel, R = S.roller, D = S.daten(), V = S.v5(); S.neustart(sd);
      const FAHR = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street']);
      const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
      const rechteck = (o, x, y) => { const c = Math.cos(o.k), s = Math.sin(o.k), dx = x - o.x, dy = y - o.y, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.hypot(Math.max(0, Math.abs(u) - 1.95), Math.max(0, Math.abs(v) - .85)); };
      const M = S.menschen, P = S.parker, moeglich = [...V.slots.map((q) => ({ x: q[0], y: q[1], k: q[2] })), ...(V.gassen_slots || []).map((q) => ({ x: q[0], y: q[1], k: q[2] })), ...V.poi_autos.map((a) => ({ x: a.c[0], y: a.c[1], k: a.k }))];
      const sv = () => ({ x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, delta: R.delta, lenk: R.lenk, v: R.v, wendet: R.wendet });
      const rs = (z) => Object.assign(R, z);
      const ESC = esc; const klemmt = (sx, sy, k) => { rs({ x: sx, y: sy, kurs: k, vx: 0, vy: 0, delta: 0, lenk: 0, v: 0, wendet: false }); S.simSchritte(75, ['up']); const z = sv();
        for (const t of [['up', 'left'], ['up', 'right'], ['up']]) { rs(z); let weg = 0, lx = R.x, ly = R.y; for (let i = 0; i < ESC; i += 10) { S.simSchritte(10, t); weg += Math.hypot(R.x - lx, R.y - ly); lx = R.x; ly = R.y; } if (weg > 5) return null; }
        return [+z.x.toFixed(2), +z.y.toFixed(2)]; };
      const faelle = [], start = sv();
      M.forEach((m, mi) => {
        const nahP = P.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 12);
        let dFb = 1e9, bFb = 0; for (const s of D.strassen) { if (!FAHR.has(s.c)) continue; for (let k = 0; k < s.p.length - 2; k += 2) { const d = seg(m.x, m.y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]); if (d - s.b / 2 < dFb - bFb) { dFb = d; bFb = s.b / 2; } } }
        const lucke = Math.min(...P.map((o) => rechteck(o, m.x, m.y) - .7)), luckeM = Math.min(...moeglich.map((o) => rechteck(o, m.x, m.y) - .7));
        const f = { seed: sd, mi, c: [m.x, m.y], fahrbahn: dFb < bFb, parker: lucke < 2.0, luecke_parker: +lucke.toFixed(2), streifen: luckeM < 2.0, luecke_streifen: +luckeM.toFixed(2), klemmt: [] };
        if (sd === 1 || nahP) {
          for (let a = 0; a < 12; a++) { const w = a * Math.PI / 6, sx = m.x + Math.cos(w) * 3.6, sy = m.y + Math.sin(w) * 3.6; const e = S.probeEchtPos(sx, sy, 0);
            if (Math.hypot(e[0] - sx, e[1] - sy) > .01 || S.probeStatik(sx, sy).mensch || S.probeParker(sx, sy)) continue;
            for (const off of [-.45, 0, .45]) { const k = w + Math.PI + off; const st = klemmt(sx, sy, k); if (!st || Math.hypot(st[0] - m.x, st[1] - m.y) > 2.6) continue;
              const weg = M.splice(mi, 1)[0]; if (S.menschenNeu) S.menschenNeu(); const ohne = klemmt(sx, sy, k); M.splice(mi, 0, weg); if (S.menschenNeu) S.menschenNeu(); if (!ohne) f.klemmt.push({ a, off, bei: st }); } }
        }
        if (f.fahrbahn || f.parker || f.streifen || f.klemmt.length) faelle.push(f);
      });
      rs(start); R.vx = R.vy = 0;
      return { seed: sd, personen: M.length, parker: P.length, faelle };
    }, [sd, ESC_N]);
    ges.je_seed.push({ seed: sd, personen: r.personen, parker: r.parker, fahrbahn: r.faelle.filter((f) => f.fahrbahn).length, parker_nah: r.faelle.filter((f) => f.parker).length, streifen: r.faelle.filter((f) => f.streifen).length, klemmt: r.faelle.filter((f) => f.klemmt.length).length });
    ges.faelle.push(...r.faelle);
  }
  const sum = (k) => ges.je_seed.reduce((a, x) => a + x[k], 0);
  ges.summe = { fahrbahn: sum('fahrbahn'), parker_nah: sum('parker_nah'), streifen: sum('streifen'), klemmt: sum('klemmt'), seeds_mit_fehler: ges.je_seed.filter((x) => x.fahrbahn || x.parker_nah || x.streifen || x.klemmt).length };
  ges.ok = ges.summe.seeds_mit_fehler === 0;
  require('fs').writeFileSync(out, JSON.stringify(ges, null, 1));
  const orte = {}; for (const f of ges.faelle) { const k = f.mi; orte[k] = orte[k] || { mi: k, c: f.c, fahrbahn: 0, parker: 0, streifen: 0, klemmt: 0, min_luecke: 99 }; const o = orte[k]; o.fahrbahn += f.fahrbahn; o.parker += f.parker; o.streifen += f.streifen; o.klemmt += f.klemmt.length ? 1 : 0; o.min_luecke = Math.min(o.min_luecke, f.luecke_parker); }
  console.log(JSON.stringify({ ok: ges.ok, summe: ges.summe, personen: ges.je_seed[0].personen, orte: Object.values(orte) }));
  await b.close(); process.exit(ges.ok ? 0 : 1);
})();
