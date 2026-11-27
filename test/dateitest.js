const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); const f = [];
  p.on('pageerror', (e) => f.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') f.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html')); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit, null, { timeout: 15000 });
  await p.waitForTimeout(500); console.log(JSON.stringify({ dateiStart: 'ok', fehler: f, ersterFrame: await p.evaluate(() => window.__spiel.ladeMs) })); await b.close(); })();
