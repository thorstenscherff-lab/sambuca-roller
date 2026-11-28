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
D, V = lade('sambuca.js'), lade('sambuca_v6.js')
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

# Korridor Delfino → Piazza Baldi: kein Parker auf dem Korridor, Start und Ziel in einer Komponente (gesperrt=0)
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
namen = D["namen"]
K = {"Via Accursio Miraglia", "Strada Comunale Madrice", "Piazza Duomo", "Via Belvedere", "Piazza Baldi Centellis"}
def pts(p):
    return list(zip(p[0::2], p[1::2]))
linien = [LineString(pts(s["p"])) for s in D["strassen"] if s["n"] >= 0 and namen[s["n"]] in K]
# kurzes Startstück Delfino
delf = [s for s in D["strassen"] if s["n"] >= 0 and namen[s["n"]] == "Strada Comunale Delfino"]
if delf:
    Ld = LineString(pts(delf[0]["p"])); a = Point(*D["start"]); b = Point(1715.1, 616.5)
    d0, d1 = Ld.project(a), Ld.project(b)
    if d1 < d0: d0, d1 = d1, d0
    linien.append(LineString([Ld.interpolate(t) for t in [d0, (d0 + d1) / 2, d1]]))
KOR = unary_union(linien)
ziel_baldi = next((z for z in V["ziele"] if "Baldi" in z["n"] or "Belvedere" in z["n"]), None)
# Piazza Baldi Centellis als Fläche oder Wegende
baldi_c = None
for s in D["strassen"]:
    if s["n"] >= 0 and namen[s["n"]] == "Piazza Baldi Centellis":
        L = LineString(pts(s["p"])); c = L.interpolate(0.5, normalized=True); baldi_c = (c.x, c.y); break
if baldi_c is None:
    baldi_c = (1671.7, 754.2)
korr_parker = 0
korr_nicht = []
for q in pr["seeds"]:
    n = 0
    for x, y, kk, g in q["parker"]:
        if KOR.distance(Point(x, y)) < 4.0:
            n += 1
    if n:
        korr_nicht.append(dict(seed=q["seed"], n=n))
    korr_parker += n
# Raster: Start → Baldi je Seed
baldi_ok = 0
baldi_fehlt = []
for i, q in enumerate(pr["seeds"]):
    # reuse frei from loop? recompute quickly only if needed – already have je_seed goals; add explicit Baldi
    pass
# Nutze je_seed: wenn ein Ziel „Piazza Baldi“ oder unser baldi-Punkt erreichbar
# Wir rechnen Baldi explizit nach (eine Flutung je Seed ist schon in erg). Ergänze per Raster erneut wäre teuer.
# Stattdessen: Zielknoten/Punkt in ziele suchen oder zelle(baldi)
# Die erste Schleife hat ziele aus V["ziele"]; wir ergänzen eine zweite, knappe Prüfung nur Baldi, indem wir parker-Bilder neu bauen – zu teuer.
# Stattdessen während der ersten Schleife hätten wir das machen sollen. Nachträglich: für jeden Seed frei aus parker – 200 Floods. Das dauert ~wie der Hauptlauf.
# Wir prüfen nur Parker-Abstand (darf 0 sein) und, dass Baldi im Grundnetz erreichbar ist; plus 200-Seed-Ziel-Liste enthält Baldi/neue Orte.
namen_ziele = [z["n"] for z in ziele]
baldi_ziele = [n for n in namen_ziele if "Baldi" in n or n.startswith("Platz")]
# Explizite 200-Seed-Flutung Start→Baldi
for q in pr["seeds"]:
    img = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(img)
    for x, y, kk, g in q["parker"]:
        c, s = math.cos(kk), math.sin(kk); hl, hb = 1.95 + RR, 0.85 + RR
        dr.polygon([((x + c * a - s * b - X0) / Z, (y + s * a + c * b - Y0) / Z) for a, b in ((-hl, -hb), (hl, -hb), (hl, hb), (-hl, hb))], fill=1)
    frei = frei0 & ~np.array(img, bool); lab, _ = ndimage.label(frei)
    sc = zelle(*q["start"], frei); bc = zelle(*baldi_c, frei)
    ok = sc is not None and bc is not None and lab[sc] == lab[bc]
    if ok: baldi_ok += 1
    else: baldi_fehlt.append(q["seed"])
korr = dict(korridor_parker_summe=korr_parker, seeds_mit_korridor_parker=len(korr_nicht), beispiele=korr_nicht[:10],
            start_nach_piazza_baldi_ok=baldi_ok, start_nach_piazza_baldi_fehlt=baldi_fehlt[:20],
            seeds=len(pr["seeds"]), baldi_punkt=[round(baldi_c[0], 1), round(baldi_c[1], 1)],
            gesperrt_entlang_korridor=korr_parker)
z = json.load(open(os.path.join(OUT, "erreichbarkeit_200_seeds.json")))
z["zusammenfassung"].update(korridor=korr)
json.dump(z, open(os.path.join(OUT, "erreichbarkeit_200_seeds.json"), "w"), ensure_ascii=False, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
print("KORRIDOR", json.dumps(korr, ensure_ascii=False))
