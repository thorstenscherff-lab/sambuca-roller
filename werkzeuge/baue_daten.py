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
# V3: Hausparzellen [A]. OSM kennt nur Blockumrisse; Sambucas Altstadt besteht aus schmalen Reihenhäusern mit je eigenem Dach.
# Wie im Code-Render von Design v4.2 (karte_v42.py, Parzellen „Stilisierung, kein neuer Umriss“) wird jeder Umriss in
# Hausparzellen geteilt, hier als Streifen entlang der Straßenkante (Hausbreite 4,5–8,5 m) und bei tiefen Blöcken in Reihen
# (7–11 m). Lage, Material, Form und Höhe je Parzelle sind Pseudozufall je OSM-ID, NICHT aus einem Luftbild abgelesen.
from shapely import affinity
from shapely.geometry import MultiPolygon
def parzellen(poly, ea, oid, zone):
    c = poly.centroid
    r = affinity.rotate(poly, -ea, origin=c, use_radians=True)
    x0, y0, x1, y1 = r.bounds
    breit = (5.5, 9.5) if zone == 'neu' else (4.5, 8.5)
    stuecke = []
    xs = [x0]; j = 0
    while xs[-1] < x1 - 0.01:
        w = breit[0] + (breit[1]-breit[0]) * h(oid * 1000 + j); j += 1
        xn = xs[-1] + w
        if x1 - xn < breit[0] * .6: xn = x1
        xs.append(min(xn, x1))
    for si in range(len(xs)-1):
        ys = [y0]; q = 0
        if y1 - y0 > 14:
            while ys[-1] < y1 - 0.01:
                dpt = 7 + 4 * h(oid * 7919 + si * 31 + q); q += 1
                yn = ys[-1] + dpt
                if y1 - yn < 5: yn = y1
                ys.append(min(yn, y1))
        else: ys.append(y1)
        for ri in range(len(ys)-1):
            z = r.intersection(box(xs[si], ys[ri], xs[si+1], ys[ri+1]))
            geoms = z.geoms if hasattr(z, 'geoms') else [z]
            for g in geoms:
                if g.geom_type == 'Polygon' and g.area > 0.05: stuecke.append(g)
    # Kleinstücke (< 7 m²) mit dem Nachbarn mit der längsten gemeinsamen Kante vereinen
    stuecke.sort(key=lambda g: g.area)
    changed = True
    while changed and len(stuecke) > 1:
        changed = False
        for i, g in enumerate(stuecke):
            if g.area >= 7: continue
            best, bl = None, 0
            for k2, o in enumerate(stuecke):
                if k2 == i: continue
                L = g.boundary.intersection(o.buffer(0.02)).length
                if L > bl: best, bl = k2, L
            if best is None: continue
            u = unary_union([g, stuecke[best]])
            if u.geom_type != 'Polygon': continue
            stuecke = [o for k2, o in enumerate(stuecke) if k2 not in (i, best)] + [u]
            stuecke.sort(key=lambda g: g.area); changed = True; break
    out = []
    for g in stuecke:
        g = affinity.rotate(g, ea, origin=c, use_radians=True).simplify(0.05, preserve_topology=True)
        if g.geom_type == 'Polygon' and g.area > 0.3: out.append(g)
    return out
zaehl = {}
for e, t, poly, ang in roh_geb:
    c = poly.centroid
    if SARA.distance(c) < 95: zone = 'saraceno'
    elif poly.distance(CORSO) < 10: zone = 'corso'
    elif c.distance(CORSO) < 230 or c.distance(MUNI) < 300: zone = 'alt'
    else: zone = 'neu'
    ziegel = dict(saraceno=.75, corso=.60, alt=.60, neu=.30)[zone]
    terra = dict(saraceno=.10, corso=.12, alt=.12, neu=.50)[zone]   # Anteil frischer Terrakotta unter den Ziegeldächern [A]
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
    b = dict(p=flat(pts), m=mat, a=round(ea, 3), s=seite, z=zone[0], i=e['id'])
    if e['id'] not in WZ:
        # Parzellen: t 0 Hohlziegel graubraun, 1 Terrakotta, 2 Flachdach grau; f 0 Satteldach, 1 Pultdach, 2 Walmdach;
        # r Firstrichtung (rad), h Höhenstufe 0–3 (für Stufenschatten), c Farbton-Index [A]
        dl = []; nt = [0, 0, 0]
        for j2, g in enumerate(parzellen(poly, ea, e['id'], zone)):
            hh = lambda q: h(e['id'] * 100003 + j2 * 17 + q)
            if poly.area < 12 or hh(1) >= ziegel: t2 = 2
            else: t2 = 1 if hh(2) < terra else 0
            rr = affinity.rotate(g, -ea, origin=g.centroid, use_radians=True).bounds
            bw, bt = rr[2]-rr[0], rr[3]-rr[1]
            f2 = 0
            if t2 != 2:
                if g.area < 16: f2 = 1
                elif max(bw, bt) / max(.1, min(bw, bt)) < 1.3 and g.area < 55 and hh(3) < .3: f2 = 2
            rich = ea if hh(4) < .75 else ea + math.pi/2
            if f2 == 1: rich = ea + math.pi/2 * (1 if bt > bw else 0)
            dl.append(dict(p=flat(list(g.exterior.coords)[:-1]), t=t2, f=f2, r=round(rich, 2), h=int(hh(5)*4), c=int(hh(6)*5), s=1 if hh(7) < .5 else -1))
            nt[t2] += 1
            zaehl[(zone, t2)] = zaehl.get((zone, t2), 0) + 1
        b['d'] = dl
        b['m'] = 2 if nt[2] > nt[0] + nt[1] else (1 if nt[1] > nt[0] else 0)   # Hauptmaterial (Minikarte)
    k = poly.simplify(0.5, preserve_topology=True)
    if k.geom_type == 'Polygon' and len(k.exterior.coords) < len(poly.exterior.coords): b['k'] = flat(list(k.exterior.coords)[:-1])
    if e['id'] in WZ:
        w = WZ[e['id']]
        o = dict(id=e['id'], n=w['n'], k=w['k'], c=[round(c.x, 1), round(c.y, 1)], osm=t.get('name', ''))
        if 'kuppel' in w: o['kuppel'] = kuppel_vierung(poly)
        if 'turm' in w: o['turm'] = turm_pos(list(poly.exterior.coords)[:-1], w['turm'])
        b['w'] = len(wz_out); wz_out.append(o)
    geb.append(b)
print('Parzellen je Ortsteil/Material (0 Ziegel, 1 Terrakotta, 2 flach):', sorted(zaehl.items()))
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
startpunkt = None; startkurs = -2.25
for f in flaechen:
    if f['n'] >= 0 and namen[f['n']] == 'Piazza della Vittoria':
        pp = f['p']; startpunkt = [round(sum(pp[0::2])/(len(pp)/2), 1), round(sum(pp[1::2])/(len(pp)/2), 1)]
# V4 (Backlog B1, Entscheidung laut Alfred 28.11. 00:13, [T] t807u Treffpunkt): Start auf der Strada Comunale Delfino
# (OSM way 1077949473), Punkt in der Mitte der Weglänge, Blick entlang der Straße Richtung Ort (Westende) [A]
for e in E:
    if e['type'] == 'way' and e['id'] == 1077949473:
        q = [p(g) for g in e['geometry']]
        L = [0.0]
        for k in range(1, len(q)): L.append(L[-1] + math.hypot(q[k][0]-q[k-1][0], q[k][1]-q[k-1][1]))
        ziel = L[-1] / 2
        for k in range(1, len(q)):
            if L[k] >= ziel:
                t = (ziel - L[k-1]) / max(1e-9, L[k] - L[k-1]); a0, b0 = q[k-1], q[k]
                startpunkt = [round(a0[0] + (b0[0]-a0[0])*t, 1), round(a0[1] + (b0[1]-a0[1])*t, 1)]
                w0, w1 = (q[0], q[-1]) if q[0][0] < q[-1][0] else (q[-1], q[0])   # Westende
                richt = math.atan2(a0[1]-b0[1], a0[0]-b0[0]) if math.hypot(a0[0]-w0[0], a0[1]-w0[1]) < math.hypot(b0[0]-w0[0], b0[1]-w0[1]) else math.atan2(b0[1]-a0[1], b0[0]-a0[0])
                startkurs = round(richt, 3); break
# V4: Orte aus der bestätigten Ortsliste (pois.py, Thorsten [T] „richtige Liste“; V30). Darstellung fiktiv, ohne Firmennamen.
# Polizeistation: in keiner bestätigten Quelle -> nicht eingebaut. Zweite Roller-Werkstatt (t819u): nur Straße belegt, Hausnr.-Lage offen -> nicht eingebaut.
ORTE_BESTAETIGT = [dict(t='werkstatt', lat=37.6505, lon=13.108451, quelle='pois.py Z. 92 (Kategorie workshop, Roller-Werkstatt laut [T] t819u)')]
orte = []
for o in ORTE_BESTAETIGT:
    x, y = p(dict(lat=o['lat'], lon=o['lon'])); orte.append(dict(t=o['t'], c=[round(x, 1), round(y, 1)]))
out = dict(meta=dict(quelle='OpenStreetMap, Overpass-Abruf, Stand ' + d['osm3s']['timestamp_osm_base'],
                     lizenz='ODbL 1.0 – © OpenStreetMap-Mitwirkende', lat0=LAT0, lon0=LON0, mlat=MLAT, mlon=MLON,
                     x0=round(X0, 2), y0=round(Y0, 2), breite=round(W, 1), hoehe=round(H, 1),
                     dachmaterial='V3: Hausparzellen je OSM-Umriss (Stilisierung wie Design v4.2, kein neuer Umriss) [A]; Material je Parzelle geschätzt je Ortsteil (Fachprüfung Dächer 27.11.2026): Ziegel/flach saraceno 75/25, corso 60/40, alt 60/40, neu 30/70, davon Terrakotta 10–12 % bzw. neu 50 %; Pseudozufall je OSM-ID; kein Luftbild; OSM enthält keine Dachdaten'),
           start=startpunkt, startkurs=startkurs, orte=orte, namen=namen, gebaeude=geb, strassen=strassen, flaechen=flaechen, wahrzeichen=wz_out,
           graph=dict(knoten=knoten, kanten=kanten))
# Zusätzlich als JS, damit index.html auch ohne Server (Doppelklick, file://) läuft
open(OUT[:-5] + '.js', 'w').write('window.SAMBUCA_DATEN=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
print('Welt %.0f x %.0f m, Gebäude %d, Straßen %d, Flächen %d, Wahrzeichen %d, Graph %d/%d, Start %s, %d B' % (
    W, H, len(geb), len(strassen), len(flaechen), len(wz_out), len(knoten), len(kanten), startpunkt, os.path.getsize(OUT[:-5] + '.js')))
