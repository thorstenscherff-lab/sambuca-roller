// V6.1 Korr. 16:16: Gassenwende (Vicolo Vivani, etwa 3 m breit) mehrfach, beide Wendeseiten, Anfahrt 5 und 10 km/h, ohne Parker.
// Aufruf: node gassenwende_v61.js <URL-Basis> <out.json> [Wiederholungen=3]
const { chromium } = require('playwright'); const fs = require('fs'); const W = require('./wenden.js');
(async () => { const [base, out, n = '3'] = process.argv.slice(2); const b = await chromium.launch(); const erg = [];
  for (const [seite, v0] of [[1, 10], [-1, 10], [1, 5], [-1, 5]]) for (let i = 0; i < +n; i++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
    await p.goto(base + (base.includes('?') ? '&' : '?') + 'seed=1&verkehr=0&parker=0&ohne=pers', { waitUntil: 'load' }); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
    const r = await W.gassenWende(p, { mitte: [1193.2, 1116.2], kurs: -2.317, v0, seite }); delete r.spur; erg.push({ seite, v0, ...r }); await ctx.close(); }
  const ok = erg.filter((e) => e.erfolg).length; fs.writeFileSync(out, JSON.stringify({ base, erfolge: ok, laeufe: erg.length, liste: erg }, null, 1));
  console.log(ok + '/' + erg.length, JSON.stringify(erg.map((e) => [e.seite, e.v0, e.erfolg, e.gewendet_nach_s && +e.gewendet_nach_s.toFixed(1), e.zeit_bis_4m_zurueck_s, e.kollisionen]))); await b.close(); })();
