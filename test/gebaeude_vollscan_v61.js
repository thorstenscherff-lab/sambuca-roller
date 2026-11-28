// V6.1 Korr. 13:49 (Punkt 2): Vollscan ALLER Gebäude über Erreichbarkeit mit der echten Physik.
// Flutfüllung im 0,5-m-Raster ab dem Startpunkt: von jeder erreichten Ruhelage aus 8 Richtungen je 2 Teilschritte à 0,25 m
// (kleiner als ein Physikschritt bei Vmax: 16,5/60 = 0,275 m), nach jedem Teilschritt die echte kollision() (Gebäude, POI-Autos, Spielfeldrand).
// Jede Zelle speichert die echte Endlage (kein Einrasten). Eine erreichte Lage, deren Mittelpunkt in einem Gebäudeumriss liegt, ist
// "befahrbares Dach" – Ausnahme nur echte tunnel=building_passage innerhalb der halben Durchgangsbreite b/2.
// Ergebnis: befahrbare Gebäude, m² befahrbares Dach (0,25 m² je Zelle), Ursache (Passagenzone b/2+0,8 m oder fehlende Kollision).
// Ohne Zufallsparker, Verkehr und Personen (nur Gebäude zählen). Aufruf: node gebaeude_vollscan_v61.js <URL> <out.json>
const { chromium } = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const S = window.__spiel, D = S.daten(), G = D.gebaeude, pas = D.strassen.filter((s) => s.d), RAST = 0.5, t0 = performance.now();
    const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
    const echtePassage = (x, y) => pas.some((s) => { for (let k = 0; k < s.p.length - 2; k += 2) if (seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) < s.b / 2) return true; return false; });
    const kern = S.v5().kern; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < kern.length; i += 2) { x0 = Math.min(x0, kern[i]); x1 = Math.max(x1, kern[i]); y0 = Math.min(y0, kern[i + 1]); y1 = Math.max(y1, kern[i + 1]); }
    const NX = Math.ceil((x1 - x0) / RAST) + 2, NY = Math.ceil((y1 - y0) / RAST) + 2, ges = new Uint8Array(NX * NY), zell = (x, y) => Math.floor((x - x0) / RAST) + 1 + (Math.floor((y - y0) / RAST) + 1) * NX;
    const st = [S.probeEchtPos(D.start[0], D.start[1], 0)]; ges[zell(st[0][0], st[0][1])] = 1; let n = 1;
    const dirs = []; for (let k = 0; k < 8; k++) dirs.push([Math.cos(k * Math.PI / 4) * .25, Math.sin(k * Math.PI / 4) * .25, k * Math.PI / 4]); // Kurs = Fahrtrichtung (Rollerkörper aus Kreisen)
    const dach = new Map();
    while (st.length) { const [x, y] = st.pop();
      const gi = S.inGebRoh(x, y); if (gi && !echtePassage(x, y)) { const e = dach.get(gi) || { id: gi, zellen: 0, passagenzone: 0, bsp: [+x.toFixed(2), +y.toFixed(2)] }; e.zellen++; if (S.inPassage(x, y)) e.passagenzone++; dach.set(gi, e); }
      for (const [dx, dy, ku] of dirs) { let q = S.probeEchtPos(x + dx, y + dy, ku); q = S.probeEchtPos(q[0] + dx, q[1] + dy, ku); const z = zell(q[0], q[1]); if (z < 0 || z >= ges.length || ges[z]) continue; ges[z] = 1; n++; st.push(q); } }
    const liste = [...dach.values()].map((e) => ({ id: e.id, m2: e.zellen * RAST * RAST, m2_passagenzone: e.passagenzone * RAST * RAST, m2_ohne_kollision: (e.zellen - e.passagenzone) * RAST * RAST, bsp: e.bsp })).sort((a, b) => b.m2 - a.m2);
    return { gebaeude: G.length, erreichte_zellen: n, erreichte_m2: n * RAST * RAST, befahrbar: liste.length, m2: liste.reduce((a, x) => a + x.m2, 0), m2_passagenzone: liste.reduce((a, x) => a + x.m2_passagenzone, 0), m2_ohne_kollision: liste.reduce((a, x) => a + x.m2_ohne_kollision, 0), sekunden: Math.round((performance.now() - t0) / 1000), liste };
  });
  r.url = url; r.ok = r.befahrbar === 0; require('fs').writeFileSync(out, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ ok: r.ok, gebaeude: r.gebaeude, erreicht_m2: r.erreichte_m2, befahrbar: r.befahrbar, m2: r.m2, m2_passagenzone: r.m2_passagenzone, m2_ohne_kollision: r.m2_ohne_kollision, s: r.sekunden, top: r.liste.slice(0, 10) }));
  await b.close(); process.exit(r.ok ? 0 : 1);
})();
