// V6.2 Schritt 1: 200 Seeds – Münzen nur auf der Fahrbahn, nicht in Gebäuden/Dächern/Personen-/Parkerflächen,
// keine in Durchgängen, jede (und jede Respawn-Lage) vom Start über Pfadsuche im Fahrgitter erreichbar.
// Aufruf: node muenzen_200_seeds_v62.js <Basis-URL> <out.json> [N]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [BASIS, OUT, Ns] = process.argv.slice(2);
  const N = +(Ns || process.env.SEEDS || 200);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  const seiten = []; p.on('pageerror', (e) => seiten.push(String(e)));
  await p.goto((BASIS || 'http://127.0.0.1:8770/') + '?verkehr=0', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const r = await p.evaluate((N) => {
    const S = window.__spiel, D = S.daten(), V = S.v5(), RAST = 0.5, RR = 0.6, t0 = performance.now();
    const MU = S.muenzeRegeln;
    const FAHR = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service']);
    const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
    const pip = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const corsoN = D.namen.indexOf('Corso Umberto I');
    const halbe = (s) => s.n === corsoN ? Math.max(.8, (s.b - 1.2) / 2) : s.b / 2;
    const str = D.strassen, geb = D.gebaeude, pas = str.filter((s) => s.d);
    const kern = V.kern; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < kern.length; i += 2) { x0 = Math.min(x0, kern[i]); x1 = Math.max(x1, kern[i]); y0 = Math.min(y0, kern[i + 1]); y1 = Math.max(y1, kern[i + 1]); }
    x0 -= 2; y0 -= 2; x1 += 2; y1 += 2;
    const NX = Math.ceil((x1 - x0) / RAST) + 1, NY = Math.ceil((y1 - y0) / RAST) + 1;
    const basis = new Uint8Array(NX * NY);
    const zi = (x, y) => { const ix = Math.floor((x - x0) / RAST), iy = Math.floor((y - y0) / RAST); if (ix < 0 || iy < 0 || ix >= NX || iy >= NY) return -1; return iy * NX + ix; };
    // Fahrgitter: befahrbare Fahrbahn im Kern (ohne Fußweg/Treppe/Pfad/Feldweg), Durchgänge frei, nicht im Gebäude
    for (const s of str) {
      if (s.d) { // Durchgang: Röhre begehbar
        const w = s.b / 2 + RR;
        for (let k = 0; k < s.p.length - 2; k += 2) {
          const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, n = Math.ceil(L / (RAST * .5));
          for (let j = 0; j <= n; j++) {
            const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n;
            const r = Math.ceil(w / RAST);
            const ix = Math.floor((x - x0) / RAST), iy = Math.floor((y - y0) / RAST);
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
              const xx = (ix + dx) * RAST + x0 + RAST / 2, yy = (iy + dy) * RAST + y0 + RAST / 2;
              if (Math.hypot(xx - x, yy - y) <= w && pip(xx, yy, kern)) { const z = zi(xx, yy); if (z >= 0) basis[z] = 1; }
            }
          }
        }
        continue;
      }
      if (!FAHR.has(s.c)) continue;
      const w = halbe(s);
      for (let k = 0; k < s.p.length - 2; k += 2) {
        const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, n = Math.ceil(L / (RAST * .5));
        for (let j = 0; j <= n; j++) {
          const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n;
          const r = Math.ceil((w + .2) / RAST);
          const ix = Math.floor((x - x0) / RAST), iy = Math.floor((y - y0) / RAST);
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const xx = (ix + dx) * RAST + x0 + RAST / 2, yy = (iy + dy) * RAST + y0 + RAST / 2;
            if (Math.hypot(xx - x, yy - y) <= w && pip(xx, yy, kern)) { const z = zi(xx, yy); if (z >= 0) basis[z] = 1; }
          }
        }
      }
    }
    // Gebäude (ohne Durchgangsröhre) aus dem Gitter schneiden
    for (let iy = 0; iy < NY; iy++) for (let ix = 0; ix < NX; ix++) {
      const z = iy * NX + ix; if (!basis[z]) continue;
      const xx = x0 + (ix + .5) * RAST, yy = y0 + (iy + .5) * RAST;
      if (S.inGebRoh(xx, yy) && !S.inPassage(xx, yy)) basis[z] = 0;
    }
    const inFahrbahn = (x, y, rad) => {
      const r = rad || 0;
      for (const s of str) { if (!FAHR.has(s.c) || s.d) continue; for (let k = 0; k < s.p.length - 2; k += 2) if (seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) < halbe(s) - r) return true; }
      return false;
    };
    const inPassageNah = (x, y, extra) => { for (const s of pas) for (let k = 0; k < s.p.length - 2; k += 2) if (seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) < s.b / 2 + extra) return true; return false; };
    const inGeb = (x, y) => !!(S.inGebRoh(x, y) && !S.inPassage(x, y));
    const inParker = (x, y, parker, extra) => {
      for (const o of parker) {
        const c = Math.cos(o.k), s = Math.sin(o.k), dx = x - o.x, dy = y - o.y, u = dx * c + dy * s, v = -dx * s + dy * c;
        const cu = Math.max(-1.95, Math.min(1.95, u)), cv = Math.max(-.85, Math.min(.85, v));
        const qx = o.x + cu * c - cv * s, qy = o.y + cu * s + cv * c;
        if ((Math.abs(u) <= 1.95 && Math.abs(v) <= .85) || Math.hypot(x - qx, y - qy) < extra) return true;
      }
      return false;
    };
    const inPers = (x, y, menschen, extra) => { const r = 1.05 + extra; for (const m of menschen) if (Math.hypot(m.x - x, m.y - y) < r) return true; return false; };

    const flood = (mask, sx, sy) => {
      const gesehen = new Uint8Array(NX * NY), st = [];
      const z0 = zi(sx, sy); if (z0 >= 0 && mask[z0]) { gesehen[z0] = 1; st.push(z0); }
      else { // nächste freie Zelle im 4-m-Umkreis
        let best = -1, bd = 1e9;
        const r = Math.ceil(4 / RAST), ix = Math.floor((sx - x0) / RAST), iy = Math.floor((sy - y0) / RAST);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const z = (iy + dy) * NX + (ix + dx); if (z < 0 || z >= mask.length || !mask[z]) continue;
          const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = z; }
        }
        if (best < 0) return gesehen; gesehen[best] = 1; st.push(best);
      }
      while (st.length) {
        const u = st.pop(), iy = Math.floor(u / NX), ix = u - iy * NX;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const jx = ix + dx, jy = iy + dy; if (jx < 0 || jy < 0 || jx >= NX || jy >= NY) continue;
          const v = jy * NX + jx; if (!mask[v] || gesehen[v]) continue; gesehen[v] = 1; st.push(v);
        }
      }
      return gesehen;
    };
    const erreichbar = (gesehen, x, y) => {
      const r = Math.ceil(2 / RAST), ix = Math.floor((x - x0) / RAST), iy = Math.floor((y - y0) / RAST);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const z = (iy + dy) * NX + (ix + dx); if (z < 0 || z >= gesehen.length) continue;
        if (gesehen[z] && (dx * dx + dy * dy) * RAST * RAST <= 4.01) return true;
      }
      return false;
    };

    const je = []; let nFahr = 0, nGeb = 0, nDach = 0, nPers = 0, nPark = 0, nPas = 0, nUnerr = 0, nResUnerr = 0, nResBad = 0, nCoins = 0, nSeedsBad = 0;
    const beispiele = { fahrbahn: [], gebaeude: [], dach: [], person: [], parker: [], passage: [], unerreichbar: [], respawn: [] };
    for (let sd = 1; sd <= N; sd++) {
      S.neustart(sd);
      const coins = S.muenzen.map((m) => ({ x: m.x, y: m.y, wert: m.wert, e: m.e, id: m.id }));
      const parker = S.parker.map((o) => ({ x: o.x, y: o.y, k: o.k, gasse: !!o.gasse }));
      const menschen = S.menschen.map((m) => ({ x: m.x, y: m.y }));
      const mask = basis.slice();
      // Parker blockieren das Gitter (Wagenkörper + Rollerradius)
      for (const o of parker) {
        const c = Math.cos(o.k), s = Math.sin(o.k), hl = 1.95 + RR, hb = .85 + RR;
        const pts = [[-hl, -hb], [hl, -hb], [hl, hb], [-hl, hb]].map(([a, b]) => [o.x + c * a - s * b, o.y + s * a + c * b]);
        const minx = Math.min(...pts.map((p) => p[0])), maxx = Math.max(...pts.map((p) => p[0])), miny = Math.min(...pts.map((p) => p[1])), maxy = Math.max(...pts.map((p) => p[1]));
        const ix0 = Math.floor((minx - x0) / RAST), ix1 = Math.floor((maxx - x0) / RAST), iy0 = Math.floor((miny - y0) / RAST), iy1 = Math.floor((maxy - y0) / RAST);
        for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
          if (ix < 0 || iy < 0 || ix >= NX || iy >= NY) continue;
          const xx = x0 + (ix + .5) * RAST, yy = y0 + (iy + .5) * RAST;
          const dx = xx - o.x, dy = yy - o.y, u = dx * c + dy * s, v = -dx * s + dy * c;
          if (Math.abs(u) <= hl && Math.abs(v) <= hb) mask[iy * NX + ix] = 0;
        }
      }
      const gesehen = flood(mask, D.start[0], D.start[1]);
      let seedBad = 0;
      const pruefe = (m, typ) => {
        const x = m.x, y = m.y; const fehler = [];
        if (!inFahrbahn(x, y, MU.radius)) { fehler.push('fahrbahn'); nFahr++; if (beispiele.fahrbahn.length < 8) beispiele.fahrbahn.push({ seed: sd, typ, x, y }); }
        if (inGeb(x, y)) { fehler.push('gebaeude'); nGeb++; nDach++; if (beispiele.gebaeude.length < 8) beispiele.gebaeude.push({ seed: sd, typ, x, y }); }
        if (inPers(x, y, menschen, 0)) { fehler.push('person'); nPers++; if (beispiele.person.length < 8) beispiele.person.push({ seed: sd, typ, x, y }); }
        if (inParker(x, y, parker, MU.radius)) { fehler.push('parker'); nPark++; if (beispiele.parker.length < 8) beispiele.parker.push({ seed: sd, typ, x, y }); }
        if (inPassageNah(x, y, MU.abPassage)) { fehler.push('passage'); nPas++; if (beispiele.passage.length < 8) beispiele.passage.push({ seed: sd, typ, x, y }); }
        if (!erreichbar(gesehen, x, y)) { fehler.push('unerreichbar'); if (typ === 'start') { nUnerr++; if (beispiele.unerreichbar.length < 8) beispiele.unerreichbar.push({ seed: sd, typ, x, y }); } else { nResUnerr++; } }
        return fehler;
      };
      for (const m of coins) { nCoins++; const f = pruefe(m, 'start'); if (f.length) seedBad++; }
      // Respawn-Lagen = dieselben Koordinaten (nach Einsammeln, Roller am Start, 25 s): erneut prüfen
      for (const m of coins) { const f = pruefe(m, 'respawn'); if (f.length) { nResBad++; if (beispiele.respawn.length < 8) beispiele.respawn.push({ seed: sd, x: m.x, y: m.y, f }); } }
      if (seedBad) nSeedsBad++;
      je.push({ seed: sd, n: coins.length, fehlerhafte: seedBad });
    }
    return {
      seeds: N, raster_m: RAST, kandidaten: S.muenzeKandN, regeln: MU,
      gitter_zellen: basis.reduce((a, x) => a + x, 0),
      muenzen_summe: nCoins, muenzen_schnitt: +(nCoins / N).toFixed(2),
      min_n: Math.min(...je.map((e) => e.n)), max_n: Math.max(...je.map((e) => e.n)),
      ausserhalb_fahrbahn: nFahr, in_gebaeude: nGeb, auf_dach: nDach, in_person: nPers, in_parker: nPark, in_passage: nPas,
      unerreichbar: nUnerr, respawn_fehler: nResBad, respawn_unerreichbar: nResUnerr,
      seeds_fehlerhaft: nSeedsBad, seitenfehler: 0,
      beispiele, sekunden: +((performance.now() - t0) / 1000).toFixed(1)
    };
  }, N);
  r.seitenfehler = seiten; r.url = BASIS; r.ok = r.ausserhalb_fahrbahn === 0 && r.in_gebaeude === 0 && r.auf_dach === 0 && r.in_person === 0 && r.in_parker === 0 && r.in_passage === 0 && r.unerreichbar === 0 && r.respawn_fehler === 0 && r.seitenfehler.length === 0 && r.min_n === r.regeln.anzahl;
  fs.writeFileSync(OUT, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ ok: r.ok, seeds: r.seeds, n_schnitt: r.muenzen_schnitt, min: r.min_n, max: r.max_n, fahrbahn: r.ausserhalb_fahrbahn, geb: r.in_gebaeude, dach: r.auf_dach, pers: r.in_person, parker: r.in_parker, passage: r.in_passage, unerr: r.unerreichbar, respawn: r.respawn_fehler, seeds_bad: r.seeds_fehlerhaft, s: r.sekunden, seiten: r.seitenfehler.length, bsp: r.beispiele }));
  await b.close(); process.exit(r.ok ? 0 : 1);
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
