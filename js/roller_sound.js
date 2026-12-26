/* roller_sound.js – Sambuca Roller, Motorklang 50-ccm-Zweitakt-Roller (Strang „Rollersound“, Q, T-5, 28.11.2026)
 *
 * Selbst synthetisiert, KEINE fremde Aufnahme (keine Samples, keine Impulsantwort, keine Faltung).
 * Verfahren: diskrete Zündimpulse mit Zeit-Jitter (kein Oszillator-Grundton) → Resonatorbank (Auspuff/Topf)
 * → Rohr-Kammfilter (Krümmer/Endrohr) → Topf-Tiefpass; dazu Ansaug- und Mechanikrauschen, Viertakten im
 * Leerlauf, Knattern/Knallen im Schiebebetrieb, hellerer Klang bei hoher Drehzahl, CVT-Drehzahlmodell.
 *
 * Derselbe Kern (Funktion `kern`) läuft
 *   – live im Browser im AudioWorklet (Quelltext per Blob, läuft auch von file://),
 *   – ersatzweise im ScriptProcessorNode (ältere Browser),
 *   – offline in Node.js für die Hörproben (werkzeuge/render.js).
 * Damit sind Hörprobe und Live-Klang bitgleich derselbe Code.
 *
 * Spiel-API:
 *   const s = await RollerSound.erstelle(audioCtx, { variante: 'A' });  // verbindet sich mit audioCtx.destination
 *   s.setze({ gas: 0..1, tempo: 0..1 (v / VMAX), aufheulen: bool });   // jedes Frame
 *   s.variante('B'); s.lautstaerke(0..1); s.drehzahl  // zuletzt gemeldete U/min
 */
(function (root) {
  'use strict';

  function kern() {
    // ---------- Varianten. Zahlen [A] aus Messung der Referenzen und Werkstattangaben, siehe README ----------
    const VARIANTEN = {
      A: { // originalnah: Vespa ET2 / LX50 2T, Serienauspuff, gedrosselt 45 km/h
        titel: 'A · originalnah (ET2/LX50-Typ, Serientopf)',
        leerlauf: 1850, max: 7600, halten: 6400, kupplung: 3400, jagen: 0.025,
        jitter: 0.16, ampStreu: 0.32, viertakt: 0.05, aussetzerSchub: 0.35, knall: 0.03,
        tau: 0.0060, tauHoch: 0.0012, klick: 0.7, wumm: 0.8, wummMs: 4.5,
        res: [[115, 3.5, 0.45], [270, 3.5, 1.0], [680, 4.5, 0.55], [1700, 4, 0.28], [3400, 3, 0.10]],
        hellRes: [-0.3, 0, 0.1, 0.2, 0.1], resWandern: 0.10,
        rohrMs: 2.3, rohrRueck: 0.30, tief: 2600, tiefHoch: 4200,
        ansaug: 0.035, mechanik: 0.020, strom: 0.05, leck: 0.0, klappern: 0.0, power: [0, 0], pegel: 1.1098 // kalibriert: Ablauf der Hörprobe = −23 LUFS
      },
      B: { // kerniger: Sportauspuff mit Resonanzrohr, entdrosselt
        titel: 'B · kernig (Sportauspuff, Resonanzrohr)',
        leerlauf: 2050, max: 9600, halten: 8200, kupplung: 3900, jagen: 0.03,
        jitter: 0.13, ampStreu: 0.28, viertakt: 0.04, aussetzerSchub: 0.45, knall: 0.10,
        tau: 0.0045, tauHoch: 0.0009, klick: 1.0, wumm: 1.0, wummMs: 3.4,
        res: [[135, 3.5, 0.55], [310, 5, 1.0], [880, 6, 0.75], [2300, 5, 0.55], [4300, 3, 0.22]],
        hellRes: [-0.3, 0, 0.2, 0.4, 0.3], resWandern: 0.14,
        rohrMs: 1.55, rohrRueck: 0.50, tief: 3800, tiefHoch: 6500,
        ansaug: 0.05, mechanik: 0.028, strom: 0.06, leck: 0.0, klappern: 0.0, power: [0.72, 0.95], pegel: 0.5772 // kalibriert: Ablauf der Hörprobe = −23 LUFS
      }
    };

    function zufall(seed) { // mulberry32, deterministisch
      let a = seed >>> 0;
      return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function bp(f, q, sr) { // RBJ-Bandpass, 0 dB Spitze
      const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
      return [al / a0, -al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0];
    }

    class RollerMotor {
      constructor(sr, variante, seed) {
        this.sr = sr; this.rnd = zufall(seed || 1234567);
        this.gas = 0; this.tempo = 0; this.aufheulen = false;
        this.stoss = 0; this.spitze = 0;
        this.waehle(variante || 'A');
        this.upm = this.v.leerlauf; this.phase = 0; this.periode = 1;
        this.pT = 1e9; this.pA = 0; this.pWu = 0; this.pKl = 0; this.pTau = 0.005; this.pW = 0.003; this.pKnall = 0;
        this.rs = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]; this.koef = [];
        this.rohr = new Float32Array(Math.ceil(sr * 0.01)); this.rI = 0; this.rLp = 0;
        this.lp1 = 0; this.lp2 = 0; this.hpX = 0; this.hpY = 0; this.anS = [0, 0]; this.meS = [0, 0];
        this.leckLp = 0; this.klapT = 1e9; this.klapA = 0; this.zaehler = 0; this.jagPh = 0; this.letzteAus = false; this.speicher = 0;
        this.block();
      }
      waehle(name) { this.name = VARIANTEN[name] ? name : 'A'; this.v = VARIANTEN[this.name]; }
      setze(p) {
        if (p.gas !== undefined) {
          this.gas = Math.max(0, Math.min(1, p.gas));
          this.last = this.gas + (1 - this.gas) * this.stoss;
        }
        if (p.tempo !== undefined) this.tempo = Math.max(0, Math.min(1, p.tempo));
        if (p.aufheulen !== undefined) {
          if (p.aufheulen && !this.aufheulen) this.spitze = 1;
          this.aufheulen = !!p.aufheulen;
        }
        if (p.variante) this.waehle(p.variante);
      }
      zielUpm() { // CVT-Modell [A]: Gas setzt die Solldrehzahl, Fahrt hebt sie langsam an; ohne Gas schiebt der Riemen bis zur Kupplung
        const v = this.v, g = this.gas, t = this.tempo;
        if (this.aufheulen) return v.max * (0.97 + 0.065 * g * t); // Auch bei Vollgas nicht unter die Fahrdrehzahl fallen
        if (g > 0.04) {
          const halten = v.leerlauf + (v.halten - v.leerlauf) * Math.pow(g, 0.7);
          return Math.min(v.max, halten + (v.max - v.halten) * t * g);
        }
        const schub = v.kupplung * 0.8 + (v.max * 0.85 - v.kupplung * 0.8) * t; // Rad treibt Motor
        return t > 0.08 ? Math.max(v.leerlauf, schub) : v.leerlauf;
      }
      block() { // Koeffizienten je 64 Samples
        const v = this.v, r01 = Math.max(0, Math.min(1, (this.upm - v.leerlauf) / (v.max - v.leerlauf))), sr = this.sr;
        this.r01 = r01;
        // Beim Aufreißen wandert die Resonanz schneller als die Kurbelwelle.
        const sh = 1 + v.resWandern * r01 + this.stoss * (0.085 + 0.17 * this.spitze);
        this.last = this.gas + (1 - this.gas) * this.stoss;
        this.koef = v.res.map((r, i) => bp(r[0] * sh, r[1], sr).concat([r[2] * Math.max(0.1, 1 + v.hellRes[i] * 3 * r01)]));
        let pw = 1; if (v.power[1] > 0) { const x = (r01 - v.power[0]) / (v.power[1] - v.power[0]); if (x > 0 && x < 1.3) pw = 1 + 0.6 * Math.sin(Math.min(1, x) * Math.PI * 0.5) * (this.gas > 0.3 ? 1 : 0.3); }
        this.power = pw;
        const ft = v.tief + (v.tiefHoch - v.tief) * r01; this.lpK = 1 - Math.exp(-2 * Math.PI * ft / sr);
        this.rohrD = Math.max(2, Math.round(v.rohrMs / sh * sr / 1000));
        this.an = bp(1100 + 900 * r01, 1.2, sr); this.me = bp(4200 + 1500 * r01, 1.5, sr);
      }
      zuendung() { // ein Arbeitstakt: entscheidet über Zünden/Aussetzen und Stärke
        const v = this.v, R = this.rnd, last = this.last;
        const schub = !this.aufheulen && this.gas < 0.04 && this.upm > v.leerlauf + 600;
        const leer = !this.aufheulen && this.gas < 0.04 && !schub;
        let A = 0.55 + 0.45 * Math.max(last, 0.15 + 0.5 * this.r01);
        let aus = false, knall = 0;
        if (leer) { // Viertakten: magerer Leerlauf, jede zweite Zündung kippt gern weg
          aus = R() < v.viertakt * (this.letzteAus ? 0.3 : 1);
          A *= 0.62;
        } else if (schub) { // Schiebebetrieb: wenig Gemisch, unregelmäßiges Knattern, ab und zu Knall im Topf
          aus = R() < v.aussetzerSchub;
          A *= 0.35 + 0.35 * R();
          if (!aus && R() < v.knall) { knall = 1; A = 0.9; }
        } else aus = R() < 0.006;
        this.letzteAus = aus;
        if (aus) { this.speicher = Math.min(1.6, this.speicher + 0.35); return; } // Restgemisch → nächste Zündung stärker
        A *= (1 + this.speicher * 0.4) * Math.exp(v.ampStreu * (R() + R() + R() - 1.5) * 1.4); this.speicher = 0;
        this.pT = 0; this.pA = Math.min(1.25, A * this.power); this.pKnall = knall;
        this.pTau = (v.tau + (v.tauHoch - v.tau) * this.r01) * (knall ? 2.4 : 1) * (0.85 + 0.3 * R());
        this.pW = v.wummMs / 1000 * (1 - 0.5 * this.r01) * (knall ? 1.6 : 1) * (0.75 + 0.5 * R());
        this.pWu = v.wumm * (0.6 + 0.6 * R()) * (1 - 0.45 * this.r01); this.pKl = v.klick * (1 + 0.8 * this.r01) * (this.pKnall ? 1.6 : 1);
        if (v.klappern > 0 && R() < v.klappern * (0.3 + 0.7 * this.r01)) { this.klapT = -Math.floor(R() * this.periode * this.sr * 0.8); this.klapA = 0.2 + 0.3 * R(); }
      }
      render(out, n, start) {
        const v = this.v, sr = this.sr, R = this.rnd, dt = 1 / sr;
        const z = this.zielUpm();
        for (let i = 0; i < n; i++) {
          if ((this.zaehler++ & 63) === 0) {
            // Nur die steigende Flanke erzeugt die kurze Drehzahlspitze.
            // Gedrückt halten lässt den Motor einpendeln, Loslassen die
            // Ansaugung und Drehzahl zeitversetzt in die CVT zurückfallen.
            const blockDt = 64 * dt;
            let ziel = z, tau = z > this.upm ? 0.30 : (this.gas < 0.04 ? 0.45 : 0.35);
            if (this.aufheulen || this.stoss > 0) {
              this.stoss += ((this.aufheulen ? 1 : 0) - this.stoss) * Math.min(1, blockDt / (this.aufheulen ? 0.015 : 0.096));
              this.spitze = this.spitze > 0.00001 ? this.spitze * (1 - blockDt / 0.155) : 0;
              if (this.aufheulen) {
                ziel += v.max * 0.15 * this.spitze;
                tau = ziel > this.upm ? (this.name === 'A' ? 0.092 : 0.075) : 0.135;
              } else {
                if (this.upm > ziel) tau -= (tau - 0.18) * Math.min(1, 5 * this.stoss);
                if (this.stoss < 0.001) this.stoss = this.spitze = 0;
              }
            }
            this.upm += (ziel - this.upm) * Math.min(1, blockDt / tau);
            this.jagPh += 64 * dt * 2 * Math.PI * 0.8;
            this.block();
          }
          // Kurbelphase; nächste Zündung mit Jitter
          const jag = 1 + v.jagen * Math.sin(this.jagPh) * (1 - this.r01);
          this.phase += this.upm * jag / 60 * dt / this.periode;
          if (this.phase >= 1) { this.phase -= 1; const g = R() + R() + R() - 1.5; this.periode = Math.max(0.5, 1 + v.jitter * g * 1.4 * (1 - 0.45 * this.r01)); this.zuendung(); }
          // Anregung: Druckstoß (Halbsinus, „Wumm“) + Rauschstoß (Klick/Prasseln)
          let x = 0;
          const t = this.pT;
          if (t < 0.05) {
            const w = this.pW; const wu = t < w ? Math.sin(Math.PI * t / w) : 0;
            const env = Math.exp(-t / this.pTau), at = Math.min(1, t / 0.0005);
            x = this.pA * (this.pWu * wu + this.pKl * at * env * (R() * 2 - 1));
            this.pT += dt;
          }
          // Abgasströmung: leises Dauerrauschen in den Topf, steigt mit Drehzahl und Last
          x += v.strom * (0.6 + this.r01) * (0.5 + 0.5 * this.last) * (R() * 2 - 1);
          // Resonatorbank (Topf/Auspuff)
          let y = 0;
          for (let k = 0; k < this.koef.length; k++) {
            const c = this.koef[k], s = this.rs[k];
            const o = c[0] * x + s[0]; s[0] = -c[2] * o + s[1]; s[1] = c[1] * x - c[3] * o; // TDF-II: b0=al, b1=0, b2=-al
            y += o * c[4];
          }
          y += 0.25 * x; // direkter Anteil, hält die Impulsform scharf
          // Rohr: Kammfilter mit gedämpfter Rückführung
          const D = this.rohrD, L = this.rohr.length;
          const alt = this.rohr[(this.rI - D + L) % L];
          this.rLp += 0.45 * (alt - this.rLp);
          const yr = y + v.rohrRueck * this.rLp;
          this.rohr[this.rI] = yr; this.rI = (this.rI + 1) % L;
          // Topf-Tiefpass (2× einpolig)
          this.lp1 += this.lpK * (yr - this.lp1); this.lp2 += this.lpK * (this.lp1 - this.lp2);
          let s = this.lp2;
          // Leck am Krümmer (C): Rauschstoß am Topf vorbei, hochpassig
          if (v.leck > 0 && t < 0.02) { const e = this.pA * Math.exp(-t / (this.pTau * 0.8)) * (R() * 2 - 1); this.leckLp += 0.5 * (e - this.leckLp); s += v.leck * (e - this.leckLp); }
          // Ansaugrauschen, im Takt moduliert
          const nA = R() * 2 - 1, a = this.an; const oA = a[0] * nA + this.anS[0]; this.anS[0] = -a[2] * oA + this.anS[1]; this.anS[1] = a[1] * nA - a[3] * oA;
          const takt = 0.5 + 0.5 * Math.cos(2 * Math.PI * this.phase);
          s += v.ansaug * (0.25 + this.last) * (0.4 + this.r01) * takt * oA * 3;
          // Mechanik: Kolben/Kette/Variator, hochfrequent, im Takt
          const nM = R() * 2 - 1, m = this.me; const oM = m[0] * nM + this.meS[0]; this.meS[0] = -m[2] * oM + this.meS[1]; this.meS[1] = m[1] * nM - m[3] * oM;
          s += v.mechanik * (0.35 + this.r01) * (0.6 + 0.4 * takt) * oM * 3;
          // Klappern (C): kurze Metallklicks
          if (this.klapT < 0.004 * sr) { if (this.klapT >= 0) s += this.klapA * Math.exp(-this.klapT / (0.0006 * sr)) * oM * 1.5; this.klapT++; }
          // Gleichanteil weg (35 Hz), weiche Begrenzung
          const hp = s - this.hpX + 0.995 * this.hpY; this.hpX = s; this.hpY = hp;
          const g = hp * v.pegel;
          // Schutzbegrenzer: unterhalb ±0,9 linear (unverändert), darüber weich auf < 1 (Hörproben bleiben im linearen Bereich)
          const b = g < 0 ? -g : g;
          out[(start || 0) + i] = b <= 0.9 ? g : (g < 0 ? -1 : 1) * (0.9 + 0.1 * Math.tanh((b - 0.9) / 0.1));
        }
      }
    }
    return { RollerMotor, VARIANTEN, zufall };
  }

  const K = kern();
  const WORKLET_NAME = 'sambuca-roller-motor';
  function workletQuelle() {
    return 'const K = (' + kern.toString() + ')();\n' +
      'class P extends AudioWorkletProcessor {\n' +
      ' constructor(o) { super(); const p = (o && o.processorOptions) || {}; this.m = new K.RollerMotor(sampleRate, p.variante, p.seed); this.n = 0;\n' +
      '  this.port.onmessage = (e) => this.m.setze(e.data); }\n' +
      ' process(i, o) { const c = o[0][0]; this.m.render(c, c.length, 0); for (let k = 1; k < o[0].length; k++) o[0][k].set(c);\n' +
      '  if ((this.n += c.length) >= 4096) { this.n = 0; this.port.postMessage({ upm: this.m.upm, variante: this.m.name }); } return true; }\n' +
      '}\nregisterProcessor("' + WORKLET_NAME + '", P);\n';
  }

  // Worklet-Modul laden: Blob-URL (https, Spiel) → data:-URL (file://, Testseite ohne Server)
  async function ladeModul(ac) {
    const q = workletQuelle();
    try { await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([q], { type: 'application/javascript' }))); return 'blob'; }
    catch (e) { await ac.audioWorklet.addModule('data:application/javascript;charset=utf-8,' + encodeURIComponent(q)); return 'data'; }
  }

  async function erstelle(ac, opt) {
    opt = opt || {};
    const ausgang = ac.createGain(); ausgang.gain.value = opt.lautstaerke === undefined ? 1 : opt.lautstaerke;
    ausgang.connect(opt.ziel || ac.destination);
    const s = { drehzahl: 0, art: '', ausgang };
    let knoten = null, motor = null;
    if (ac.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        if (!ac.__rollerModul) ac.__rollerModul = ladeModul(ac);
        await ac.__rollerModul;
        knoten = new AudioWorkletNode(ac, WORKLET_NAME, { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { variante: opt.variante || 'A', seed: opt.seed } });
        knoten.port.onmessage = (e) => { s.drehzahl = e.data.upm; };
        s.art = 'AudioWorklet';
      } catch (err) { knoten = null; s.fehler = String(err); }
    }
    if (!knoten) { // Ersatz: gleicher Kern im Hauptthread
      motor = new K.RollerMotor(ac.sampleRate, opt.variante || 'A', opt.seed);
      knoten = ac.createScriptProcessor(1024, 0, 1);
      knoten.onaudioprocess = (e) => { const c = e.outputBuffer.getChannelData(0); motor.render(c, c.length, 0); s.drehzahl = motor.upm; };
      s.art = 'ScriptProcessor';
    }
    knoten.connect(ausgang);
    const senden = (p) => { if (motor) motor.setze(p); else knoten.port.postMessage(p); };
    let letzte = '';
    s.setze = (p) => { const k = JSON.stringify(p); if (k !== letzte) { letzte = k; senden(p); } };
    s.variante = (v) => senden({ variante: v });
    s.lautstaerke = (x) => ausgang.gain.setTargetAtTime(x, ac.currentTime, 0.05);
    s.stopp = () => { try { knoten.disconnect(); ausgang.disconnect(); } catch (_) {} };
    return s;
  }

  const API = { kern, RollerMotor: K.RollerMotor, VARIANTEN: K.VARIANTEN, erstelle, workletQuelle, ladeModul, WORKLET_NAME };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.RollerSound = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
