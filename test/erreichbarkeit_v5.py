#!/usr/bin/env python3
"""V5b (t946u) Erreichbarkeit unabhängig vom Spiel-Graphen: Rasterflutung (0,25 m) mit Rollerbreite.
Frei = im Spielfeld, Abstand zu Gebäuden > 0,6 m (Kollisionsradius Roller; Durchgänge building_passage frei), Abstand zu parkenden Autos > 0,6 m.
Geprüft je Seed: Start (Strada Comunale Delfino) und alle Ziele (Werkstatt, Bars/Geschäfte, Plätze) in derselben Zusammenhangskomponente."""
import json, sys, os, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
HIER = os.path.dirname(os.path.abspath(__file__)); V5DIR = os.path.join(HIER, '..')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HIER, 'ergebnis')
lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(os.path.join(V5DIR, 'daten', f)).read())
D, V = lade('sambuca.js'), lade('sambuca_v5.js')
Z = 0.25; RR = 0.6
k = V['kern']; kx, ky = k[0::2], k[1::2]; X0, Y0 = min(kx) - 2, min(ky) - 2; W, H = int((max(kx) - X0 + 2) / Z), int((max(ky) - Y0 + 2) / Z)
P = lambda xs: [((xs[i] - X0) / Z, (xs[i + 1] - Y0) / Z) for i in range(0, len(xs), 2)]
img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(img); dr.polygon(P(k), fill=1); kern = np.array(img, bool)
img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(img)
for b in D['gebaeude']: dr.polygon(P(b['p']), fill=1)
geb = np.array(img, bool)
img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(img)
for s in D['strassen']:
    if s.get('d'): dr.line(P(s['p']), fill=1, width=max(1, int(s['b'] / Z)))
geb &= ~np.array(img, bool)
dist = ndimage.distance_transform_edt(~geb) * Z
frei0 = kern & (dist > RR)
def zelle(x, y, frei):  # nächste freie Zelle zu einem Ziel (Fassadenpunkte liegen oft an der Wand), Suchradius 8 m
    cx, cy = int((x - X0) / Z), int((y - Y0) / Z); r = int(8 / Z)
    ys, xs = np.nonzero(frei[max(0, cy - r):cy + r, max(0, cx - r):cx + r])
    if not len(xs): return None
    i = np.argmin((xs + max(0, cx - r) - cx) ** 2 + (ys + max(0, cy - r) - cy) ** 2); return (ys[i] + max(0, cy - r), xs[i] + max(0, cx - r))
lab0, _ = ndimage.label(frei0)
ziele = [z for z in V['ziele']]
zz0 = {z['n']: zelle(*z['c'], frei0) for z in ziele}; s0 = zelle(*D['start'], frei0)
basis = {n: (c is not None and lab0[c] == lab0[s0]) for n, c in zz0.items()}
pr = json.load(open(os.path.join(OUT, 'parker_200_seeds.json')))
erg = []
for q in pr['seeds']:
    img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(img)
    for x, y, kk, g in q['parker']:
        c, s = math.cos(kk), math.sin(kk); hl, hb = 1.95 + RR, 0.85 + RR
        dr.polygon([((x + c * a - s * b - X0) / Z, (y + s * a + c * b - Y0) / Z) for a, b in ((-hl, -hb), (hl, -hb), (hl, hb), (-hl, hb))], fill=1)
    frei = frei0 & ~np.array(img, bool); lab, _ = ndimage.label(frei)
    sc = zelle(*q['start'], frei); fehlt = []
    for z in ziele:
        if not basis[z['n']]: continue
        c = zelle(*z['c'], frei)
        if c is None or sc is None or lab[c] != lab[sc]: fehlt.append(z['n'])
    erg.append(dict(seed=q['seed'], parker=len(q['parker']), gassenparker=sum(p[3] for p in q['parker']), gesperrte_gassen=q['gesperrt'], abgelehnt=q['abgelehnt'], start_frei=sc is not None, ziele_nicht_erreichbar=fehlt))
gs = [e['gesperrte_gassen'] for e in erg]
zus = dict(seeds=len(erg), raster_m=Z, rollerradius_m=RR, auto_m=[3.9, 1.7], ziele=len(ziele), ziele_im_grundnetz_raster=sum(basis.values()), ziele_ohne_basis=[n for n, b in basis.items() if not b],
           seeds_mit_unerreichbarem_ziel=sum(1 for e in erg if e['ziele_nicht_erreichbar']), gesperrte_gassen_min=min(gs), gesperrte_gassen_max=max(gs), gesperrte_gassen_schnitt=round(sum(gs) / len(gs), 2),
           abgelehnte_gassenparker_summe=sum(e['abgelehnt'] for e in erg), parker_schnitt=round(sum(e['parker'] for e in erg) / len(erg), 1), seitenfehler=pr['fehler'])
json.dump(dict(zusammenfassung=zus, je_seed=erg), open(os.path.join(OUT, 'erreichbarkeit_200_seeds.json'), 'w'), ensure_ascii=False, indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o))
print(json.dumps(zus, ensure_ascii=False, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
for e in erg:
    if e['ziele_nicht_erreichbar']: print('seed', e['seed'], e['ziele_nicht_erreichbar'][:5])
# Wirkt ein Gassenparker wirklich als Sperre? Je Gassenparker (Seeds 1-20): Ausschnitt ±7 m; die Fahrbahn 3,5 m vor und hinter dem Auto
# hängt ohne Auto lokal zusammen, mit Auto nicht mehr -> sperrend.
sperr, gesamt = 0, 0; nicht = []
for q in pr['seeds'][:20]:
    for x, y, kk, g in q['parker']:
        if not g: continue
        gesamt += 1; c, s = math.cos(kk), math.sin(kk); r = int(7 / Z); cx, cy = int((x - X0) / Z), int((y - Y0) / Z)
        win0 = frei0[cy - r:cy + r, cx - r:cx + r].copy()
        img = Image.new('L', (2 * r, 2 * r), 0); dr = ImageDraw.Draw(img); hl, hb = 1.95 + RR, 0.85 + RR
        dr.polygon([((x + c * a - s * b - X0) / Z - (cx - r), (y + s * a + c * b - Y0) / Z - (cy - r)) for a, b in ((-hl, -hb), (hl, -hb), (hl, hb), (-hl, hb))], fill=1)
        win = win0 & ~np.array(img, bool)
        A = (int((y + s * 3.5 - Y0) / Z) - (cy - r), int((x + c * 3.5 - X0) / Z) - (cx - r)); B = (int((y - s * 3.5 - Y0) / Z) - (cy - r), int((x - c * 3.5 - X0) / Z) - (cx - r))
        l0, _ = ndimage.label(win0); l1, _ = ndimage.label(win)
        if win0[A] and win0[B] and l0[A] == l0[B] and (not win[A] or not win[B] or l1[A] != l1[B]): sperr += 1
        else: nicht.append([q['seed'], x, y])
print('Gassenparker (Seeds 1-20):', gesamt, 'davon lokal sperrend:', sperr, 'nicht sperrend (Beispiele):', nicht[:5])
z = json.load(open(os.path.join(OUT, 'erreichbarkeit_200_seeds.json'))); z['zusammenfassung'].update(gassenparker_seeds_1_20=gesamt, davon_lokal_sperrend=sperr, nicht_sperrend_beispiele=nicht[:10])
json.dump(z, open(os.path.join(OUT, 'erreichbarkeit_200_seeds.json'), 'w'), ensure_ascii=False, indent=1)
