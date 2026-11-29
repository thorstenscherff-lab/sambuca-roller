// V6.2 Schritt 1: Einsammeln per Fahrt. Zähler steigt genau um den Münzwert, keine Doppelzählung, Respawn nie unter dem Roller.
// Aufruf: node muenzen_sammeln_v62.js <Basis-URL> <out.json>
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [BASIS, OUT] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const seiten = []; p.on('pageerror', (e) => seiten.push(String(e)));
  await p.goto((BASIS || 'http://127.0.0.1:8770/') + '?seed=1&verkehr=0&fps=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const S = window.__spiel, MU = S.muenzeRegeln, out = { schritte: [] };
    const hud = () => ({ euro: document.getElementById('euro').textContent, data: document.getElementById('geld').getAttribute('data-wert'), geld: S.geld, gesammelt: S.gesammelt });
    S.neustart(1);
    const coins = S.muenzen.map((m) => ({ x: m.x, y: m.y, wert: m.wert, id: m.id }));
    // 1) Auf eine Münze setzen, ein Physikschritt: +wert, Münze weg
    const a = coins[0];
    S.setzePose(a.x, a.y, 0); S.simSchritte(2, []);
    const h1 = hud(), da1 = S.muenzen.find((m) => m.id === a.id).da;
    out.schritte.push({ name: 'einsammeln', ok: h1.geld === a.wert && h1.euro === String(a.wert) && h1.data === String(a.wert) && S.gesammelt === 1 && da1 === false, hud: h1, da: da1 });
    // 2) Stehen bleiben (60 Schritte): keine Doppelzählung
    S.simSchritte(60, []);
    const h2 = hud(), da2 = S.muenzen.find((m) => m.id === a.id).da;
    out.schritte.push({ name: 'keine_doppelzaehlung', ok: h2.geld === a.wert && S.gesammelt === 1 && da2 === false, hud: h2, da: da2 });
    // 3) Respawn nach 25 s, aber Roller bleibt auf der Stelle: Münze darf NICHT erscheinen
    S.simSchritte(Math.round((MU.respawn + 1) * 60), []);
    const da3 = S.muenzen.find((m) => m.id === a.id).da, h3 = hud();
    out.schritte.push({ name: 'kein_respawn_unter_roller', ok: da3 === false && h3.geld === a.wert && S.gesammelt === 1, da: da3, hud: h3, tot: +S.muenzen.find((m) => m.id === a.id).tot.toFixed(2) });
    // 4) Wegfahren, 25 s + 1 s: Münze erscheint wieder, Zähler unverändert
    S.setzePose(a.x + 12, a.y + 12, 0); S.simSchritte(Math.round((MU.respawn + 1) * 60), []);
    const da4 = S.muenzen.find((m) => m.id === a.id).da, h4 = hud();
    out.schritte.push({ name: 'respawn_nach_wegfahren', ok: da4 === true && h4.geld === a.wert && S.gesammelt === 1, da: da4, hud: h4 });
    // 5) Erneut einsammeln: +wert
    S.setzePose(a.x, a.y, 0); S.simSchritte(2, []);
    const h5 = hud();
    out.schritte.push({ name: 'zweites_einsammeln', ok: h5.geld === 2 * a.wert && h5.euro === String(2 * a.wert) && S.gesammelt === 2, hud: h5 });
    // 6) Drei verschiedene Münzen in einer Fahrt (Pose je Münze, nicht die schon gezählte)
    S.neustart(1);
    const drei = S.muenzen.slice(0, 3);
    let sum = 0, fahrtOk = true, details = [];
    for (const m of drei) {
      S.setzePose(m.x, m.y, 0); S.simSchritte(2, []);
      sum += m.wert; const h = hud();
      const ok = h.geld === sum && h.euro === String(sum) && h.data === String(sum);
      if (!ok) fahrtOk = false; details.push({ id: m.id, erwartet: sum, hud: h, ok });
    }
    out.schritte.push({ name: 'fahrt_drei_muenzen', ok: fahrtOk && S.gesammelt === 3, details });
    // 7) Anfahrt: 3 m vor der Münze, Gas geradeaus, Einsammeln ohne Doppelzählung
    S.neustart(1);
    const z = S.muenzen[5];
    const kurs = 0; S.setzePose(z.x - 3, z.y, kurs);
    let vor = S.geld, gesammelt = 0, maxG = 0;
    for (let i = 0; i < 240; i++) { S.simSchritte(1, ['up']); if (S.geld > vor) { gesammelt += S.geld - vor; vor = S.geld; } maxG = Math.max(maxG, S.geld); }
    out.schritte.push({ name: 'anfahrt_3m', ok: gesammelt === z.wert && maxG === z.wert && S.gesammelt === 1, gesammelt, maxG, dist_ende: +Math.hypot(S.roller.x - z.x, S.roller.y - z.y).toFixed(2) });
    out.ok = out.schritte.every((s) => s.ok);
    out.hud_ende = hud();
    return out;
  });
  r.seitenfehler = seiten; r.ok = r.ok && seiten.length === 0;
  fs.writeFileSync(OUT, JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ ok: r.ok, schritte: r.schritte.map((s) => [s.name, s.ok]), seiten: seiten.length }));
  await b.close(); process.exit(r.ok ? 0 : 1);
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
