// V6.1 Korr. 17:55 (Alfred, Corso): Laufzeittest Personen MIT Verkehr über die Zeit. Ersetzt die Blindstelle der alten Tests:
//  - alt: nur Mittelpunkt gegen b/2 (Figur 1,05 m Radius nicht berücksichtigt), nur ?verkehr=0, nur ein Zeitpunkt je Seed.
//  - neu: je Seed SIM_S Sekunden echte autosBewegen() (1/60 s Schritte); JEDER Schritt, JEDE Person:
//      (a) fahrbahn:  Fußabdruck (1,05 m) berührt die gezeichnete Fahrbahn einer Fahrstraße/Gasse (b/2 + 0,4 m Randstrich)
//      (b) bewegt:    Person hat sich gegenüber dem Start bewegt (> 0,01 m) – sie wird dann bei jedem Schritt an der neuen Lage geprüft
//      (c) fahrzeug:  ein KI-Fahrzeug (Auto 3,9 x 1,7 m, Roller 1,9 x 0,7 m) berührt den Fußabdruck
// Aufruf: [SIM_S=180] node personen_laufzeit_verkehr_v61.js <URL> <seeds> <out.json>
const { chromium } = require('playwright'); const fs = require('fs'); const SIM_S = +(process.env.SIM_S || 180);
(async () => {
  const [url, nSeeds, out] = process.argv.slice(2); const N = +nSeeds || 200;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const ges = { url, seeds: N, sim_s: SIM_S, schritte_je_seed: SIM_S * 60, je_seed: [], faelle: [] }; const t0 = Date.now();
  for (let sd = 1; sd <= N; sd++) {
    const r = await p.evaluate(([sd, simS]) => {
      const S = window.__spiel, D = S.daten(); S.neustart(sd); const M = S.menschen, A = S.autos;
      const FAHR = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street']); const FIG = 1.05, RAND = 0.4;
      const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
      const SEG = []; for (const s of D.strassen) if (FAHR.has(s.c)) for (let k = 0; k < s.p.length - 2; k += 2) SEG.push([s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3], s.b / 2, s.n >= 0 ? D.namen[s.n] : s.c]);
      const nah = (x, y) => SEG.filter((q) => seg(x, y, q[0], q[1], q[2], q[3]) < 40);
      const start = M.map((m) => [m.x, m.y]); let lokal = M.map((m) => ({ x: m.x, y: m.y, s: nah(m.x, m.y) }));
      const luecke = (i, x, y) => { if (Math.hypot(lokal[i].x - x, lokal[i].y - y) > 10) lokal[i] = { x, y, s: nah(x, y) }; let best = 1e9, nm = ''; for (const q of lokal[i].s) { const d = seg(x, y, q[0], q[1], q[2], q[3]) - q[4] - RAND - FIG; if (d < best) { best = d; nm = q[5]; } } return [best, nm]; };
      const rechteck = (a, x, y, hl, hb) => { const c = Math.cos(a.kurs), s = Math.sin(a.kurs), dx = x - a.x, dy = y - a.y, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.hypot(Math.max(0, Math.abs(u) - hl), Math.max(0, Math.abs(v) - hb)); };
      const z = { fahrbahn: 0, bewegt: 0, fahrzeug: 0, min_luecke: 1e9, min_fz: 1e9, autos: A.length, pruefungen: 0 }, faelle = []; const schon = new Set();
      const n = simS * 60; const fz0 = A.map((a) => [a.x, a.y]); let fzWeg = 0;
      for (let st = 0; st < n; st++) { const vorher = A.map((a) => [a.x, a.y]); S.verkehrSchritte(1); A.forEach((a, k) => { fzWeg += Math.hypot(a.x - vorher[k][0], a.y - vorher[k][1]); });
        for (let i = 0; i < M.length; i++) { const m = M[i]; z.pruefungen++;
          if (Math.hypot(m.x - start[i][0], m.y - start[i][1]) > .01) { z.bewegt++; if (!schon.has('b' + i)) { schon.add('b' + i); faelle.push({ seed: sd, art: 'bewegt', i, t: st / 60, c: [m.x, m.y] }); } }
          const [lu, nm] = luecke(i, m.x, m.y); if (lu < z.min_luecke) z.min_luecke = lu;
          if (lu < 0) { z.fahrbahn++; if (!schon.has('f' + i)) { schon.add('f' + i); faelle.push({ seed: sd, art: 'fahrbahn', i, t: st / 60, c: [m.x, m.y], luecke: +lu.toFixed(2), strasse: nm }); } }
          for (const a of A) { if (Math.abs(a.x - m.x) > 5 || Math.abs(a.y - m.y) > 5) continue; const d = rechteck(a, m.x, m.y, a.typ === 'roller' ? .95 : 1.95, a.typ === 'roller' ? .35 : .85) - FIG; if (d < z.min_fz) z.min_fz = d;
            if (d < 0) { z.fahrzeug++; if (!schon.has('v' + i)) { schon.add('v' + i); faelle.push({ seed: sd, art: 'fahrzeug', i, t: st / 60, c: [m.x, m.y], fz: [+a.x.toFixed(1), +a.y.toFixed(1)], typ: a.typ }); } } } } }
      z.fz_weg_m = Math.round(fzWeg); z.min_luecke = +z.min_luecke.toFixed(2); z.min_fz = z.min_fz > 1e8 ? null : +z.min_fz.toFixed(2);
      return { seed: sd, personen: M.length, ...z, faelle };
    }, [sd, SIM_S]);
    ges.faelle.push(...r.faelle); delete r.faelle; ges.je_seed.push(r);
    if (sd % 20 === 0) console.error('seed', sd, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  const sum = (k) => ges.je_seed.reduce((a, x) => a + x[k], 0);
  ges.summe = { personen: ges.je_seed[0].personen, autos_je_seed_min: Math.min(...ges.je_seed.map((x) => x.autos)), autos_je_seed_max: Math.max(...ges.je_seed.map((x) => x.autos)), pruefungen: sum('pruefungen'), fahrbahn: sum('fahrbahn'), bewegt: sum('bewegt'), fahrzeug: sum('fahrzeug'),
    fahrzeug_weg_km: +(sum('fz_weg_m') / 1000).toFixed(1), min_luecke_fahrbahn_m: Math.min(...ges.je_seed.map((x) => x.min_luecke)), min_luecke_fahrzeug_m: Math.min(...ges.je_seed.map((x) => x.min_fz ?? 99)), seeds_mit_fehler: ges.je_seed.filter((x) => x.fahrbahn || x.bewegt || x.fahrzeug).length, laufzeit_s: Math.round((Date.now() - t0) / 1000) };
  ges.ok = ges.summe.seeds_mit_fehler === 0; fs.writeFileSync(out, JSON.stringify(ges, null, 1));
  const orte = {}; for (const f of ges.faelle) { const k = f.art + ':' + f.c.join(','); orte[k] = orte[k] || { art: f.art, c: f.c, strasse: f.strasse, seeds: 0 }; orte[k].seeds++; }
  console.log(JSON.stringify({ ok: ges.ok, summe: ges.summe, orte: Object.values(orte) })); await b.close(); process.exit(ges.ok ? 0 : 1);
})();
