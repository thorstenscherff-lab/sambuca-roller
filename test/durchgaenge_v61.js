// H: Durchgänge (OSM tunnel=building_passage): Straße hat Vorrang. Prüfung im Kachelbild: Punkte der Durchgangs-Mittellinie (alle 1 m, ±0,9 m seitlich) innerhalb des Gebäudeumrisses;
// sichtbar als Dach = Pixel nicht im Straßenfarbbereich. Aufruf: node durchgaenge_v61.js <URL> <Ausgabe.json>
const { chromium } = require('playwright'); const fs = require('fs'); const URL = process.argv[2], OUT = process.argv[3];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(URL + '?seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  const r = await p.evaluate(() => { const S = window.__spiel, D = S.daten(); const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)); const F = S.farbe(); const nC = D.namen.indexOf('Corso Umberto I');
    const nah = (c, ref, tol) => Math.abs(c[0] - ref[0]) <= tol && Math.abs(c[1] - ref[1]) <= tol && Math.abs(c[2] - ref[2]) <= tol; const pfl = hex(F.pflaster), core = [71, 68, 63];
    const res = { durchgaenge: 0, punkte_im_gebaeude: 0, als_dach_sichtbar: 0, als_strasse_sichtbar: 0, je_durchgang: [] };
    D.strassen.forEach((t, si) => { if (!t.d) return; res.durchgaenge++; let n = 0, dach = 0, str = 0; const P = []; for (let k = 0; k < t.p.length; k += 2) P.push([t.p[k], t.p[k + 1]]);
      for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); const nx = -(P[i + 1][1] - P[i][1]) / L, ny = (P[i + 1][0] - P[i][0]) / L;
        for (let d = 0; d < L; d += 1) for (const u of [-.9, 0, .9]) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * d / L + nx * u, y = P[i][1] + (P[i + 1][1] - P[i][1]) * d / L + ny * u; if (!S.inGebRoh(x, y)) continue; n++;
          const c = S.pixelWelt(x, y); const ok = t.n === nC ? (c[0] < 100 && c[1] < 100 && c[2] < 100) : (nah(c, pfl, 40) || (c[0] < 140 && c[1] < 140 && c[2] < 140)); if (ok) str++; else dach++; } }
      res.punkte_im_gebaeude += n; res.als_dach_sichtbar += dach; res.als_strasse_sichtbar += str; res.je_durchgang.push({ strasse: si, name: t.n >= 0 ? D.namen[t.n] : '', breite: t.b, im_gebaeude: n, dach: dach }); });
    return res; });
  fs.writeFileSync(OUT, JSON.stringify(r, null, 1)); console.log(JSON.stringify({ ...r, je_durchgang: r.je_durchgang.length })); await b.close(); })();
