// V6.1 Korr. 17:55 (Alfred, Corso): Fahrt ab Alfreds Corso-URL MIT Verkehr (390x844, DPR 2, Touch-Handyprofil), Autopilot über den Spielstick
// entlang der Corso-Mittellinie in beide Richtungen. Je 16-ms-Takt: Tempo, Abstand zur nächsten Person (Kollisionskapsel menschKoll minus 1,3 m),
// Abstand zum nächsten KI-Fahrzeug. Bremsung durch Person = Tempoabfall > 1 km/h in einem Takt bei Personenabstand < 0,3 m.
// Seitlicher Versatz zur Mittellinie (OFFS, Standard 0,2,-2 m; + = rechts in Fahrtrichtung): Alfred fuhr an der Hauskante, nicht in der Mitte.
// Bilder: Start an Alfreds Stelle (vor dem Losfahren) und nach 3 s Fahrt; HUD-Werte aus dem DOM.
// Aufruf: node corso_fahrt_personen_v61.js <Basis-URL> <Ausgabeordner> <Seeds, z. B. 1,2,3,0 (0 = ohne seed wie Alfred)>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [BASIS, OUT, SEEDS] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const POS = '1170.4,1203.5,0';
const hud = (p) => p.evaluate(() => ({ strasse: document.getElementById('strasse').textContent.trim(), kmh: document.getElementById('kmh').textContent.trim(), fps: document.getElementById('fps').innerText.trim().replace(/\n/g, ' | '), pos: document.getElementById('pos').innerText.trim().replace(/\n/g, ' | ') }));
(async () => { const b = await chromium.launch(); const ges = { basis: BASIS, pos: POS, fahrten: [] };
  for (const sd of (SEEDS || '1').split(',').map(Number)) for (const richtung of [1, -1]) for (const off of (process.env.OFFS || '0,2,-2').split(',').map(Number)) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    const url = BASIS + '?pos=' + POS + '&fps=1' + (sd ? '&seed=' + sd : '');
    await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(1500);
    const tag = 'seed' + (sd || 'X') + (richtung > 0 ? '_nordost' : '_suedwest') + '_off' + off; let bildStart = null, hudStart = null;
    if (richtung > 0 && off === 0) { bildStart = path.join(OUT, 'corso_start_' + tag + '.png'); hudStart = await hud(p); await p.screenshot({ path: bildStart }); }
    const r = await p.evaluate(async ([ri, off]) => { const S = window.__spiel, R = S.roller, D = S.daten();
      const stuecke = D.strassen.filter((s) => s.n >= 0 && D.namen[s.n] === 'Corso Umberto I').map((s) => { const P = []; for (let k = 0; k < s.p.length; k += 2) P.push([s.p[k], s.p[k + 1]]); return P; });
      // Kette: Stücke an gemeinsamen Endpunkten (< 1,5 m) verbinden
      let kette = stuecke.shift(); let neu = true; const nahP = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]) < 1.5;
      while (neu) { neu = false; for (let i = 0; i < stuecke.length; i++) { const P = stuecke[i], A = kette[0], E = kette[kette.length - 1];
        if (nahP(E, P[0])) kette = kette.concat(P.slice(1)); else if (nahP(E, P[P.length - 1])) kette = kette.concat(P.slice(0, -1).reverse()); else if (nahP(A, P[P.length - 1])) kette = P.slice(0, -1).concat(kette); else if (nahP(A, P[0])) kette = P.slice(1).reverse().concat(kette); else continue; stuecke.splice(i, 1); neu = true; break; } }
      const dicht = []; for (let i = 0; i < kette.length - 1; i++) { const [ax, ay] = kette[i], [bx, by] = kette[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2)); for (let k = 0; k < n; k++) dicht.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); } dicht.push(kette[kette.length - 1]);
      let i0 = 0; dicht.forEach((q, i) => { if (Math.hypot(q[0] - R.x, q[1] - R.y) < Math.hypot(dicht[i0][0] - R.x, dicht[i0][1] - R.y)) i0 = i; });
      let weg = ri > 0 ? dicht.slice(i0) : dicht.slice(0, i0 + 1).reverse(); // Richtung: +1 = Kettenrichtung
      weg = weg.map((q, i) => { const a = weg[Math.max(0, i - 1)], c = weg[Math.min(weg.length - 1, i + 1)], tx = c[0] - a[0], ty = c[1] - a[1], l = Math.hypot(tx, ty) || 1; return [q[0] - ty / l * off, q[1] + tx / l * off]; });
      const ost = weg.length > 3 ? (weg[3][0] - weg[0][0]) : 0; const nameR = ost >= 0 ? 'Richtung Osten/Nordost' : 'Richtung Westen/Südwest';
      let L = 0; for (let i = 1; i < weg.length; i++) L += Math.hypot(weg[i][0] - weg[i - 1][0], weg[i][1] - weg[i - 1][1]); const zielL = Math.min(L, 260);
      const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
      const persAbst = () => { let m = 1e9; for (const [ax, ay, bx, by] of S.menschKoll) m = Math.min(m, seg(R.x, R.y, ax, ay, bx, by) - 1.3); return m; };
      const fzAbst = () => { let m = 1e9; for (const a of S.autos) m = Math.min(m, Math.hypot(a.x - R.x, a.y - R.y)); return m; };
      const t0 = performance.now(); let idx = 0, gefahren = 0, lx = R.x, ly = R.y, vAlt = 0, minV = 99, minPers = 1e9, minFz = 1e9, kontaktePers = 0, bremsPers = [], bremsAndere = [], halt = null, spur = [];
      return await new Promise((res) => { const iv = setInterval(() => { const sek = (performance.now() - t0) / 1000, v = Math.hypot(R.vx, R.vy) * 3.6;
        gefahren += Math.hypot(R.x - lx, R.y - ly); lx = R.x; ly = R.y;
        while (idx < weg.length - 1 && Math.hypot(weg[idx][0] - R.x, weg[idx][1] - R.y) < 6) idx++; const z = weg[Math.min(weg.length - 1, idx + 1)], dx = z[0] - R.x, dy = z[1] - R.y, l = Math.hypot(dx, dy) || 1; S.stick(dx / l, dy / l);
        const dp = persAbst(), df = fzAbst(); minPers = Math.min(minPers, dp); minFz = Math.min(minFz, df); if (dp <= .02) kontaktePers++;
        if (sek > 2.5) { minV = Math.min(minV, v); if (vAlt - v > 1) { const e = { t: +sek.toFixed(2), von_kmh: +vAlt.toFixed(1), auf_kmh: +v.toFixed(1), pers_m: +dp.toFixed(2), fz_m: +df.toFixed(1), pos: [+R.x.toFixed(1), +R.y.toFixed(1)] }; if (dp < .3) bremsPers.push(e); else bremsAndere.push(e); } }
        if (Math.round(sek * 4) !== Math.round((sek - .016) * 4)) spur.push([+sek.toFixed(2), +R.x.toFixed(1), +R.y.toFixed(1), +v.toFixed(1), +dp.toFixed(2), +df.toFixed(1)]);
        vAlt = v; if (sek > 3) { if (v < 3) halt = halt ?? sek; else halt = null; }
        const fertig = gefahren >= zielL - 6 || idx >= weg.length - 1; if (fertig || sek > 60 || (halt !== null && sek - halt > 4)) { clearInterval(iv); S.stick(0, 0);
          res({ richtung: nameR, versatz_m: off, strecke_soll_m: Math.round(zielL), gefahren_m: Math.round(gefahren), zeit_s: +sek.toFixed(1), erreicht: fertig, haenger: halt !== null && sek - halt > 4, min_kmh_ab_2_5s: +minV.toFixed(1), schnitt_kmh: +(gefahren / sek * 3.6).toFixed(1), min_abstand_person_m: +minPers.toFixed(2), kontakte_person_takte: kontaktePers, bremsungen_durch_person: bremsPers, bremsungen_andere: bremsAndere.slice(0, 12), bremsungen_andere_n: bremsAndere.length, min_abstand_fahrzeug_m: +minFz.toFixed(1), spur }); } }, 16); }); }, [richtung, off]);
    let bild3 = null; // Bild nach 3 s (zweite Fahrt startet frisch; Bild nur bei Seed-Fahrt Nordost nach der Fahrt nicht sinnvoll) -> eigenes Bild während der Fahrt unten
    r.seed = sd || 'ohne'; r.url = url; r.bild_start = bildStart; r.hud_start = hudStart; ges.fahrten.push(r); await ctx.close();
    console.error(tag, JSON.stringify({ ...r, spur: undefined, bremsungen_andere: undefined }));
  }
  // Bild während der Fahrt: Seed 1, Nordost, nach 3 s
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    await p.goto(BASIS + '?pos=' + POS + '&fps=1&seed=1', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit); await p.waitForTimeout(1500);
    await p.evaluate(() => { const S = window.__spiel; S.stick(Math.cos(-0.75), Math.sin(-0.75)); }); await p.waitForTimeout(3000);
    const h = await hud(p); const f = path.join(OUT, 'corso_fahrt_3s_seed1.png'); await p.screenshot({ path: f }); await p.evaluate(() => window.__spiel.stick(0, 0)); ges.bild_fahrt = { datei: f, hud: h }; await ctx.close(); }
  fs.writeFileSync(path.join(OUT, 'corso_fahrt.json'), JSON.stringify(ges, null, 1));
  const s = { fahrten: ges.fahrten.length, erreicht: ges.fahrten.filter((f) => f.erreicht).length, haenger: ges.fahrten.filter((f) => f.haenger).length, bremsungen_durch_person: ges.fahrten.reduce((a, f) => a + f.bremsungen_durch_person.length, 0), kontakte_person_takte: ges.fahrten.reduce((a, f) => a + f.kontakte_person_takte, 0), min_abstand_person_m: Math.min(...ges.fahrten.map((f) => f.min_abstand_person_m)), min_kmh: Math.min(...ges.fahrten.map((f) => f.min_kmh_ab_2_5s)), bremsungen_andere: ges.fahrten.reduce((a, f) => a + f.bremsungen_andere_n, 0) };
  console.log(JSON.stringify({ summe: s, hud_start: ges.fahrten[0].hud_start, bild_fahrt: ges.bild_fahrt })); await b.close(); })();
