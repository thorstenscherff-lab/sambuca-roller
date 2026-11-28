// V6.1 Korr. 17:55: statische Prüfung der Personenlagen aus den Daten (ohne Browser). Fußabdruck 1,05 m (Zeichnung, MENSCH_MASS 1,5),
// gezeichnete Fahrbahn = b/2 + 0,4 m (Randstrich). Fahrbahn = FAHR-Klassen (Fahrstraßen und Gassen). Aufruf: node personen_fahrbahn_statisch_v61.js <daten.js> [out.json]
global.window = {}; require('/workspace/sambuca-gta/spiel/v6/daten/sambuca.js'); require(require('path').resolve(process.argv[2]));
const D = window.SAMBUCA_DATEN, V = window.SAMBUCA_V61; const FAHR = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street']);
const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
const L = V.menschen.map((m, i) => { const [x, y] = m.c; let best = { luecke: 1e9 };
  for (const s of D.strassen) { if (!FAHR.has(s.c)) continue; for (let k = 0; k < s.p.length - 2; k += 2) { const d = seg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]); const lu = d - s.b / 2 - 0.4 - 1.05; if (lu < best.luecke) best = { luecke: +lu.toFixed(2), mitte_zur_kante: +(d - s.b / 2).toFixed(2), name: s.n >= 0 ? D.namen[s.n] : '', c: s.c, b: s.b }; } }
  return { i, x, y, ...best }; });
const r = { personen: L.length, mitte_auf_fahrbahn: L.filter((q) => q.mitte_zur_kante < 0).length, figur_beruehrt_fahrbahn: L.filter((q) => q.luecke < 0).length, min_luecke: Math.min(...L.map((q) => q.luecke)), faelle: L.filter((q) => q.luecke < 0) };
if (process.argv[3]) require('fs').writeFileSync(process.argv[3], JSON.stringify({ ...r, liste: L }, null, 1));
console.log(JSON.stringify(r));
