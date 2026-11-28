// V5b (t946u): Parker für 200 Seeds aus dem Spiel abgreifen (gleiche Funktion weltVerteilen wie beim Neustart). Ausgabe: TEST_AUSGABE/parker_200_seeds.json
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = process.env.TEST_AUSGABE || path.join(__dirname, 'ergebnis'); const N = +(process.env.SEEDS || 200);
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const f = []; p.on('pageerror', (e) => f.push(String(e)));
  await p.goto((process.env.V5_BASIS || 'http://127.0.0.1:8769/') + '?verkehr=0'); await p.waitForFunction(() => window.__spiel && window.__spiel.bereit);
  const r = await p.evaluate((N) => { const S = window.__spiel, out = []; for (let sd = 1; sd <= N; sd++) { S.neustart(sd); out.push({ seed: sd, gesperrt: S.gesperrteGassen, abgelehnt: S.gassenAbgelehnt, start: [S.roller.x, S.roller.y], parker: S.parker.map((o) => [+o.x.toFixed(2), +o.y.toFixed(2), +o.k.toFixed(3), o.gasse ? 1 : 0]) }); } return out; }, N);
  fs.writeFileSync(path.join(OUT, 'parker_200_seeds.json'), JSON.stringify({ fehler: f, seeds: r })); console.log('seeds', r.length, 'fehler', f.length); await b.close(); })();
