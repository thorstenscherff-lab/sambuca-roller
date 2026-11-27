#!/usr/bin/env python3
"""Auswertung V4-Selbsttest: Dach-Vergleich (Design v4.5-Ausschnitt | V3 | V4) an gleicher Stelle, Kontaktbogen aus dem Video.
Der v4.5-Ausschnitt ist nur ein interner Vergleich (das Designbild selbst ist in Notion). Ins Spiel geht daraus nichts."""
import json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]; DES = sys.argv[2]
sys.path.insert(0, os.path.join(DES, '_code')); from rahmen_v45 import J
LAT0 = 37.648
MLAT = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0))
MLON = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
BILD = {'01': '01_spielansicht_corso_umberto.png', '02': '02_spielansicht_quartiere_saraceno.png', '06': '06_spielansicht_chiesa_madre.png', '07': '07_spielansicht_municipio.png'}
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
except Exception: F = ImageFont.load_default()
orte = json.load(open(os.path.join(OUT, 'dach_orte.json'))); info = {}
for name, pose, k, meta in orte:
    _, latc, lonc, mpp, _ = J[k]
    lat, lon = meta['ll']; sw, sh = meta['sicht_m']
    im = Image.open(os.path.join(DES, BILD[k])).convert('RGB'); W, H = im.size
    cx = W/2 + (lon - lonc)*MLON/mpp; cy = H/2 - (lat - latc)*MLAT/mpp
    box = (cx - sw/2/mpp, cy - sh/2/mpp, cx + sw/2/mpp, cy + sh/2/mpp)
    v3 = Image.open(os.path.join(OUT, f'dach_{name}_v3.png')).convert('RGB'); v4 = Image.open(os.path.join(OUT, f'dach_{name}_v4.png')).convert('RGB')
    ganz = box[0] >= 0 and box[1] >= 0 and box[2] <= W and box[3] <= H
    d = im.crop(tuple(int(round(v)) for v in box)).resize(v4.size, Image.LANCZOS)
    pan = [(d, 'Design v4.5 (Bild %s)' % k), (v3, 'Testversion 3'), (v4, 'Testversion 4')]
    w, h = v4.size; g = Image.new('RGB', (w*3 + 40, h + 60), (31, 28, 30)); dr = ImageDraw.Draw(g)
    for i, (b, t) in enumerate(pan): g.paste(b, (i*(w + 20), 60)); dr.text((i*(w + 20) + 10, 12), t, fill=(246, 236, 214), font=F)
    g.thumbnail((2400, 2400)); g.save(os.path.join(OUT, f'dach_vergleich_{name}.jpg'), quality=88)
    info[name] = dict(designbild=BILD[k], ausschnitt_px=[round(v) for v in box], ganz_im_bild=ganz, sicht_m=[round(sw, 1), round(sh, 1)])
json.dump(info, open(os.path.join(OUT, 'dach_vergleich.json'), 'w'), indent=1)
# Kontaktbogen aus dem Handy-Video (12 Bilder)
vid = os.path.join(OUT, 'v4_testfahrt_handy.webm')
if os.path.exists(vid):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', vid, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', os.path.join(OUT, 'v4_testfahrt_handy.mp4')], check=True)
    dau = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(OUT, 'v4_testfahrt_handy.mp4')], capture_output=True, text=True).stdout)
    os.makedirs(os.path.join(OUT, 'frames'), exist_ok=True); bilder = []
    for i in range(12):
        t = dau * (i + .5) / 12; f = os.path.join(OUT, 'frames', f'f{i:02d}.jpg')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', os.path.join(OUT, 'v4_testfahrt_handy.mp4'), '-frames:v', '1', f], check=True); bilder.append((t, f))
    b0 = Image.open(bilder[0][1]); w, h = b0.size; s = 300 / w; tw, th = int(w*s), int(h*s)
    kb = Image.new('RGB', (6*tw + 70, 2*th + 90), (31, 28, 30)); dr = ImageDraw.Draw(kb)
    for i, (t, f) in enumerate(bilder):
        x, y = 10 + (i % 6)*(tw + 10), 40 + (i // 6)*(th + 40); kb.paste(Image.open(f).resize((tw, th)), (x, y)); dr.text((x, y - 30), f'{t:.0f} s', fill=(246, 236, 214), font=F)
    kb.save(os.path.join(OUT, 'fahrt_kontaktbogen.jpg'), quality=85); print('Video', round(dau, 1), 's')
print(json.dumps(info))
# V4: Nahaufnahme Dachdeckung (Bildmitte, 2fach) V3 | V4 an gleicher Stelle
for name, *_ in orte:
    a = Image.open(os.path.join(OUT, f'dach_{name}_v3.png')).convert('RGB'); b = Image.open(os.path.join(OUT, f'dach_{name}_v4.png')).convert('RGB'); w, h = a.size
    box = (int(w*.2), int(h*.3), int(w*.8), int(h*.6)); A = a.crop(box); B = b.crop(box); cw, ch = A.size
    g = Image.new('RGB', (cw*2 + 20, ch + 60), (31, 28, 30)); dr = ImageDraw.Draw(g); g.paste(A, (0, 60)); g.paste(B, (cw + 20, 60))
    dr.text((10, 12), 'Testversion 3 (vorher)', fill=(246, 236, 214), font=F); dr.text((cw + 30, 12), 'Testversion 4 (Tonziegel)', fill=(246, 236, 214), font=F)
    g.save(os.path.join(OUT, f'dach_nah_{name}_v3_v4.jpg'), quality=90)
