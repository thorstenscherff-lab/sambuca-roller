#!/usr/bin/env python3
"""Belegbild Spielfeld V5: OSM-Gebäude und -Straßen (nur OSM), Spielfeldgrenze (Kern-Polygon [A]), Start, Ziele, Gassenslots, Verkehrskanten."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(os.path.join(H, '..', 'daten', f)).read())
D, V = lade('sambuca.js'), lade('sambuca_v5.js'); M = D['meta']; S = 1.0
img = Image.new('RGB', (int(M['breite'] * S), int(M['hoehe'] * S)), (226, 222, 205)); d = ImageDraw.Draw(img)
P = lambda xs: [(xs[i] * S, xs[i + 1] * S) for i in range(0, len(xs), 2)]
d.polygon(P(V['kern']), fill=(244, 238, 222))
for s in D['strassen']: d.line(P(s['p']), fill=(150, 140, 120), width=max(1, int(s['b'] * S * .6)))
for i, e in enumerate(D['graph']['kanten']):
    if V['verkehr'][i]: d.line(P(e['p']), fill=(40, 110, 200) if V['verkehr'][i] == 1 else (210, 40, 40), width=3)
for b in D['gebaeude']: d.polygon(P(b['p']), fill=(120, 110, 100))
d.line(P(V['kern'] + V['kern'][:2]), fill=(20, 20, 20), width=4)
for g in V['gassen_slots']: d.ellipse([g[0] - 5, g[1] - 5, g[0] + 5, g[1] + 5], fill=(240, 150, 0), outline=(0, 0, 0))
for z in V['ziele']: d.rectangle([z['c'][0] - 4, z['c'][1] - 4, z['c'][0] + 4, z['c'][1] + 4], outline=(0, 120, 0), width=2)
x, y = D['start']; d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(0, 160, 0), outline=(0, 0, 0), width=2)
f = ImageFont.load_default(); d.rectangle([10, 10, 900, 118], fill=(255, 255, 255))
for i, t in enumerate(['Spielfeld V5 [A]: OSM-Gebäude +30 m vereinigt, größte Fläche, -18 m, ohne Löcher, vereinfacht 4 m, + 25-m-Korridor Strada Comunale Delfino',
                       'Fläche %d m², %d Eckpunkte. Schwarz = Spielfeldrand. Grün gefüllt = Start. Grüne Quadrate = Ziele (%d)' % (V['kern_flaeche'], len(V['kern']) // 2, len(V['ziele'])),
                       'Blau = Verkehrskanten, Rot = Corso Umberto I. Orange = Gassenslots (%d), dort darf ein Zufallsauto die Gasse sperren' % len(V['gassen_slots']),
                       'Daten: © OpenStreetMap-Mitwirkende, ODbL 1.0. Kein Luftbild.']):
    d.text((18, 16 + i * 24), t, fill=(0, 0, 0), font=f)
x0, y0, x1, y1 = min(V['kern'][0::2]) - 60, min(V['kern'][1::2]) - 60, max(V['kern'][0::2]) + 60, max(V['kern'][1::2]) + 60
out = sys.argv[1]; img.save(out.replace('.png', '_gesamt.png')); img.crop((int(x0), int(y0), int(x1), int(y1))).save(out); print(out)
