// V6.2 Schritt 1: Screenshots 390×844 (Start, Münze in einer Gasse, nach dem Einsammeln). HUD aus dem DOM.
// Aufruf: node bilder_muenzen_v62.js <Basis-URL> <ordner>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const [BASIS, ORD] = process.argv.slice(2);
  fs.mkdirSync(ORD, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const seiten = []; p.on('pageerror', (e) => seiten.push(String(e)));
  const hud = async () => p.evaluate(() => {
    const S = window.__spiel, R = S.roller, g = document.getElementById('geld');
    const gr = g ? g.getBoundingClientRect() : null, ta = document.getElementById('tacho').getBoundingClientRect(), mi = document.getElementById('mini').getBoundingClientRect();
    const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      euro: document.getElementById('euro').textContent, data: g.getAttribute('data-wert'), geld: S.geld, gesammelt: S.gesammelt,
      strasse: document.getElementById('strasse').textContent, kmh: document.getElementById('kmh').textContent,
      titel: document.getElementById('titel').textContent,
      pos: { x: +R.x.toFixed(2), y: +R.y.toFixed(2), kurs: +R.kurs.toFixed(3) },
      n_sicht: S.muenzen.filter((m) => m.da && Math.hypot(m.x - R.x, m.y - R.y) < 40).length,
      muenzen_da: S.muenzen.filter((m) => m.da).length,
      geld_rect: gr && { x: +gr.x.toFixed(1), y: +gr.y.toFixed(1), w: +gr.width.toFixed(1), h: +gr.height.toFixed(1) },
      ueberdeckt_tacho: gr && overlap(gr, ta), ueberdeckt_mini: gr && overlap(gr, mi)
    };
  });
  await p.goto((BASIS || 'http://127.0.0.1:8770/') + '?seed=1&verkehr=0&fps=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const start = await hud();
  await p.screenshot({ path: path.join(ORD, '1_start_seed1.png'), type: 'png' });
  // Gasse: Münze auf schmaler Straße (OSM-Breite < 5 m, nicht Corso)
  const gasse = await p.evaluate(() => {
    const S = window.__spiel, D = S.daten(), FAHR = new Set(['residential', 'living_street', 'service']);
    const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
    let best = null;
    for (const m of S.muenzen) if (m.da) {
      for (const s of D.strassen) {
        if (!FAHR.has(s.c) || s.d) continue;
        for (let k = 0; k < s.p.length - 2; k += 2) if (seg(m.x, m.y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) < s.b / 2) {
          const name = s.n >= 0 ? D.namen[s.n] : '';
          const gasseName = /^(Cortile|Vicolo|Via )/.test(name);
          const score = s.b + (gasseName ? 0 : 2);
          if (!best || score < best.score) best = { x: m.x, y: m.y, b: s.b, name, id: m.id, score };
        }
      }
    }
    return best;
  });
  if (!gasse) throw new Error('keine Münze in einer Gasse gefunden');
  const kursG = await p.evaluate(({ x, y }) => {
    const S = window.__spiel, D = S.daten(); let best = 1e9, k = 0;
    for (const s of D.strassen) for (let i = 0; i < s.p.length - 2; i += 2) {
      const ax = s.p[i], ay = s.p[i + 1], bx = s.p[i + 2], by = s.p[i + 3];
      const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
      const d = Math.hypot(ax + dx * t - x, ay + dy * t - y); if (d < best) { best = d; k = Math.atan2(dy, dx); }
    }
    // 3 m vor der Münze halten, Blick auf die Münze, Stand-Zoom, damit sie sichtbar bleibt (nicht schon eingesammelt)
    S.setzeZoom(1.55); S.setzePose(x - Math.cos(k) * 3.0, y - Math.sin(k) * 3.0, k); return k;
  }, gasse);
  await p.waitForTimeout(500);
  const gasseHud = await hud();
  await p.screenshot({ path: path.join(ORD, '2_gasse_muenze.png'), type: 'png' });
  // Einsammeln: auf die Münze fahren, danach 2 m weiter, damit der Roller die leere Stelle nicht ganz verdeckt
  await p.evaluate(({ x, y, k }) => { const S = window.__spiel; S.setzePose(x, y, k); S.simSchritte(3, []); S.setzePose(x + Math.cos(k) * 2.0, y + Math.sin(k) * 2.0, k); }, { ...gasse, k: kursG });
  await p.waitForTimeout(400);
  const nachHud = await hud();
  await p.screenshot({ path: path.join(ORD, '3_nach_einsammeln.png'), type: 'png' });
  const erg = { start, gasse, gasseHud, nachHud, seitenfehler: seiten, ok: seiten.length === 0 && start.euro === '0' && nachHud.geld >= 1 && !start.ueberdeckt_tacho && !start.ueberdeckt_mini };
  fs.writeFileSync(path.join(ORD, 'hud.json'), JSON.stringify(erg, null, 1));
  console.log(JSON.stringify({ ok: erg.ok, start_euro: start.euro, nach: nachHud.geld, gasse, ueberdeckt: { tacho: start.ueberdeckt_tacho, mini: start.ueberdeckt_mini }, seiten: seiten.length }));
  await b.close(); process.exit(erg.ok ? 0 : 1);
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
