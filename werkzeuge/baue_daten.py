#!/usr/bin/env python3
"""Erzeugt daten/sambuca.json aus OSM (town.json, Overpass-Stand 2026-10-27T14:07:10Z).
Daten: © OpenStreetMap-Mitwirkende, ODbL 1.0. Kein Luftbild, keine fremde Grafik.
Projektion: lokal-äquirektangulär, Meter, Ursprung = linke obere Ecke des Ausschnitts, x Ost, y Süd (Bildschirm)."""
import json, math, hashlib, os
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union
HIER = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HIER, 'osm_auszug_2026-10-27.json')
OUT = os.path.join(HIER, '..', 'daten', 'sambuca.json')  # geschrieben wird nur sambuca.js (OUT[:-5] + '.js')
d = json.load(open(SRC))
E = d['elements']
LAT0, LON0 = 37.648, 13.11
MLAT = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0))
MLON = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
blat = [g['lat'] for e in E if 'building' in e.get('tags', {}) for g in e['geometry']]
blon = [g['lon'] for e in E if 'building' in e.get('tags', {}) for g in e['geometry']]
RAND = 150.0
X0 = (min(blon)-LON0)*MLON - RAND; X1 = (max(blon)-LON0)*MLON + RAND
Y0 = -(max(blat)-LAT0)*MLAT - RAND; Y1 = -(min(blat)-LAT0)*MLAT + RAND
W, H = X1-X0, Y1-Y0
def p(g): return ((g['lon']-LON0)*MLON - X0, -(g['lat']-LAT0)*MLAT - Y0)
def flat(pts, nd=1): return [round(v, nd) for xy in pts for v in xy]
CLIP = box(0, 0, W, H)
# Wahrzeichen (OSM-Way-IDs, Namen aus OSM; Zusatzformen siehe Quellenangabe)
WZ = {
 238096302: dict(n='Chiesa Madre', k='kirche', kuppel='vierung', turm=('ecke', 37.650392, 13.114942, 5.0)),
 238053634: dict(n='Santa Caterina', k='kirche'),
 238427483: dict(n='Municipio', k='rathaus'),
 238051366: dict(n='Ex Ospedale', k='bau', turm=('vorsprung', [(37.647487, 13.111317), (37.647456, 13.111278), (37.647478, 13.111253), (37.647509, 13.111295)], 5.0)),
 238051364: dict(n='Chiesa del Carmine', k='kirche', turm=('ecke', 37.647658, 13.111719, 5.0)),
 737749371: dict(n='San Giuseppe', k='kirche'),
 737667030: dict(n='San Michele', k='kirche'),
 737749372: dict(n='Purgatorio', k='kirche'),
 1077965933: dict(n='Palazzo Panitteri', k='bau'),
 737749373: dict(n='Chiesa del Rosario', k='kirche'),
 1077777336: dict(n='Chiesa della Concezione', k='kirche'),
 114429529: dict(n='Chiesa dei Vassalli', k='kirche'),
}
# Kuppel und Türme NUR aus OSM-Geometrie (kein Luftbild): 
#  kuppel 'vierung': Querschnitte quer zur langen Achse des OSM-Umrisses; die Schnitte mit der größten Breite = Querhaus,
#    Kuppelmitte = Mitte dieser Schnitte auf der Mittellinie des Langhauses, Radius = 0,25 × Langhausbreite (Mittelschiff ≈ halbe Breite bei drei Schiffen, Kuppel ≈ Mittelschiffbreite) [A: Faktor].
#  turm 'ecke': OSM-Eckpunkt des Umrisses (Lage der Ecke laut freiem Foto: Turm rechts der Westfassade), Turm um halbe
#    Kantenlänge nach innen gesetzt; Kantenlänge 5 m [A].
#  turm 'vorsprung': Schwerpunkt der 4 OSM-Punkte des kleinen Vorsprungs am NW-Ende (Ex Ospedale); Kantenlänge 5 m [A].
def kuppel_vierung(poly):
    from shapely.geometry import LineString as LS
    from shapely import affinity
    r = poly.minimum_rotated_rectangle.exterior.coords
    a1 = math.hypot(r[1][0]-r[0][0], r[1][1]-r[0][1]); a2 = math.hypot(r[2][0]-r[1][0], r[2][1]-r[1][1])
    ang = math.atan2(r[1][1]-r[0][1], r[1][0]-r[0][0]) if a1 >= a2 else math.atan2(r[2][1]-r[1][1], r[2][0]-r[1][0])
    c = poly.centroid
    q = affinity.rotate(poly, -ang, origin=c, use_radians=True)
    x0, y0, x1, y1 = q.bounds
    schnitte = []
    x = x0 + 0.25
    while x < x1:
        g = q.intersection(LS([(x, y0-1), (x, y1+1)]))
        if not g.is_empty:
            ys = [p[1] for p in (g.coords if g.geom_type == 'LineString' else [pp for gg in g.geoms for pp in gg.coords])]
            schnitte.append((x, max(ys)-min(ys), (max(ys)+min(ys))/2))
        x += 0.25
    breiten = sorted(b for _, b, _ in schnitte)
    schiff = breiten[len(breiten)//2]
    quer = [s for s in schnitte if s[1] > schiff + 3]
    lang = [s for s in schnitte if s[1] <= schiff + 0.5]
    kx = sum(s[0] for s in quer)/len(quer)
    ky = sorted(s[2] for s in lang)[len(lang)//2]
    from shapely.geometry import Point as Pt
    k = affinity.rotate(Pt(kx, ky), ang, origin=c, use_radians=True)
    return [round(k.x, 1), round(k.y, 1), round(0.25*schiff, 1)]
def turm_pos(poly_pts, spec):
    if spec[0] == 'vorsprung':
        pts = [p(dict(lat=la, lon=lo)) for la, lo in spec[1]]
        return [round(sum(x for x, _ in pts)/4, 1), round(sum(y for _, y in pts)/4, 1), spec[2]]
    _, la, lo, kante = spec
    cx, cy = p(dict(lat=la, lon=lo))
    j = min(range(len(poly_pts)), key=lambda i: math.hypot(poly_pts[i][0]-cx, poly_pts[i][1]-cy))
    assert math.hypot(poly_pts[j][0]-cx, poly_pts[j][1]-cy) < 0.2, 'Turm-Ecke ist kein OSM-Punkt'
    cx, cy = poly_pts[j]  # exakt der OSM-Eckpunkt
    a = poly_pts[j-1]; b = poly_pts[(j+1) % len(poly_pts)]
    u = ((a[0]-cx)/math.hypot(a[0]-cx, a[1]-cy), (a[1]-cy)/math.hypot(a[0]-cx, a[1]-cy))
    v = ((b[0]-cx)/math.hypot(b[0]-cx, b[1]-cy), (b[1]-cy)/math.hypot(b[0]-cx, b[1]-cy))
    return [round(cx + (u[0]+v[0])*kante/2, 1), round(cy + (u[1]+v[1])*kante/2, 1), kante]
BREITE = dict(secondary=8.5, tertiary=7.5, unclassified=6.5, residential=5.5, living_street=5, service=4.0,
              pedestrian=4.5, track=3.5, footway=2.4, path=2.0, steps=2.6)
FAHRBAR_KI = {'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'}
def h(i):  # deterministischer Pseudozufall je OSM-ID
    return int(hashlib.md5(str(i).encode()).hexdigest()[:8], 16)/0xffffffff
geb, strassen, flaechen, wz_out, namen, roh_geb = [], [], [], [], [], []
def nid(n):
    if n not in namen: namen.append(n)
    return namen.index(n)
for e in E:
    if e['type'] != 'way': continue
    t = e.get('tags', {})
    pts = [p(g) for g in e['geometry'] if g]
    if 'building' in t and len(pts) >= 4:
        poly = Polygon(pts)
        if not poly.is_valid: poly = poly.buffer(0)
        if poly.is_empty or not poly.intersects(CLIP): continue
        if poly.geom_type != 'Polygon': poly = max(poly.geoms, key=lambda g: g.area)
        r = poly.minimum_rotated_rectangle.exterior.coords
        a1 = math.hypot(r[1][0]-r[0][0], r[1][1]-r[0][1]); a2 = math.hypot(r[2][0]-r[1][0], r[2][1]-r[1][1])
        ang = math.atan2(r[1][1]-r[0][1], r[1][0]-r[0][0]) if a1 >= a2 else math.atan2(r[2][1]-r[1][1], r[2][0]-r[1][0])
        roh_geb.append((e, t, poly, ang))
    elif 'highway' in t and t['highway'] in BREITE:
        hw = t['highway']
        if t.get('area') == 'yes' and len(pts) >= 4:
            poly = Polygon(pts).buffer(0)
            if poly.intersects(CLIP):
                flaechen.append(dict(t='platz', p=flat(list(poly.exterior.coords)[:-1]), n=nid(t['name']) if 'name' in t else -1))
            continue
        ls = LineString(pts)
        if not ls.intersects(CLIP): continue
        tunnel = t.get('tunnel') in ('building_passage', 'yes')
        strassen.append(dict(c=hw, b=BREITE[hw], p=flat(pts), n=nid(t['name']) if 'name' in t else -1,
                             k=1 if hw in FAHRBAR_KI else 0, d=1 if tunnel else 0, nd=e['nodes']))
    elif len(pts) >= 4 and (t.get('landuse') in ('grass', 'cemetery', 'residential') or t.get('leisure') in ('park', 'pitch', 'schoolyard') or t.get('amenity') == 'parking'):
        poly = Polygon(pts).buffer(0)
        if poly.geom_type != 'Polygon' or not poly.intersects(CLIP): continue
        typ = t.get('landuse') or t.get('leisure') or 'parking'
        if typ == 'residential': continue
        flaechen.append(dict(t=typ, p=flat(list(poly.exterior.coords)[:-1]), n=-1))

# ---------- Dächer V2 (Fachprüfung Dächer Sambuca, 27.11.2026; nur OSM + Schätzung, kein Luftbild) ----------
# Ortsteil je Gebäude [A, grob nach OSM-Straßen und Wahrzeichen]:
#   saraceno: Schwerpunkt < 95 m von der Linie Chiesa Madre – Chiesa del Rosario (Quartiere Saraceno)
#   corso:    Umriss < 10 m vom OSM-Weg „Corso Umberto I“
#   alt:      Schwerpunkt < 230 m vom Corso oder < 300 m vom Municipio (Barockstadt, 17.–19. Jh.)
#   neu:      alles andere (Ortsränder, Bauten nach 1968)
# Anteile Hohlziegel/flach je Ortsteil [A]: saraceno 75/25, corso 60/40, alt 60/40, neu 30/70 (Neubau-Ziegel rot).
# Material m: 0 Hohlziegel alt (verwittert), 1 Ziegel neu (rot), 2 Flachdach grau (Bauvorgabe 26.11.), 3 Wahrzeichen.
# Form f: 0 Satteldach, 1 Pultdach (kleine Altbauten < 50 m², fällt zur Straße), 2 Walmdach (Neubau, fast quadratisch).
# First parallel zur straßennächsten Gebäudekante (Traufe zur Straße) [A, übliche Bauweise]; a = Winkel dieser Kante,
#   s = Seite der Straße im gedrehten System (+1/-1) bezogen auf die Mitte der Umrissbox.
# Kollisionsumriss k: OSM-Umriss vereinfacht (0,5 m), damit kleine Vorsprünge den Roller nicht verhaken [A].
from shapely.geometry import Point as _Pt
from shapely.strtree import STRtree
wzc = {}
for e, t, poly, ang in roh_geb:
    if e['id'] in WZ: wzc[WZ[e['id']]['n']] = poly.centroid
SARA = LineString([(wzc['Chiesa Madre'].x, wzc['Chiesa Madre'].y), (wzc['Chiesa del Rosario'].x, wzc['Chiesa del Rosario'].y)])
CORSO = unary_union([LineString(list(zip(s['p'][0::2], s['p'][1::2]))) for s in strassen if s['n'] >= 0 and namen[s['n']] == 'Corso Umberto I'])
MUNI = wzc['Municipio']
seg_lines = []
for s in strassen:
    q = list(zip(s['p'][0::2], s['p'][1::2]))
    for k in range(len(q)-1): seg_lines.append(LineString([q[k], q[k+1]]))
for f in flaechen:
    if f['t'] == 'platz': seg_lines.append(Polygon(list(zip(f['p'][0::2], f['p'][1::2]))).exterior)
baum = STRtree(seg_lines)
def naechste_strasse(pt):
    i = baum.nearest(pt); return seg_lines[i].distance(pt)
zaehl = {}
for e, t, poly, ang in roh_geb:
    c = poly.centroid
    if SARA.distance(c) < 95: zone = 'saraceno'
    elif poly.distance(CORSO) < 10: zone = 'corso'
    elif c.distance(CORSO) < 230 or c.distance(MUNI) < 300: zone = 'alt'
    else: zone = 'neu'
    ziegel = dict(saraceno=.75, corso=.60, alt=.60, neu=.30)[zone]
    z = h(e['id'])
    if e['id'] in WZ: mat = 3
    elif poly.area < 12 or z >= ziegel: mat = 2
    else: mat = 1 if zone == 'neu' else 0
    pts = list(poly.exterior.coords)[:-1]
    # straßennächste Kante (mind. 2,5 m lang)
    best = None
    for k in range(len(pts)):
        a, b = pts[k], pts[(k+1) % len(pts)]
        L = math.hypot(b[0]-a[0], b[1]-a[1])
        if L < 2.5: continue
        dd = naechste_strasse(_Pt((a[0]+b[0])/2, (a[1]+b[1])/2))
        key = (round(dd, 0), -L)
        if best is None or key < best[0]: best = (key, a, b)
    if best:
        _, a, b = best; ea = math.atan2(b[1]-a[1], b[0]-a[0])
        while ea > math.pi/2: ea -= math.pi
        while ea <= -math.pi/2: ea += math.pi
        mx, my = (a[0]+b[0])/2, (a[1]+b[1])/2
    else:
        ea = ang; mx, my = c.x, c.y
    x0b, y0b, x1b, y1b = poly.bounds; bcx, bcy = (x0b+x1b)/2, (y0b+y1b)/2
    seite = 1 if (-(mx-bcx)*math.sin(ea) + (my-bcy)*math.cos(ea)) >= 0 else -1
    form = 0
    if mat == 0 and poly.area < 50: form = 1
    if mat == 1:
        rr = poly.minimum_rotated_rectangle.exterior.coords
        l1 = math.hypot(rr[1][0]-rr[0][0], rr[1][1]-rr[0][1]); l2 = math.hypot(rr[2][0]-rr[1][0], rr[2][1]-rr[1][1])
        if max(l1, l2) / max(.1, min(l1, l2)) < 1.6: form = 2
    zaehl[(zone, mat)] = zaehl.get((zone, mat), 0) + 1
    b = dict(p=flat(pts), m=mat, f=form, a=round(ea, 3), s=seite, z=zone[0], i=e['id'])
    k = poly.simplify(0.5, preserve_topology=True)
    if k.geom_type == 'Polygon' and len(k.exterior.coords) < len(poly.exterior.coords): b['k'] = flat(list(k.exterior.coords)[:-1])
    if e['id'] in WZ:
        w = WZ[e['id']]
        o = dict(id=e['id'], n=w['n'], k=w['k'], c=[round(c.x, 1), round(c.y, 1)], osm=t.get('name', ''))
        if 'kuppel' in w: o['kuppel'] = kuppel_vierung(poly)
        if 'turm' in w: o['turm'] = turm_pos(list(poly.exterior.coords)[:-1], w['turm'])
        b['w'] = len(wz_out); wz_out.append(o)
    geb.append(b)
print('Dächer je Ortsteil/Material:', sorted(zaehl.items()))
# Straßengraph für KI-Autos (gemeinsame OSM-Knoten)
pos = {}
for e in E:
    if e['type'] == 'way':
        for nd, g in zip(e['nodes'], e['geometry']):
            if g: pos[nd] = p(g)
cnt = {}
for s in strassen:
    if s['k']:
        for nd in s['nd']: cnt[nd] = cnt.get(nd, 0)+1
knoten, kanten, kidx = [], [], {}
def ki(nd):
    if nd not in kidx: kidx[nd] = len(knoten); knoten.append([round(pos[nd][0], 1), round(pos[nd][1], 1)])
    return kidx[nd]
for s in strassen:
    if not s['k']: continue
    nds = s['nd']; start = 0
    for j in range(1, len(nds)):
        if cnt.get(nds[j], 0) > 1 or j == len(nds)-1:
            seg = nds[start:j+1]
            kanten.append(dict(a=ki(seg[0]), b=ki(seg[-1]), p=flat([pos[x] for x in seg]), w=s['b']))
            start = j
for s in strassen: del s['nd']
startpunkt = None
for f in flaechen:
    if f['n'] >= 0 and namen[f['n']] == 'Piazza della Vittoria':
        pp = f['p']; startpunkt = [round(sum(pp[0::2])/(len(pp)/2), 1), round(sum(pp[1::2])/(len(pp)/2), 1)]
out = dict(meta=dict(quelle='OpenStreetMap, Overpass-Abruf, Stand ' + d['osm3s']['timestamp_osm_base'],
                     lizenz='ODbL 1.0 – © OpenStreetMap-Mitwirkende', lat0=LAT0, lon0=LON0, mlat=MLAT, mlon=MLON,
                     x0=round(X0, 2), y0=round(Y0, 2), breite=round(W, 1), hoehe=round(H, 1),
                     dachmaterial='geschätzt je Ortsteil (Fachprüfung Dächer 27.11.2026): Hohlziegel/flach saraceno 75/25, corso 60/40, alt 60/40, neu 30/70; Pseudozufall je OSM-ID; OSM enthält keine Dachdaten'),
           start=startpunkt, namen=namen, gebaeude=geb, strassen=strassen, flaechen=flaechen, wahrzeichen=wz_out,
           graph=dict(knoten=knoten, kanten=kanten))
# Zusätzlich als JS, damit index.html auch ohne Server (Doppelklick, file://) läuft
open(OUT[:-5] + '.js', 'w').write('window.SAMBUCA_DATEN=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
print('Welt %.0f x %.0f m, Gebäude %d, Straßen %d, Flächen %d, Wahrzeichen %d, Graph %d/%d, Start %s, %d B' % (
    W, H, len(geb), len(strassen), len(flaechen), len(wz_out), len(knoten), len(kanten), startpunkt, os.path.getsize(OUT[:-5] + '.js')))
