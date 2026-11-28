// V6.1 Korr. 13:49 (Punkt 5): fertige Test-URLs mit ?pos= für Alfred. Je Dachszene ein freier Punkt vor dem Haus (echte Kollision prüft
// die Lage), dazu Santa Caterina (Piazza della Vittoria), Via Roma (vor dem Lokal aus Alfreds Bild 4), Municipio (Durchgang) und Corso.
// Prüft jede URL im Browser: Roller steht an der Lage (Abweichung < 0,5 m), nicht im Haus, Positionsanzeige sichtbar.
// Aufruf (SEEDS=n Zufallsseeds je URL, Standard 8): node pos_urls_v61.js <Basis-URL> <out.json> <out.md>
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [basis, outJ, outM] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 500, height: 400 } });
  await p.goto(basis + '?verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  const ziele = await p.evaluate(() => { const S = __spiel, D = S.daten(), V = S.v5();
    // V6.1 Korr. 13:49: kein Punkt in Reichweite eines MÖGLICHEN Parkplatzes (Parker wechseln je Seed; sonst steht dort je nach Seed ein Auto)
    const moegl = [...(V.slots || []), ...(V.gassen_slots || []), ...(V.poi_autos || []).map((a) => [a.c[0], a.c[1]])];
    const parkNah = (x, y) => moegl.some((q) => Math.hypot(q[0] - x, q[1] - y) < 3.4);
    const frei1 = (x, y) => { if (S.inGebRoh(x, y) || parkNah(x, y)) return false; const e = S.probeEchtPos(x, y, 0); const e2 = S.probeEchtPos(x, y, Math.PI / 2); if (Math.hypot(e2[0] - x, e2[1] - y) > .01) return false; return Math.hypot(e[0] - x, e[1] - y) < .01 && !S.probeStatik(x, y).mensch && !S.probeParker(x, y) && S.imKern(x, y); };
    const frei = (x, y) => frei1(x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every((a) => frei1(x + Math.cos(a * Math.PI / 4) * .8, y + Math.sin(a * Math.PI / 4) * .8)); // 0,8 m Luft rundum
    const naechstFrei = (x, y) => { for (let r = 0; r < 30; r += .5) for (let a = 0; a < 32; a++) { const qx = x + Math.cos(a * Math.PI / 16) * r, qy = y + Math.sin(a * Math.PI / 16) * r; if (frei(qx, qy)) return [+qx.toFixed(1), +qy.toFixed(1)]; } return null; };
    const L = []; (V.dachszenen || []).forEach((d, i) => { const q = naechstFrei(d.c[0], d.c[1]); if (q) L.push({ name: 'Dachszene ' + (i + 1) + ' (' + d.s + ')', szene: d.c, pos: q }); });
    const wz = (n) => D.wahrzeichen.find((w) => w.n === n);
    L.push({ name: 'Santa Caterina (Piazza della Vittoria, Kirchenwand)', pos: naechstFrei(1299.9, 1032.1) });
    const strMitte = (name) => { const ni = D.namen.indexOf(name); const s = D.strassen.find((s) => s.n === ni && !s.d); if (!s) return null; const k = Math.floor(s.p.length / 4) * 2; return [s.p[k], s.p[k + 1]]; };
    const vr = strMitte('Via Roma'); if (vr) L.push({ name: 'Via Roma', pos: naechstFrei(vr[0], vr[1]) });
    const mu = wz('Municipio'); const pas = D.strassen.filter((s) => s.d).map((s) => [s, Math.min(...[0, s.p.length - 2].map((k) => Math.hypot(s.p[k] - mu.c[0], s.p[k + 1] - mu.c[1])))]).sort((a, b) => a[1] - b[1])[0][0];
    const e0 = [pas.p[0], pas.p[1]], e1 = [pas.p[2], pas.p[3]], l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
    L.push({ name: 'Municipio (Durchgang, Eingang)', pos: naechstFrei(e0[0] - (e1[0] - e0[0]) / l * 3, e0[1] - (e1[1] - e0[1]) / l * 3), kurs: +(Math.atan2(e1[1] - e0[1], e1[0] - e0[0]) * 180 / Math.PI).toFixed(0) });
    const co = strMitte('Corso Umberto I'); if (co) L.push({ name: 'Corso Umberto I', pos: naechstFrei(co[0], co[1]) });
    return L.map((z) => ({ ...z, ll: z.pos ? S.w2ll(z.pos[0], z.pos[1]).map((v) => +v.toFixed(7)) : null })); });
  const erg = [];
  for (const z of ziele) { if (!z.pos) { erg.push({ ...z, ok: false, grund: 'kein freier Punkt' }); continue; }
    const kk = z.kurs != null ? z.kurs : 0; const u = basis + '?pos=' + z.pos[0] + ',' + z.pos[1] + ',' + kk + '&verkehr=0&fps=1'; const uLL = basis + '?pos=' + z.ll[0] + ',' + z.ll[1] + ',' + kk + '&verkehr=0&fps=1';
    const pr = []; for (const url of [u, uLL]) { await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(300);
      pr.push(await p.evaluate(() => { const S = __spiel, R = S.roller, e = document.getElementById('pos'); return { x: R.x, y: R.y, quelle: S.posQuelle, haus: S.inGebRoh(R.x, R.y), anzeige: getComputedStyle(e).display !== 'none' && e.textContent.length > 0, text: e.textContent }; })); }
    // Seed-Robustheit: der Parker-Zufall (?seed=) darf den Startpunkt nicht verschieben (Abweichung < 0,5 m) und keinen Roller ins Haus setzen
    const NS = +(process.env.SEEDS || 8); const seedAbw = [];
    for (let sd = 1; sd <= NS; sd++) { await p.goto(u.replace('?pos=', '?seed=' + sd + '&pos='), { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(250);
      const q = await p.evaluate(() => ({ x: __spiel.roller.x, y: __spiel.roller.y, haus: __spiel.inGebRoh(__spiel.roller.x, __spiel.roller.y) })); const d = Math.hypot(q.x - z.pos[0], q.y - z.pos[1]); if (d > .5 || q.haus) seedAbw.push({ seed: sd, abw: +d.toFixed(2), haus: q.haus }); }
    const ok = !seedAbw.length && pr.every((q) => Math.hypot(q.x - z.pos[0], q.y - z.pos[1]) < .5 && !q.haus && q.anzeige) && pr[0].quelle === 'meter' && pr[1].quelle === 'latlon';
    erg.push({ name: z.name, url_meter: u, url_latlon: uLL, ok, seeds_geprueft: NS, seed_abweichungen: seedAbw, pruefung: pr });
  }
  await p.goto(basis + '?verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(300);
  const ohne = await p.evaluate(() => getComputedStyle(document.getElementById('pos')).display);
  const ges = { basis, ziele: erg.length, ok: erg.every((e) => e.ok) && ohne === 'none', anzeige_ohne_pos_und_fps: ohne, liste: erg };
  fs.writeFileSync(outJ, JSON.stringify(ges, null, 1));
  fs.writeFileSync(outM, '# Test-URLs mit ?pos= (lokal, Stand 6.1 Korr. 13:49)\n\n`?verkehr=0` schaltet den Fließverkehr ab (sonst schiebt ein fahrendes Auto den Roller am Corso weg). `?pos=x,y[,kurs]` in Weltmetern oder `?pos=lat,lon[,kurs]` (WGS84; kurs in Grad, 0 = Osten, 90 = Süden). Positionsanzeige unten rechts nur mit `?pos` oder `?fps=1`.\n\n' + erg.map((e) => '- ' + e.name + (e.ok ? '' : ' (PRÜFEN)') + '\n  - ' + e.url_meter + '\n  - ' + e.url_latlon).join('\n') + '\n');
  console.log(JSON.stringify({ ok: ges.ok, ziele: ges.ziele, fehler: erg.filter((e) => !e.ok).map((e) => e.name), ohne }));
  await b.close(); process.exit(ges.ok ? 0 : 1);
})();
