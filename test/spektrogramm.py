#!/usr/bin/env python3
"""Spektrogramm und Hörproben-Schnitt (Leerlauf / Anfahren / Volllast / Aufheulen) aus hoerprobe_v5/v6.wav."""
import os, sys, wave, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'v6-test', 'sound')

def load(p):
    w = wave.open(p); sr = w.getframerate(); n = w.getnframes()
    raw = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float64)
    if w.getnchannels() == 2: raw = raw[::2]
    return sr, raw / 32768.0

def spek(sig, sr, nfft=2048, hop=256):
    win = np.hanning(nfft)
    n = 1 + (len(sig) - nfft) // hop
    S = np.empty((nfft // 2, n), np.float64)
    for i in range(n):
        x = sig[i * hop:i * hop + nfft] * win
        F = np.fft.rfft(x)[:nfft // 2]
        S[:, i] = 20 * np.log10(np.maximum(np.abs(F), 1e-8))
    return S

def render(S, pfad, titel, fmax=2000, sr=44100, nfft=2048, dauer=9.0):
    # f-Achse: untere Zeilen = tiefe Frequenzen
    bins = int(fmax / (sr / nfft))
    A = S[:bins]
    vmin, vmax = -80, 0
    G = np.clip((A - vmin) / (vmax - vmin), 0, 1)
    # colormap ungefähr viridis-ähnlich, ohne matplotlib
    r = np.clip(1.5 * G - 0.2, 0, 1); g = np.clip(1.4 * G - 0.1, 0, 1) * (1 - 0.3 * G); b = np.clip(1.2 - 1.4 * G, 0, 1) * 0.7 + 0.3 * G
    # invert y (low freq bottom)
    img = np.dstack([r[::-1], g[::-1], b[::-1]])
    h, w = img.shape[:2]
    # scale to readable size
    im = Image.fromarray((img * 255).astype('uint8'), 'RGB').resize((900, 420), Image.Resampling.NEAREST)
    canv = Image.new('RGB', (980, 520), (18, 16, 20))
    canv.paste(im, (60, 30))
    d = ImageDraw.Draw(canv)
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
    except Exception: font = ImageFont.load_default()
    d.text((60, 8), titel, fill=(240, 230, 210), font=font)
    d.text((60, 460), '0 s', fill=(200, 200, 200), font=font)
    d.text((490, 460), 'Zeit', fill=(200, 200, 200), font=font)
    d.text((920, 460), f'{dauer:.0f} s', fill=(200, 200, 200), font=font)
    d.text((8, 30 + 420 - 14), '0 Hz', fill=(200, 200, 200), font=font)
    d.text((8, 30), f'{fmax} Hz', fill=(200, 200, 200), font=font)
    # Marken: Leerlauf 0–2, Gas 2–6, weg 6–7, Heulen 7–9
    for t, lab in ((0, 'Leerlauf'), (2, 'Gas'), (6, 'Gas weg'), (7, 'Aufheulen')):
        x = 60 + int(t / dauer * 900)
        d.line((x, 30, x, 450), fill=(255, 255, 255, 40))
        d.text((x + 4, 478), lab, fill=(180, 180, 170), font=font)
    canv.save(pfad)
    return pfad

def peak(sig, sr, t0, t1):
    a, b = int(t0 * sr), int(t1 * sr)
    x = sig[a:b] * np.hanning(b - a)
    F = np.fft.rfft(x); freqs = np.fft.rfftfreq(len(x), 1 / sr)
    mag = np.abs(F)
    # ignore dc
    i = 5 + np.argmax(mag[5:int(400 / (sr / len(x)))])
    return float(freqs[i]), float(20 * np.log10(max(mag[i], 1e-8)))

def schnitt(sig, sr, t0, t1, pfad):
    a, b = int(t0 * sr), int(t1 * sr)
    x = np.clip(sig[a:b] * 0.95, -1, 1)
    # wav
    import wave, struct
    with wave.open(pfad, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((x * 32767).astype('<i2').tobytes())
    return pfad

os.makedirs(OUT, exist_ok=True)
meta = {}
for art in ('v5', 'v6'):
    p = os.path.join(OUT, f'hoerprobe_{art}.wav')
    sr, sig = load(p)
    sp = np.max(np.abs(sig))
    S = spek(sig, sr)
    render(S, os.path.join(OUT, f'spektrogramm_{art}.png'), f'Hörprobe {art.upper()} (9 s, Spektrogramm bis 2 kHz)', 2000, sr, 2048, len(sig) / sr)
    # 0–500 Hz detail
    render(spek(sig, sr), os.path.join(OUT, f'spektrogramm_{art}_tief.png'), f'Hörprobe {art.upper()} (Grundtonbereich bis 500 Hz)', 500, sr, 2048, len(sig) / sr)
    teile = {'leerlauf': (0.3, 1.8), 'anfahren': (2.0, 3.5), 'volllast': (4.5, 5.9), 'aufheulen': (7.2, 8.8)}
    peaks = {}
    for name, (a, b) in teile.items():
        schnitt(sig, sr, a, b, os.path.join(OUT, f'{art}_{name}.wav'))
        peaks[name] = {'f_hz': round(peak(sig, sr, a, b)[0], 1)}
    meta[art] = dict(sr=sr, dauer_s=round(len(sig) / sr, 3), spitze=round(float(sp), 4), clipping=bool(sp >= 0.99), peaks=peaks)
json.dump(meta, open(os.path.join(OUT, 'sound_meta.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps(meta, indent=1, ensure_ascii=False))
