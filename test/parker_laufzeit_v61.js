// V6.1 Korr. 13:49 (Punkt 3): Parker zur LAUFZEIT über viele Seeds, mit echter Physik.
//  (a) breite:  Freie Breite vor jedem Parker (Fahrstraßen-Parker und POI-Autos; Gassenparker sperren absichtlich [T] t946u und zählen nicht):
//               Strahl von der Innenkante quer zur Straße bis Haus, anderem Parker oder Person. Muss >= 3,0 m sein (Roller 1,2 m, KI-Auto 1,7 m) [A].
//  (b) klemmt:  8 Anfahrrichtungen x 3 Versätze, 1,25 s Vollgas auf das Auto zu, dann je 4 s Gas+links/Gas+rechts/Gas (ohne Rückwärts).
//               Unter 5 m Weg in allen drei Versuchen = eingeklemmt; gezählt nur, wenn der Roller ohne dieses Auto frei käme.
// Aufruf: node parker_laufzeit_v61.js <URL> <seeds> <out.json>
const { chromium } = require('playwright');
(async () => {
  const [url, nSeeds, out] = process.argv.slice(2); const N = +nSeeds || 200;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const ges = { url, seeds: N, faelle: [], je_seed: [] };
  for (let sd = 1; sd <= N; sd++) {
    const r = await p.evaluate((sd) => {
      const S = window.__spiel, R = S.roller; S.neustart(sd); const P = S.parker, M = S.menschen;
      const rechteckIn = (o, x, y) => { const c = Math.cos(o.k), s = Math.sin(o.k), dx = x - o.x, dy = y - o.y, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.abs(u) <= 1.95 && Math.abs(v) <= .85; };
      const sv = () => ({ x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, delta: R.delta, lenk: R.lenk, v: R.v, wendet: R.wendet }); const rs = (z) => Object.assign(R, z); const start = sv();
      const klemmt = (sx, sy, k) => { rs({ x: sx, y: sy, kurs: k, vx: 0, vy: 0, delta: 0, lenk: 0, v: 0, wendet: false }); S.simSchritte(75, ['up']); const z = sv();
        for (const t of [['up', 'left'], ['up', 'right'], ['up']]) { rs(z); let weg = 0, lx = R.x, ly = R.y; for (let i = 0; i < 240; i += 10) { S.simSchritte(10, t); weg += Math.hypot(R.x - lx, R.y - ly); lx = R.x; ly = R.y; } if (weg > 5) return null; }
        return [+z.x.toFixed(2), +z.y.toFixed(2)]; };
      const faelle = []; let minBreite = 99;
      P.forEach((o, oi) => { if (o.gasse) return;
        // freie Breite: beide Längsseiten, die Seite mit mehr Platz ist die Straßenseite
        let frei = 0; for (const sg of [1, -1]) { const nx = -Math.sin(o.k) * sg, ny = Math.cos(o.k) * sg; let best = 99;
          for (const u of [-1.5, 0, 1.5]) { const bx = o.x + Math.cos(o.k) * u + nx * .85, by = o.y + Math.sin(o.k) * u + ny * .85; let d = 0;
            for (d = 0.05; d < 12; d += 0.1) { const x = bx + nx * d, y = by + ny * d; if (S.inGebRoh(x, y) || P.some((q, qi) => qi !== oi && Math.abs(q.x - x) < 3 && Math.abs(q.y - y) < 3 && rechteckIn(q, x, y)) || M.some((m) => Math.hypot(m.x - x, m.y - y) < .7)) break; }
            best = Math.min(best, d); }
          frei = Math.max(frei, best); }
        minBreite = Math.min(minBreite, frei);
        const f = { seed: sd, oi, c: [o.x, o.y], typ: o.fest ? 'poi' : o.corso ? 'corso' : 'zufall', frei: +frei.toFixed(2), zu_eng: frei < 3.0, klemmt: [] };
        for (let a = 0; a < 8; a++) { const w = a * Math.PI / 4, sx = o.x + Math.cos(w) * 4.5, sy = o.y + Math.sin(w) * 4.5; const e = S.probeEchtPos(sx, sy, w + Math.PI);
          if (Math.hypot(e[0] - sx, e[1] - sy) > .01 || S.probeStatik(sx, sy).mensch || S.probeParker(sx, sy)) continue;
          for (const off of [-.45, 0, .45]) { const k = w + Math.PI + off; const st = klemmt(sx, sy, k); if (!st) continue;
            const ox = o.x; o.x += 1e4; const ohne = klemmt(sx, sy, k); o.x = ox; if (!ohne) f.klemmt.push({ a, off, bei: st }); } }
        if (f.zu_eng || f.klemmt.length) faelle.push(f); });
      rs(start); R.vx = R.vy = 0;
      return { seed: sd, parker: P.filter((o) => !o.gasse).length, minBreite: +minBreite.toFixed(2), faelle };
    }, sd);
    ges.je_seed.push({ seed: sd, parker: r.parker, min_breite: r.minBreite, zu_eng: r.faelle.filter((f) => f.zu_eng).length, klemmt: r.faelle.filter((f) => f.klemmt.length).length });
    ges.faelle.push(...r.faelle);
  }
  const sum = (k) => ges.je_seed.reduce((a, x) => a + x[k], 0);
  ges.summe = { parker_geprueft: sum('parker'), zu_eng: sum('zu_eng'), klemmt: sum('klemmt'), min_breite: Math.min(...ges.je_seed.map((x) => x.min_breite)), seeds_mit_fehler: ges.je_seed.filter((x) => x.zu_eng || x.klemmt).length };
  ges.ok = ges.summe.seeds_mit_fehler === 0; require('fs').writeFileSync(out, JSON.stringify(ges, null, 1));
  console.log(JSON.stringify({ ok: ges.ok, summe: ges.summe, beispiele: ges.faelle.slice(0, 6) }));
  await b.close(); process.exit(ges.ok ? 0 : 1);
})();
