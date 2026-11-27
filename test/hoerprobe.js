// Hörprobe als WAV: dieselbe Synthese wie js/spiel.js (Sägezahn+Rechteck, Rauschen, Tiefpass), offline gerendert.
// Ablauf 9 s: 0–2 s Leerlauf, 2–6 s Gas bis ca. 59 km/h, 6–7 s Gas weg, 7–9 s Knopf „Motor aufheulen“ im Stand.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  const wav = await p.evaluate(async () => { const SR = 44100, T = 9, AC = new OfflineAudioContext(1, SR * T, SR);
    const o1 = AC.createOscillator(), o2 = AC.createOscillator(), lp = AC.createBiquadFilter(), g1 = AC.createGain(), g2 = AC.createGain(), mg = AC.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; lp.type = 'lowpass'; lp.Q.value = 4; g2.gain.value = .35; mg.gain.value = 0;
    const n = AC.createBufferSource(), buf = AC.createBuffer(1, SR, SR), d = buf.getChannelData(0); let z = 12345; for (let i = 0; i < d.length; i++) { z = (z * 1103515245 + 12345) % 2147483648; d[i] = z / 1073741824 - 1; }
    n.buffer = buf; n.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; const gn = AC.createGain();
    o1.connect(g1); o2.connect(g2); g2.connect(g1); g1.connect(lp); n.connect(bp); bp.connect(gn); gn.connect(lp); lp.connect(mg); mg.connect(AC.destination);
    let r = 0, v = 0; const dt = 1 / 60;
    for (let t = 0; t < T; t += dt) { const gas = t >= 2 && t < 6 ? 1 : 0, heul = t >= 7; v = gas ? Math.min(16.5, v + (v < 4 ? 6.5 : v < 13.5 ? 4.2 : 3) * dt) : Math.max(0, v - 4 * dt);
      const ziel = heul ? 1 : Math.min(1, .12 + .72 * Math.min(1, v / 16.5) + .16 * gas); r += (ziel - r) * Math.min(1, dt * (ziel > r ? (heul ? 7 : 4) : 2.5));
      const f = 26 + r * 118 + (heul ? Math.sin(t * 1000 / 45) * 3 : 0);
      o1.frequency.setTargetAtTime(f, t, .03); o2.frequency.setTargetAtTime(f, t, .03); lp.frequency.setTargetAtTime(260 + r * 2200, t, .05); bp.frequency.setTargetAtTime(f * 6, t, .05); gn.gain.setTargetAtTime(.25 + r * .6, t, .05); mg.gain.setTargetAtTime(.07 + r * .13, t, .05); }
    o1.start(); o2.start(); n.start(); const res = await AC.startRendering(); const ch = res.getChannelData(0); let mx = 0; for (const x of ch) mx = Math.max(mx, Math.abs(x)); return { daten: Array.from(ch, (x) => Math.round(x / Math.max(mx, 1e-6) * .9 * 32767)), spitze: mx }; });
  const N = wav.daten.length, B = Buffer.alloc(44 + N * 2); B.write('RIFF', 0); B.writeUInt32LE(36 + N * 2, 4); B.write('WAVEfmt ', 8); B.writeUInt32LE(16, 16); B.writeUInt16LE(1, 20); B.writeUInt16LE(1, 22); B.writeUInt32LE(44100, 24); B.writeUInt32LE(88200, 28); B.writeUInt16LE(2, 32); B.writeUInt16LE(16, 34); B.write('data', 36); B.writeUInt32LE(N * 2, 40);
  wav.daten.forEach((x, i) => B.writeInt16LE(x, 44 + i * 2)); fs.writeFileSync(process.argv[2], B); console.log('wav', N / 44100, 's, Spitze roh', wav.spitze.toFixed(3)); await b.close(); })();
