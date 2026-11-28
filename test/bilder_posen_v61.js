// Vollbilder bei normalem Zoom (Hochformat 390×844, dpr 2,5; Standzoom wie im Spiel, kein Zoom-Override), Roller in Pose, ohne Verkehr.
// Aufruf: node bilder_posen_v61.js <URL> <Ausgabeordner> <Kennung> <posen.json oder JSON-Liste [{name,x,y,kurs}]> [zoom-Faktor]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.argv[2], OUT = process.argv[3], TAG = process.argv[4]; let POS = process.argv[5]; const ZF = process.argv[6] ? +process.argv[6] : null; fs.mkdirSync(OUT, { recursive: true });
POS = POS.trim().startsWith('[') ? JSON.parse(POS) : JSON.parse(fs.readFileSync(POS)); const FMT = process.env.FORMAT || 'hoch';
const PROFIL = { hoch: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, quer: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } }[FMT];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(PROFIL); const p = await ctx.newPage(); const fehler = []; p.on('pageerror', (e) => fehler.push(String(e)));
  await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'seed=1&verkehr=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 30000 });
  for (const q of POS) { await p.evaluate(({ q, ZF }) => { const S = window.__spiel; if (ZF) S.setzeZoom(ZF); S.setzePose(q.x, q.y, q.kurs || 0); }, { q, ZF }); await sleep(1800);
    const info = await p.evaluate(() => { const S = window.__spiel; return { zoom: +S.zoomInfo().faktor.toFixed(2), px_je_m_css: +(S.zoomInfo().z).toFixed(2) }; });
    await p.screenshot({ path: path.join(OUT, `${TAG}_${FMT}_${q.name}.png`) }); console.log(q.name, JSON.stringify(info)); }
  if (fehler.length) console.log('Seitenfehler', fehler); await b.close();
})().catch((e) => { console.error('TESTFEHLER', e); process.exit(1); });
