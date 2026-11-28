// Hörproben V5 (alt) und V6 (neu) als WAV, jeweils 9 s: 0–2 s Leerlauf, 2–6 s Gas, 6–7 s Gas weg, 7–9 s Aufheulen im Stand.
// Dieselbe Synthese wie js/spiel.js der jeweiligen Version, offline, deterministisches Rauschen.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

function wavBuf(samples, sr = 44100) {
  const N = samples.length, B = Buffer.alloc(44 + N * 2);
  B.write('RIFF', 0); B.writeUInt32LE(36 + N * 2, 4); B.write('WAVEfmt ', 8);
  B.writeUInt32LE(16, 16); B.writeUInt16LE(1, 20); B.writeUInt16LE(1, 22);
  B.writeUInt32LE(sr, 24); B.writeUInt32LE(sr * 2, 28); B.writeUInt16LE(2, 32); B.writeUInt16LE(16, 34);
  B.write('data', 36); B.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) B.writeInt16LE(samples[i], 44 + i * 2);
  return B;
}

async function render(page, art) {
  return page.evaluate(async (art) => {
    const SR = 44100, T = 9, AC = new OfflineAudioContext(1, SR * T, SR);
    const n = AC.createBufferSource(), buf = AC.createBuffer(1, SR, SR), d = buf.getChannelData(0);
    let z = 12345; for (let i = 0; i < d.length; i++) { z = (z * 1103515245 + 12345) % 2147483648; d[i] = z / 1073741824 - 1; }
    n.buffer = buf; n.loop = true;
    let r = 0, v = 0; const dt = 1 / 60;
    if (art === 'v5') {
      const o1 = AC.createOscillator(), o2 = AC.createOscillator(), lp = AC.createBiquadFilter(), g1 = AC.createGain(), g2 = AC.createGain(), mg = AC.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; lp.type = 'lowpass'; lp.Q.value = 4; g2.gain.value = .35; mg.gain.value = 0;
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; const gn = AC.createGain();
      o1.connect(g1); o2.connect(g2); g2.connect(g1); g1.connect(lp); n.connect(bp); bp.connect(gn); gn.connect(lp); lp.connect(mg); mg.connect(AC.destination);
      for (let t = 0; t < T; t += dt) {
        const gas = t >= 2 && t < 6 ? 1 : 0, heul = t >= 7;
        v = gas ? Math.min(16.5, v + (v < 4 ? 6.5 : v < 13.5 ? 4.2 : 3) * dt) : Math.max(0, v - 4 * dt);
        const ziel = heul ? 1 : Math.min(1, .12 + .72 * Math.min(1, v / 16.5) + .16 * gas);
        r += (ziel - r) * Math.min(1, dt * (ziel > r ? (heul ? 7 : 4) : 2.5));
        const f = 26 + r * 118 + (heul ? Math.sin(t * 1000 / 45) * 3 : 0);
        o1.frequency.setTargetAtTime(f, t, .03); o2.frequency.setTargetAtTime(f, t, .03);
        lp.frequency.setTargetAtTime(260 + r * 2200, t, .05); bp.frequency.setTargetAtTime(f * 6, t, .05);
        gn.gain.setTargetAtTime(.25 + r * .6, t, .05); mg.gain.setTargetAtTime(.07 + r * .13, t, .05);
      }
      o1.start(); o2.start(); n.start();
    } else {
      const o1 = AC.createOscillator(), oHalb = AC.createOscillator();
      o1.type = 'triangle'; oHalb.type = 'triangle';
      const pul = AC.createBiquadFilter(); pul.type = 'bandpass'; pul.Q.value = 7;
      const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 80; hp.Q.value = .7;
      const g1 = AC.createGain(), gHalb = AC.createGain(), mg = AC.createGain(); mg.gain.value = 0;
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4; const gn = AC.createGain();
      o1.connect(g1); oHalb.connect(gHalb); gHalb.connect(g1); g1.connect(pul); pul.connect(hp);
      n.connect(bp); bp.connect(gn); gn.connect(hp); hp.connect(mg); mg.connect(AC.destination);
      for (let t = 0; t < T; t += dt) {
        const gas = t >= 2 && t < 6 ? 1 : 0, heul = t >= 7;
        v = gas ? Math.min(16.5, v + (v < 4 ? 6.5 : v < 13.5 ? 4.2 : 3) * dt) : Math.max(0, v - 4 * dt);
        const ziel = heul ? 1 : Math.min(1, (gas < .04 && v < .6) ? 0 : (.18 + .62 * Math.max(gas, .2 * Math.min(1, v / 16.5)) + .2 * gas));
        r += (ziel - r) * Math.min(1, dt * (ziel > r ? (heul ? 8 : 6) : 2.2));
        const f = 30 + r * 100 + Math.sin(t * 17) * (1.2 + (1 - r) * 2.2);
        o1.frequency.setTargetAtTime(f, t, .025);
        oHalb.frequency.setTargetAtTime(Math.max(12, f / 2), t, .025);
        gHalb.gain.setTargetAtTime(.55 * (1 - r) + .08, t, .05);
        g1.gain.setTargetAtTime(.7 + r * .35, t, .05);
        pul.frequency.setTargetAtTime(140 + r * 420, t, .05);
        pul.Q.setTargetAtTime(5 + r * 3, t, .08);
        bp.frequency.setTargetAtTime(1800 + r * 1400, t, .05);
        gn.gain.setTargetAtTime(.08 + r * .18, t, .05);
        mg.gain.setTargetAtTime(.08 + r * .11, t, .05);
      }
      o1.start(); oHalb.start(); n.start();
    }
    const res = await AC.startRendering(); const ch = res.getChannelData(0);
    let mx = 0; for (const x of ch) mx = Math.max(mx, Math.abs(x));
    const daten = Array.from(ch, (x) => Math.round(x / Math.max(mx, 1e-6) * .9 * 32767));
    return { daten, spitze: mx, dauer: ch.length / SR };
  }, art);
}

(async () => {
  const out = process.argv[2] || path.join(__dirname, '..', '..', 'v6-test', 'sound');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  for (const art of ['v5', 'v6']) {
    const wav = await render(p, art);
    const file = path.join(out, `hoerprobe_${art}.wav`);
    fs.writeFileSync(file, wavBuf(wav.daten));
    console.log(art, 'wav', wav.dauer, 's, Spitze roh', wav.spitze.toFixed(3), file);
  }
  await b.close();
})();
