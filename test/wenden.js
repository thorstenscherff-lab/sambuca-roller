// Wendekreis-Messung (Stick-Eingabe wie Touch): im freien Feld geradeaus auf v0, dann Stick voll in Gegenrichtung.
// Gemessen: Wendebreite = größte seitliche Auslenkung quer zur Anfahrtsrichtung bis der Kurs gewendet ist (±15°),
// Überlauf = größte Strecke über den Wendepunkt hinaus, Zeit. Zusätzlich Kreisfahrt: Stick dauerhaft 90° links vom Kurs.
module.exports.wendeTest = (p, o) => p.evaluate(async ({ x, y, kurs, v0, m, seite }) => {
  const S = window.__spiel, r = S.roller, warte = (ms) => new Promise((res) => setTimeout(res, ms));
  S.stick(0, 0); S.setzePose(x, y, kurs); await warte(400);
  const tx = Math.cos(kurs), ty = Math.sin(kurs);
  if (v0 > 0) { S.stick(tx, ty); const t0 = performance.now(); while (Math.hypot(r.vx, r.vy) < v0 / 3.6 && performance.now() - t0 < 8000) await warte(8); }
  const v_start = Math.hypot(r.vx, r.vy) * 3.6, x0 = r.x, y0 = r.y, k0 = S.kollisionen;
  // Gegenrichtung, minimal zur Seite gedreht (sonst ist die Seite bei exakt 180° unbestimmt)
  const ziel = kurs + Math.PI - seite * 0.02; S.stick(Math.cos(ziel) * m, Math.sin(ziel) * m);
  let quer = 0, vor = 0; const t1 = performance.now(); const spur = []; let fertig = false, maxDelta = 0;
  while (performance.now() - t1 < 10000) {
    const dx = r.x - x0, dy = r.y - y0; quer = Math.max(quer, Math.abs(-dx * ty + dy * tx)); vor = Math.max(vor, dx * tx + dy * ty);
    maxDelta = Math.max(maxDelta, Math.abs(r.delta || 0)); spur.push([+r.x.toFixed(2), +r.y.toFixed(2)]);
    let d = r.kurs - (kurs + Math.PI); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) < 15 * Math.PI / 180 && Math.hypot(r.vx, r.vy) > .3) { fertig = true; break; }
    await warte(8);
  }
  const zeit = (performance.now() - t1) / 1000; S.stick(0, 0);
  return { v_start_kmh: +v_start.toFixed(1), gewendet: fertig, wendebreite_m: +quer.toFixed(2), ueberlauf_m: +vor.toFixed(2), zeit_s: +zeit.toFixed(2), max_lenkwinkel_grad: +(maxDelta * 180 / Math.PI).toFixed(0), kollisionen: S.kollisionen - k0, spur: spur.filter((_, i) => i % 4 === 0) };
}, o);
module.exports.kreisTest = (p, o) => p.evaluate(async ({ x, y, m }) => {
  const S = window.__spiel, r = S.roller, warte = (ms) => new Promise((res) => setTimeout(res, ms));
  S.stick(0, 0); S.setzePose(x, y, 0); await warte(400);
  const t0 = performance.now(); const pts = []; let vs = 0, n = 0;
  while (performance.now() - t0 < 9000) { const z = r.kurs - Math.PI / 2; S.stick(Math.cos(z) * m, Math.sin(z) * m); const t = performance.now() - t0; if (t > 4000) { pts.push([r.x, r.y]); vs += Math.hypot(r.vx, r.vy); n++; } await warte(8); }
  S.stick(0, 0);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return { durchmesser_m: +(((Math.max(...xs) - Math.min(...xs)) + (Math.max(...ys) - Math.min(...ys))) / 2).toFixed(2), tempo_kmh: +(vs / n * 3.6).toFixed(1) };
}, o);
// Wenden in einer Gasse: 6 m vor der Messstelle anfahren (v0), an der Messstelle Stick voll in Gegenrichtung.
// Erfolg: Kurs gewendet (±20°) und danach mind. 4 m in Gegenrichtung gefahren, innerhalb von 8 s.
module.exports.gassenWende = (p, o) => p.evaluate(async ({ mitte, kurs, v0, seite }) => {
  const S = window.__spiel, r = S.roller, warte = (ms) => new Promise((res) => setTimeout(res, ms));
  const tx = Math.cos(kurs), ty = Math.sin(kurs);
  S.stick(0, 0); S.setzePose(mitte[0] - tx * 6, mitte[1] - ty * 6, kurs); await warte(400);
  S.stick(tx * .6, ty * .6); const ta = performance.now();
  while (((r.x - mitte[0]) * tx + (r.y - mitte[1]) * ty) < 0 && performance.now() - ta < 6000) { if (Math.hypot(r.vx, r.vy) > v0 / 3.6) S.stick(tx * .3, ty * .3); await warte(8); }
  const v_start = Math.hypot(r.vx, r.vy) * 3.6, x0 = r.x, y0 = r.y, k0 = S.kollisionen;
  const ziel = kurs + Math.PI - seite * 0.02; S.stick(Math.cos(ziel), Math.sin(ziel));
  const t1 = performance.now(); let gewendetBei = null, quer = 0, vor = 0, maxD = 0, kontakt = 0, letzt = t1; const spur = [];
  while (performance.now() - t1 < 8000) {
    const dx = r.x - x0, dy = r.y - y0; quer = Math.max(quer, Math.abs(-dx * ty + dy * tx)); vor = Math.max(vor, dx * tx + dy * ty); maxD = Math.max(maxD, Math.abs(r.delta || 0));
    const t = performance.now(); if (r.inKontakt) kontakt += t - letzt; letzt = t; spur.push([+r.x.toFixed(2), +r.y.toFixed(2), +r.kurs.toFixed(2)]);
    let d = r.kurs - (kurs + Math.PI); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (gewendetBei === null && Math.abs(d) < 20 * Math.PI / 180) gewendetBei = (t - t1) / 1000;
    if (gewendetBei !== null && -(dx * tx + dy * ty) > 4) break;
    await warte(8);
  }
  const zeit = (performance.now() - t1) / 1000, zurueck = -((r.x - x0) * tx + (r.y - y0) * ty); S.stick(0, 0);
  return { v_start_kmh: +v_start.toFixed(1), erfolg: gewendetBei !== null && zurueck > 4, gewendet_nach_s: gewendetBei, zeit_bis_4m_zurueck_s: +zeit.toFixed(2), seitlich_m: +quer.toFixed(2), ueberlauf_m: +vor.toFixed(2), max_lenkwinkel_grad: +(maxD * 180 / Math.PI).toFixed(0), wandkontakt_s: +(kontakt / 1000).toFixed(2), kollisionen: S.kollisionen - k0, spur: spur.filter((_, i) => i % 3 === 0) };
}, o);
