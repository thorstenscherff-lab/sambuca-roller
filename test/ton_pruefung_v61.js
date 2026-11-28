// Prüfung Rollersound 6.1 (headless): AudioContext läuft ohne Fehler, Klangkern als AudioWorklet, Drehzahlverlauf beim Gasstoß wie in der Testseite
// (Leerlauf ≈ 1.850/min → Vollgas Richtung 7.000+/min, danach Rückgang), Pegel nicht stumm und nicht übersteuert. Variante A (Standard) und B (?ton=b).
// Aufruf: node ton_pruefung_v61.js <Ausgabe.json> [Basis-URL]
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2] || 'ton_pruefung.json', BASIS = process.argv[3] || 'http://127.0.0.1:8770/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function lauf(browser, ton) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  const meldungen = []; p.on('pageerror', (e) => meldungen.push('pageerror ' + e)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) meldungen.push(m.type() + ' ' + m.text()); });
  await p.addInitScript(() => { // Abgriff vor dem Ausgang: Pegel messen
    const orig = AudioNode.prototype.connect; window.__ana = null;
    AudioNode.prototype.connect = function (z, ...r) { try { if (z instanceof AudioDestinationNode && !window.__ana) { const a = this.context.createAnalyser(); a.fftSize = 2048; orig.call(this, a); window.__ana = a; } } catch (e) {} return orig.call(this, z, ...r); };
    window.__pegel = () => { const a = window.__ana; if (!a) return null; const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); let s = 0, m = 0; for (const x of d) { s += x * x; m = Math.max(m, Math.abs(x)); } return { rms: Math.sqrt(s / d.length), spitze: m }; };
  });
  await p.goto(BASIS + '?seed=1&verkehr=0&parker=0' + (ton ? '&ton=' + ton : ''), { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  await p.touchscreen.tap(200, 400); await sleep(1500); // Geste → tonStarten
  const st0 = await p.evaluate(() => ({ status: __spiel.ton.status, art: __spiel.ton.art, variante: __spiel.ton.variante, fehler: __spiel.ton.fehler, ctx: !!window.__ana }));
  const reihe = []; const t0 = Date.now();
  const abtast = async (marke) => { const o = await p.evaluate(() => ({ upm: __spiel.ton.drehzahl, kmh: Math.abs(__spiel.roller.v) * 3.6, pegel: window.__pegel() })); reihe.push({ t: +((Date.now() - t0) / 1000).toFixed(2), marke, ...o }); };
  for (let i = 0; i < 4; i++) { await abtast('leerlauf'); await sleep(500); }
  await p.evaluate(() => { const S = __spiel, a = S.roller.kurs; S.stick(Math.cos(a), Math.sin(a)); });
  for (let i = 0; i < 14; i++) { await abtast('gas'); await sleep(500); }
  await p.evaluate(() => __spiel.stick(0, 0));
  for (let i = 0; i < 8; i++) { await abtast('gas_weg'); await sleep(500); }
  const st1 = await p.evaluate(() => ({ status: __spiel.ton.status, fehler: __spiel.ton.fehler }));
  await ctx.close();
  const upm = (m) => reihe.filter((r) => r.marke === m).map((r) => r.upm), pg = reihe.map((r) => r.pegel && r.pegel.spitze).filter((x) => x != null), rm = reihe.map((r) => r.pegel && r.pegel.rms).filter((x) => x != null);
  const leer = upm('leerlauf'), gas = upm('gas'), weg = upm('gas_weg');
  const erg = { variante: ton || '(Standard)', start: st0, ende: st1, meldungen, leerlauf_upm_mittel: +(leer.reduce((a, b) => a + b, 0) / leer.length).toFixed(0), gas_upm_max: Math.max(...gas), gas_kmh_max: +Math.max(...reihe.filter((r) => r.marke === 'gas').map((r) => r.kmh)).toFixed(1), gas_weg_upm_ende: weg[weg.length - 1], pegel_spitze_max: +Math.max(...pg).toFixed(3), pegel_rms_max: +Math.max(...rm).toFixed(4), reihe };
  erg.ok = { audio_laeuft: st0.status === 'running' && st1.status === 'running', worklet: st0.art === 'AudioWorklet', ohne_meldungen: meldungen.length === 0 && !st0.fehler, drehzahl_steigt: erg.gas_upm_max > erg.leerlauf_upm_mittel + 3500, faellt_danach: weg[weg.length - 1] < erg.gas_upm_max - 1500, nicht_stumm: erg.pegel_rms_max > 0.003, nicht_uebersteuert: erg.pegel_spitze_max < 0.95 };
  return erg;
}
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const alle = [];
  for (const t of [null, 'b']) { const e = await lauf(browser, t); alle.push(e); console.log(e.variante, JSON.stringify(e.ok), 'Leerlauf', e.leerlauf_upm_mittel, 'max', e.gas_upm_max, 'km/h', e.gas_kmh_max, 'Ende', e.gas_weg_upm_ende, 'Spitze', e.pegel_spitze_max, 'rms', e.pegel_rms_max, e.meldungen.length ? e.meldungen : ''); }
  fs.writeFileSync(OUT, JSON.stringify(alle, null, 1)); await browser.close();
  process.exit(alle.every((e) => Object.values(e.ok).every(Boolean)) ? 0 : 1);
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(2); });
