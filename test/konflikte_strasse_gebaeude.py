#!/usr/bin/env python3
"""H: Konflikte Straße/Gebäude. Alle Straßen (D.strassen, gezeichnete Breite b) gegen alle Gebäudeumrisse (Hauptumriss, ohne Dachteilung).
Je Konflikt: Ursache a (OSM-Durchgang: tunnel=building_passage/yes), b (nur die gezeichnete Breite überlappt, Mittellinie liegt frei),
c (Mittellinie im Gebäude, kein Durchgang = Datenkonflikt). Aufruf: konflikte_strasse_gebaeude.py <daten.js> <Ausgabeordner> [window-Name]"""
import json, sys, os, math, collections
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
HIER = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(HIER, '..')
lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(f).read())
D = lade(os.path.join(V, 'daten', 'sambuca.js')); M = D['meta']; N = D['namen']
datei = sys.argv[1] if len(sys.argv) > 1 else None; OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
pts = lambda f: list(zip(f[0::2], f[1::2]))
xy = lambda la, lo: ((lo - M['lon0']) * M['mlon'] - M['x0'], -(la - M['lat0']) * M['mlat'] - M['y0'])
STR = D['strassen']
if datei and os.path.exists(datei):  # optionale Korrekturdaten (V6.1): Breitenbegrenzung je Straße
    K = lade(datei)
else: K = None
osm = json.load(open(os.path.join(V, 'werkzeuge', 'osm_auszug_2026-10-27.json')))
ways = []; tags = {}
for e in osm['elements']:
    if e['type'] == 'way' and 'highway' in e.get('tags', {}) and 'geometry' in e:
        ways.append((e['id'], LineString([xy(g['lat'], g['lon']) for g in e['geometry']]))); tags[e['id']] = e['tags']
def wegid(L):
    n = max(2, int(L.length) + 1); P = [L.interpolate(t / (n - 1), normalized=True) for t in range(n)]; best = None
    for i, w in ways:
        f = sum(1 for q in P if w.distance(q) < 1.5) / n
        if f > .6 and (best is None or f > best[0]): best = (f, i)
    return best[1] if best else 0
GEB = []; GID = []
for b in D['gebaeude']:
    g = Polygon(pts(b['p'])).buffer(0)
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area)
    GEB.append(g); GID.append(b['i'])
idx = STRtree(GEB)
GN = {}  # Gebäudenamen aus OSM
for e in osm['elements']:
    if e['type'] == 'way' and 'building' in e.get('tags', {}): GN[e['id']] = e['tags'].get('name', '')
res = []
for si, s in enumerate(STR):
    L = LineString(pts(s['p'])); b = s['b']
    if L.length < .5 or s['c'] == 'steps': pass
    band = L.buffer(b / 2, cap_style=2)
    kol = L.buffer(b / 2 + .6, cap_style=2)   # Kollisionsfläche des Rollers: gezeichnete Halbbreite + Rollerradius
    cand = idx.query(kol)
    if not len(cand): continue
    # Teilstücke der Mittellinie in Gebäuden
    ids_mitte = collections.OrderedDict(); inside = 0.0; stuecke = []
    for i in cand:
        inter = L.intersection(GEB[i])
        if not inter.is_empty and inter.length > 0.05:
            inside += inter.length; ids_mitte[GID[i]] = round(inter.length, 1)
            parts = inter.geoms if hasattr(inter, 'geoms') else [inter]
            for q in parts:
                if q.length > .05: stuecke.append((L.project(q.interpolate(.5, normalized=True)), q.length))
    ueber_band = sum(GEB[i].intersection(band).area for i in cand)
    ueber_kol = sum(GEB[i].intersection(kol).area for i in cand)
    if inside < .05 and ueber_band < .5: continue
    ursache = 'a' if s.get('d') else ('c' if inside >= .5 else 'b')
    nm = N[s['n']] if s['n'] >= 0 else ''
    w = wegid(L); t = tags.get(w, {})
    ids_band = [GID[i] for i in cand if GEB[i].intersection(band).area > .1]
    res.append(dict(strasse=si, weg_id=w, name=nm, klasse=s['c'], breite_m=b, laenge_m=round(L.length, 1), tunnel=t.get('tunnel'), covered=t.get('covered'), layer=t.get('layer'),
                    ursache=ursache, mittellinie_im_gebaeude_m=round(inside, 1), flaeche_band_in_gebaeude_m2=round(ueber_band, 1), flaeche_kollision_in_gebaeude_m2=round(ueber_kol, 1),
                    gebaeude_mittellinie=list(ids_mitte), gebaeude_band=ids_band, x=round(L.interpolate(.5, normalized=True).x, 1), y=round(L.interpolate(.5, normalized=True).y, 1)))
res.sort(key=lambda r: (r['ursache'], -r['mittellinie_im_gebaeude_m']))
# Testfälle
def nahe(c, r=14):
    return [r_ for r_ in res if LineString(pts(STR[r_['strasse']]['p'])).distance(Point(*c)) < r]
pol = next(b for b in D['gebaeude'] if b['i'] == 1076569179); polc = Polygon(pts(pol['p'])).representative_point()
mun = next(b for b in D['gebaeude'] if b['i'] == 238427483); munc = Polygon(pts(mun['p'])).representative_point()
def rund(c): return [round(c.x, 1), round(c.y, 1)]
def umg(geb):
    P = Polygon(pts(geb['p'])).buffer(0); out = []
    for si, s in enumerate(STR):
        L = LineString(pts(s['p']))
        if L.distance(P) < 12: out.append(dict(strasse=si, weg_id=wegid(L), name=N[s['n']] if s['n'] >= 0 else '', klasse=s['c'], breite_m=s['b'], d=s.get('d'), tags={k: v for k, v in tags.get(wegid(L), {}).items() if k in ('highway', 'tunnel', 'covered', 'layer', 'name')}, abstand_m=round(L.distance(P), 1), im_gebaeude_m=round(L.intersection(P).length, 1)))
    return out
fall = dict(polizia_municipale=dict(geb=1076569179, c=rund(polc), strassen=umg(pol)), municipio=dict(geb=238427483, name=GN.get(238427483), c=rund(munc), strassen=umg(mun)))
zus = dict(konflikte=len(res), nach_ursache=dict(collections.Counter(r['ursache'] for r in res)),
           meter_mittellinie_im_gebaeude=round(sum(r['mittellinie_im_gebaeude_m'] for r in res), 1), band_m2=round(sum(r['flaeche_band_in_gebaeude_m2'] for r in res), 1))
json.dump(dict(zusammenfassung=zus, testfaelle=fall, konflikte=res), open(os.path.join(OUT, 'konflikte.json'), 'w'), ensure_ascii=False, indent=1)
import csv
with open(os.path.join(OUT, 'konflikte.csv'), 'w', newline='') as f:
    w = csv.writer(f, delimiter=';'); w.writerow(['ursache', 'weg_id', 'name', 'klasse', 'breite_m', 'tunnel', 'covered', 'layer', 'mittellinie_im_gebaeude_m', 'band_m2', 'kollision_m2', 'gebaeude_mittellinie', 'gebaeude_band', 'x', 'y'])
    for r in res: w.writerow([r['ursache'], r['weg_id'], r['name'], r['klasse'], r['breite_m'], r['tunnel'], r['covered'], r['layer'], r['mittellinie_im_gebaeude_m'], r['flaeche_band_in_gebaeude_m2'], r['flaeche_kollision_in_gebaeude_m2'], ' '.join(map(str, r['gebaeude_mittellinie'])), ' '.join(map(str, r['gebaeude_band'])), r['x'], r['y']])
print(json.dumps(zus, ensure_ascii=False)); print(json.dumps(fall, ensure_ascii=False, indent=1)[:3500])
