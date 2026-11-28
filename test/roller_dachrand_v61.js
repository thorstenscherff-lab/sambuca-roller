// V6.1 Korr. 13:49 (Punkte 2 und 4): Liegt die GEZEICHNETE Rollergrafik auf einem Dach? Bisher prüften die Tests nur den Kollisionskreis
// (Mittelpunkt, 0,6 m); die Grafik ist 2,3 m lang (Hinterrad -1,05 m, Vorderrad +1,24 m) und ragte beim schrägen Anfahren über den Dachrand.
// Für JEDE Hauskante >= 1,5 m (alle Gebäude im Kern): Roller 1,6 m vor der Kantenmitte, Kurs 0/20/40/60/75/90° schräg auf die Wand,
// 0,6 s Vollgas mit der echten physik(), danach (und alle 6 Schritte unterwegs) die Umrisspunkte der Grafik (Nase, Lenkerenden, Karosserie-
// ecken, Hinterrad) gegen die Dachumrisse. Tiefe = Abstand eines Umrisspunktes innerhalb eines Dachs zum Dachrand (außer in echter Durchgangsröhre b/2).
// Ausgabe: max. Tiefe, Anteil Posen mit Tiefe > 0,25 m ("sichtbar auf dem Dach"), Beispiele. Aufruf: node roller_dachrand_v61.js <URL> <out.json>
const { chromium } = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const r = await p.evaluate((BOX) => {
    const S = window.__spiel, R = S.roller, D = S.daten(), G = D.gebaeude, pas = D.strassen.filter((s) => s.d);
    const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
    const pip = (x, y, q) => { let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const xi = q[i], yi = q[i + 1], xj = q[j], yj = q[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const roehre = (x, y) => pas.some((s) => { for (let k = 0; k < s.p.length - 2; k += 2) if (seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) < s.b / 2) return true; return false; });
    const nachId = new Map(); G.forEach((g) => nachId.set(g.i, g));
    const tiefe = (x, y) => { const id = S.inGebRoh(x, y); if (!id || roehre(x, y)) return 0; const q = nachId.get(id).p; let m = 1e9; for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length; m = Math.min(m, seg(x, y, q[k], q[k + 1], q[j], q[j + 1])); } return m; };
    const UMRISS = [[1.24, 0], [1.0, .2], [1.0, -.2], [.72, .52], [.72, -.52], [.2, .33], [.2, -.33], [-.85, .3], [-.85, -.3], [-1.05, 0]];
    const sprite = () => { const c = Math.cos(R.kurs), s = Math.sin(R.kurs); let m = 0, wo = null; for (const [u, v] of UMRISS) { const x = R.x + u * c - v * s, y = R.y + u * s + v * c, t = tiefe(x, y); if (t > m) { m = t; wo = [u, v]; } } return [m, wo]; };
    const sv = { x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, delta: R.delta, lenk: R.lenk };
    const kern = S.v5().kern; let posen = 0, ueber = 0, max = 0, maxBsp = null, summe = 0; const bsp = [];
    G.forEach((g) => { const q = g.p, n = q.length / 2; let fl = 0; for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length; fl += q[k] * q[j + 1] - q[j] * q[k + 1]; } const sg = fl > 0 ? 1 : -1;
      for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length, ax = q[k], ay = q[k + 1], bx = q[j], by = q[j + 1], L = Math.hypot(bx - ax, by - ay); if (L < 1.5) continue;
        const tx = (bx - ax) / L, ty = (by - ay) / L, nx = ty * sg, ny = -tx * sg; // nach außen
        const mx = (ax + bx) / 2, my = (ay + by) / 2, sx = mx + nx * 1.6, sy = my + ny * 1.6;
        if (BOX && (mx < BOX[0] || mx > BOX[2] || my < BOX[1] || my > BOX[3])) continue;
        if (!S.imKern(sx, sy) || S.inGebRoh(sx, sy) || roehre(mx, my)) continue; const e = S.probeEchtPos(sx, sy, 0); if (Math.hypot(e[0] - sx, e[1] - sy) > .01) continue;
        for (const wd of [0, 20, 40, 60, 75, 90]) for (const seite of [1, -1]) { if (wd === 90 && seite < 0) continue;
          const innen = Math.atan2(-ny, -nx), k0 = innen + seite * (90 - wd) * Math.PI / 180;
          { const e2 = S.probeEchtPos(sx, sy, k0); if (Math.hypot(e2[0] - sx, e2[1] - sy) > .01) continue; } // Startlage muss mit diesem Kurs frei sein (sonst Startfehler des Tests, nicht des Spiels)
          Object.assign(R, { x: sx, y: sy, kurs: k0, vx: 0, vy: 0, delta: 0, lenk: 0, wendet: false }); let m = 0, mw = null;
          for (let st = 0; st < 36; st += 6) { S.simSchritte(6, ['up']); const [t, w] = sprite(); if (t > m) { m = t; mw = w; } }
          posen++; summe += m; if (m > .25) { ueber++; if (bsp.length < 40) bsp.push({ id: g.i, kante: [+mx.toFixed(1), +my.toFixed(1)], winkel: wd, tiefe: +m.toFixed(2), punkt: mw }); } if (m > max) { max = m; maxBsp = { id: g.i, kante: [+mx.toFixed(1), +my.toFixed(1)], winkel: wd, punkt: mw }; } } } });
    Object.assign(R, sv);
    return { posen, ueber_025: ueber, anteil_ueber_025: +(ueber / posen).toFixed(4), max_tiefe: +max.toFixed(2), mittel_tiefe: +(summe / posen).toFixed(3), max_bsp: maxBsp, beispiele: bsp };
  }, process.env.BOX ? process.env.BOX.split(',').map(Number) : null); // V6.1 Korr. 13:49 Punkt 4: BOX=x0,y0,x1,y1 (nur Kanten im Ausschnitt, z. B. Municipio)
  r.url = url; r.ok = r.ueber_025 === 0; require('fs').writeFileSync(out, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ ok: r.ok, posen: r.posen, ueber_025: r.ueber_025, anteil: r.anteil_ueber_025, max_tiefe: r.max_tiefe, mittel: r.mittel_tiefe, max_bsp: r.max_bsp }));
  await b.close(); process.exit(r.ok ? 0 : 1);
})();
