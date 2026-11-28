"""V5-Ebenen für Sambuca Roller: Spielfeld (Stadtkern), Parkplätze, parkende Autos vor Bars/Geschäften, Menschen vor Bars,
Verkehrsnetz (breite Straßen), Vegetation, Dachszenen. Eingaben: daten/sambuca.js (aus baue_daten.py, OSM-Auszug 27.10.2026)
und werkzeuge/osm_ergaenzung_2026-11-28.json (OSM-API, nur Lage/Gattung). Ausgabe (V6.1): daten/sambuca_v61.js. Deterministisch.
Kein Luftbild, keine fremde Grafik. © OpenStreetMap-Mitwirkende, ODbL 1.0. Alle Schwellen und Dichten sind Schätzungen [A]."""
import json, math, os, hashlib
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
HIER = os.path.dirname(os.path.abspath(__file__))
txt = open(os.path.join(HIER, '..', 'daten', 'sambuca.js')).read(); D = json.loads(txt[txt.index('=') + 1:txt.rstrip().rindex(';')])
ERG = json.load(open(os.path.join(HIER, 'osm_ergaenzung_2026-11-28.json')))
M = D['meta']; LAT0, LON0, MLAT, MLON, X0, Y0 = M['lat0'], M['lon0'], M['mlat'], M['mlon'], M['x0'], M['y0']
def p(la, lo): return ((lo - LON0) * MLON - X0, -(la - LAT0) * MLAT - Y0)
def pts(f): return list(zip(f[0::2], f[1::2]))
def h(*a):  # deterministischer Pseudozufall
    return int(hashlib.md5(('|'.join(map(str, a))).encode()).hexdigest()[:8], 16) / 0xffffffff
def r1(v): return round(v, 1)
namen = D['namen']
GEB = [Polygon(pts(b['p'])).buffer(0) for b in D['gebaeude']]
GEB = [g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area) for g in GEB]
baum_idx = STRtree(GEB)
def in_geb(x, y, r=0.0):
    pt = Point(x, y); 
    for i in baum_idx.query(pt.buffer(r) if r else pt):
        if (GEB[i].distance(pt) <= r) if r else GEB[i].contains(pt): return True
    return False
def strahl(x, y, nx, ny, maxd=12.0):
    L = LineString([(x, y), (x + nx * maxd, y + ny * maxd)]); best = maxd + 1
    for i in baum_idx.query(L):
        s = GEB[i].intersection(L)
        if not s.is_empty: best = min(best, Point(x, y).distance(s))
    return best
PLAETZE = [Polygon(pts(f['p'])).buffer(0) for f in D['flaechen'] if f['t'] == 'platz']
# ---------- E) Spielfeld = Stadtkern [A] ----------
# Herleitung: dichte Bebauung. Alle OSM-Gebäude um 30 m gepuffert und vereinigt, größte zusammenhängende Fläche,
# dann um 18 m nach innen (Schließen: +30/-18 = 12 m Rand um die äußersten Häuser), Löcher gefüllt, auf 4 m vereinfacht.
# Die Startstraße (Strada Comunale Delfino, B1) liegt am Ortsrand: sie wird mit einem 25-m-Korridor ganz ins Feld genommen.
u = unary_union([g.buffer(30, 8) for g in GEB]); u = max(u.geoms, key=lambda q: q.area) if u.geom_type == 'MultiPolygon' else u
kern = Polygon(u.buffer(-18, 8).exterior) if u.buffer(-18, 8).geom_type == 'Polygon' else Polygon(max(u.buffer(-18, 8).geoms, key=lambda q: q.area).exterior)
start_im_kern = kern.contains(Point(*D['start']))
if True:
    delf = [s for s in D['strassen'] if s['n'] >= 0 and namen[s['n']] == 'Strada Comunale Delfino']
    kern = unary_union([kern] + [LineString(pts(s['p'])).buffer(25, 8) for s in delf])
    kern = Polygon(kern.exterior) if kern.geom_type == 'Polygon' else Polygon(max(kern.geoms, key=lambda q: q.area).exterior)
# V6.1 (Korrektur Madrice): Straßen, deren Anfang und Ende im Feld liegen, deren Mitte aber den Feldrand kreuzt, wurden vom Rand zerschnitten
# (Strada Comunale Madrice, Via Magna Grecia, Via Macello, Via Stazione, Viale Enrico Berlinguer). Sie werden mit einem Puffer ganz ins Feld genommen.
import sys, math
VARIANTE = (sys.argv[1] if len(sys.argv) > 1 else 'S').upper()   # S = Korridor-Schlauch (Spiel-Standard nach [T t978u]), K = Kern bleibt (nur ?rand=k)
assert VARIANTE in ('K', 'S')
SPERR_PUFFER = 12.0   # = Randabstand, den das Spielfeld sonst um die äußersten Häuser hat (30 m - 18 m)
gekappt = []
_KA0 = D['graph']['kanten']
def _luecken(k):
    """Stücke von Straßenkanten außerhalb des Feldes, die auf beiden Seiten wieder ins Feld führen (Rand schneidet die Straße in der Mitte)."""
    out = []
    for ei, e in enumerate(_KA0):
        L = LineString(pts(e['p']))
        if L.length < 2: continue
        n = int(L.length) + 1; imf = [k.contains(L.interpolate(min(L.length, i))) for i in range(n + 1)]
        if not any(imf): continue
        i = 0
        while i <= n:
            if not imf[i]:
                j = i
                while j <= n and not imf[j]: j += 1
                if i > 0 and j <= n: out.append((ei, max(0, i - 3), min(L.length, j + 3)))   # innen davor und danach
                i = j
            else: i += 1
    return out
def _stueck(ei, d0, d1):
    L = LineString(pts(_KA0[ei]['p'])); m = max(2, int(d1 - d0) + 1)
    return LineString([L.interpolate(d0 + (d1 - d0) * t / (m - 1)) for t in range(m)])
for _runde in range(4 if VARIANTE == 'S' else 0):
    lk = _luecken(kern)
    if not lk: break
    gekappt += [(ei, round(a_, 1), round(b_, 1)) for ei, a_, b_ in lk]
    kern = unary_union([kern] + [_stueck(*q).buffer(SPERR_PUFFER, 8) for q in lk])
    kern = Polygon(kern.exterior) if kern.geom_type == 'Polygon' else Polygon(max(kern.geoms, key=lambda q: q.area).exterior)
    kern = kern.simplify(4, preserve_topology=True)
if VARIANTE == 'S': assert not _luecken(kern), 'Lücken im Feldrand bleiben'
else: kern = kern.simplify(4, preserve_topology=True)
rand_luecken_K = [] if VARIANTE == 'S' else _luecken(kern)
# Variante K: Wo eine abgeschnittene Straße (Madrice u. a.) den Spielfeldrand kreuzt, steht eine rot-weiße Schranke quer zur Straße (nur Zeichnung, Randwand bleibt die Kollision)
rand_sperren = []
for _ei, _a, _b in rand_luecken_K:
    _L = LineString(pts(_KA0[_ei]['p'])); _n = int((_b - _a) / 0.5) + 1; _prev = None
    for _i in range(_n + 1):
        _d = min(_L.length, _a + _i * 0.5); _P = _L.interpolate(_d); _in = kern.contains(_P)
        if _prev is not None and _in != _prev[0]:
            _Q = _L.interpolate(_d - 0.5 if _in else _d)    # letzter Punkt innen (0,5 m Raster)
            _R = _L.interpolate(min(_L.length, _Q.distance(_P) * 0 + (_d - 0.5 if _in else _d) + 0.5)); _dx, _dy = _R.x - _Q.x, _R.y - _Q.y
            _l = math.hypot(_dx, _dy) or 1; _ang = math.atan2(_dy, _dx)
            if any(math.hypot(_Q.x - q[0], _Q.y - q[1]) < 6 for q in rand_sperren): _prev = (_in, _d); continue
            rand_sperren.append([round(_Q.x, 1), round(_Q.y, 1), round(_ang, 3), round(_KA0[_ei].get('w', 5.5), 1), _ei])
        _prev = (_in, _d)
gekappt_kanten = sorted({q[0] for q in gekappt})
for _q in gekappt: assert kern.buffer(-1).contains(_stueck(_q[0], _q[1], _q[2])), ('Stück nicht im Feld', _q)
def im_kern(x, y, rand=0.0): return kern.contains(Point(x, y)) and (rand == 0 or kern.exterior.distance(Point(x, y)) > rand)
# ---------- Straßen: Namen, Corso, freie Breite ----------
def sname(s): return namen[s['n']] if s['n'] >= 0 else ''
BELEBT = {'Corso Umberto I', 'Viale Antonio Gramsci'}
CORSO = unary_union([LineString(pts(s['p'])) for s in D['strassen'] if sname(s) in BELEBT])
# [A] t953u: Viale Antonio Gramsci (OSM-Weg 114429361, tertiary) entspricht der SP 69 über die Einmündung der Via Salvo D'Acquisto; kein OSM-ref.
# [T] t953u 02:36: Korridor Delfino → Accursio/Madrice/Piazza Duomo/Via Belvedere → Piazza Baldi: keine Zufallsparker [A].
KORRIDOR_NAMEN = {'Via Accursio Miraglia', 'Strada Comunale Madrice', 'Piazza Duomo', 'Via Belvedere', 'Piazza Baldi Centellis'}
delf_s = [s for s in D['strassen'] if s['n']>=0 and namen[s['n']]=='Strada Comunale Delfino']
kor_linien = [LineString(pts(s['p'])) for s in D['strassen'] if s['n']>=0 and namen[s['n']] in KORRIDOR_NAMEN]
# kurzes Stück der Startstraße bis zur Accursio-Einmündung (Start bleibt erreichbar, übriges Delfino nicht pauschal gesperrt)
if delf_s:
    Ld = LineString(pts(delf_s[0]['p'])); a = Point(*D['start']); b = Point(1715.1, 616.5)
    d0, d1 = Ld.project(a), Ld.project(b)
    if d1 < d0: d0, d1 = d1, d0
    kor_linien.append(LineString([Ld.interpolate(t) for t in [d0, (d0+d1)/2, d1]]))
KORRIDOR = unary_union(kor_linien) if kor_linien else LineString()
def auf_korridor(x, y, r=4.0):
    return (not KORRIDOR.is_empty) and KORRIDOR.distance(Point(x, y)) < r

FAHR = ('secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street')
def slots_fuer(s, schritt=6.0):
    """Parkplätze entlang einer Straße: Auto (3,9 x 1,7 m, Kleinwagen [A], t946u) rechts am Rand. Bedingungen [A]: Innenkante >= 2,4 m von der Mitte
    (Fahrspur der KI frei), Restbreite zur Gegenseite >= 4,5 m, kein Haus/Platz unter dem Auto, >= 12 m von Kreuzungen, im Kern >= 8 m vom Rand."""
    out = []; P = pts(s['p']); L = LineString(P); n = int(L.length // schritt)
    for k in range(1, n):
        d = k * schritt; a = L.interpolate(d); b = L.interpolate(min(L.length, d + 1)); c0 = L.interpolate(max(0, d - 1))
        tx, ty = b.x - c0.x, b.y - c0.y; l = math.hypot(tx, ty) or 1; tx /= l; ty /= l
        if d < 12 or L.length - d < 12: continue
        if not im_kern(a.x, a.y, 8): continue
        for seite in (1, -1):
            nx, ny = -ty * seite, tx * seite
            dr = strahl(a.x, a.y, nx, ny); dl = strahl(a.x, a.y, -nx, -ny)
            if dr <= 12: off = dr - 1.05
            else: off = s['b'] / 2 + 0.6
            innen = off - 0.85; frei = innen + min(dl, 12)
            if innen < 2.4 or frei < 4.5: continue
            cx, cy = a.x + nx * off, a.y + ny * off
            ecken = [(cx + tx * ex + nx * ey, cy + ty * ex + ny * ey) for ex in (-1.95, 1.95) for ey in (-0.85, 0.85)]
            if any(in_geb(x, y) for x, y in ecken + [(cx, cy)]): continue
            # V6.1 Korr. 13:49: Restbreite vor dem Auto über die GANZE Länge (nicht nur in der Mitte) >= 3,0 m [A] (Roller 1,2 m, KI-Auto 1,7 m)
            if any(strahl(cx + tx * ex - nx * 0.85, cy + ty * ex - ny * 0.85, -nx, -ny, 12) < 3.0 for ex in (-1.95, -1.0, 0.0, 1.0, 1.95)): continue
            if any(pl.contains(Point(cx, cy)) for pl in PLAETZE): continue
            if auf_korridor(cx, cy, 4.0): continue
            kurs = math.atan2(ty, tx) if seite == 1 else math.atan2(-ty, -tx)
            out.append(dict(x=cx, y=cy, k=kurs, frei=frei, corso=CORSO.distance(a) < 1.0, s=sname(s)))
    return out
SLOTS = []
for s in D['strassen']:
    if s['c'] in FAHR: SLOTS += slots_fuer(s)
# Knotenabstand zu Kreuzungen (Graphknoten mit Grad >= 3)
grad = {}
for e in D['graph']['kanten']: grad[e['a']] = grad.get(e['a'], 0) + 1; grad[e['b']] = grad.get(e['b'], 0) + 1
kreuz = [Point(*D['graph']['knoten'][i]) for i, g in grad.items() if g >= 3]
kreuz_idx = STRtree(kreuz)
def nah_kreuzung(x, y, r=12): return any(kreuz[i].distance(Point(x, y)) < r for i in kreuz_idx.query(Point(x, y).buffer(r)))
SLOTS = [q for q in SLOTS if not nah_kreuzung(q['x'], q['y'])]
# Überlappung vermeiden: Mindestabstand 5,5 m zwischen Slots (in Reihenfolge)
gew = []
for q in SLOTS:
    if all(math.hypot(q['x'] - g['x'], q['y'] - g['y']) > 5.5 for g in gew[-60:]): gew.append(q)
SLOTS = gew
# ---------- B/C) POIs (OSM, nur Lage und Gattung) ----------
poi_autos, menschen, poi_info = [], [], []
PERS_ABST = 2.2
# V6.1 Korr. 13:49 (Selbsttest Alfred): Personen nie im Parkstreifen und nie so, dass der Roller sich zwischen Person, Parker und Wand festfährt [A]:
#  - Personen stehen in EINER Reihe dicht an der Wand (Mitte 1,45–1,6 m vor der Wand, Lücke zur Wand < 1,0 m, der Roller (1,2 m) passt nicht hinein),
#  - Nachbarn in der Reihe 2,5 m Mitte zu Mitte (Lücke 1,1 m < 1,2 m: kein Einfahren zwischen zwei Personen),
#  - Abstand Fußabdruck (0,7 m) zu jedem POI-Auto >= 4,5 m (Platz zum Wenden zwischen Person und Auto); Zufalls- und Gassenslots in diesem Abstand entfallen (kein Einklemmen zwischen Person und Auto).
PERS_LUFT = 4.5
def rect_luecke(cx, cy, k, x, y, hl=1.95, hb=0.85):
    c, s_ = math.cos(k), math.sin(k); dx, dy = x - cx, y - cy; u = dx * c + dy * s_; v = -dx * s_ + dy * c
    return math.hypot(max(0.0, abs(u) - hl), max(0.0, abs(v) - hb))
FUSS = unary_union([LineString(pts(s_['p'])) for s_ in D['strassen'] if s_['c'] in ('pedestrian', 'footway')])
def wand_glatt(x, y, r=3.2, tol=0.3):
    """Alle Hauskanten im Umkreis r liegen auf EINER Geraden (der Wand hinter der Person), Abweichung <= tol m [A]."""
    P = Point(x, y); C = P.buffer(r); punkte = []; naechst = None
    for i in baum_idx.query(C):
        g = GEB[i]
        if g.distance(P) > r: continue
        ring = LineString(g.exterior.coords); cut = ring.intersection(C)
        for part in getattr(cut, 'geoms', [cut]):
            if part.is_empty or part.length == 0: continue
            n = max(2, int(part.length / 0.25)); punkte += [part.interpolate(k / n, normalized=True) for k in range(n + 1)]
        cs = list(g.exterior.coords)
        for (ax, ay), (bx, by) in zip(cs, cs[1:]):
            d = LineString([(ax, ay), (bx, by)]).distance(P)
            if naechst is None or d < naechst[0]: naechst = (d, ax, ay, bx, by)
    if naechst is None: return True
    _, ax, ay, bx, by = naechst; lx, ly = bx - ax, by - ay; ll = math.hypot(lx, ly) or 1
    return all(abs((q.x - ax) * ly - (q.y - ay) * lx) / ll <= tol for q in punkte)
def nah_parkplatz(x, y, luft=PERS_LUFT):
    return any(rect_luecke(q['x'], q['y'], q['k'], x, y) - 0.7 < luft for q in SLOTS if abs(q['x'] - x) < 12 and abs(q['y'] - y) < 12)
# Personen stehen nie auf der Fahrbahn (Fahrstraßen und Gassen).
# V6.1 Korr. 17:55 (Alfred, Corso): vorher zählte nur der MITTELPUNKT (Abstand >= b/2). Die Figur ist aber 1,05 m breit (Radius, MENSCH_MASS 1,5)
# und die Straße wird mit Randstrich b + 0,8 m gezeichnet: Personen mit Mitte 0,02 m außerhalb b/2 standen sichtbar halb auf dem Asphalt.
# Jetzt: ganzer Fußabdruck außerhalb der gezeichneten Fahrbahn, Abstand Mitte → Mittellinie >= b/2 + 0,4 (Randstrich) + 1,05 (Figur) + 0,1 = b/2 + 1,55 [A]
PERS_FB_LUFT = 1.55
_FB = [(LineString(pts(s['p'])), s['b'] / 2) for s in D['strassen'] if s['c'] in FAHR]
_FB_IDX = STRtree([l for l, _ in _FB])
def auf_fahrbahn(x, y, luft=PERS_FB_LUFT):
    P = Point(x, y)
    return any(_FB[i][0].distance(P) < _FB[i][1] + luft for i in _FB_IDX.query(P.buffer(14)))
# V6.1 Korr. 17:55: OSM hat im Auszug keine Gehwege (kein sidewalk=*, kein footway=sidewalk). Personen stehen daher NUR auf OSM-Fußgängerflächen:
# Plätze (place/pedestrian-Flächen) oder an highway=pedestrian/footway (<= 2,0 m von der Mittellinie). Kein Gehweg wird erfunden [A].
def auf_fussflaeche(x, y):
    Pm = Point(x, y)
    return any(pl.contains(Pm) for pl in PLAETZE) or FUSS.distance(Pm) < 2.0
for q in ERG['poi']:
    x, y = p(q['lat'], q['lon'])
    if not im_kern(x, y): continue
    best = min(SLOTS, key=lambda s: math.hypot(s['x'] - x, s['y'] - y)) if SLOTS else None
    dd = math.hypot(best['x'] - x, best['y'] - y) if best else 1e9
    info = dict(id=q['id'], t=q['t'], c=[r1(x), r1(y)], auto=False, menschen=0)
    if best and dd < 18:
        poi_autos.append(dict(c=[r1(best['x']), r1(best['y'])], k=round(best['k'], 3), f=int(h('pf', q['id']) * 8))); info['auto'] = True; best['belegt'] = True
    poi_info.append(info)
# V6.1 Korr. 13:49: Menschen erst NACH allen POI-Autos setzen (vorher konnte ein späteres POI-Auto neben eine schon gesetzte Gruppe fallen)
for q, info in zip([q for q in ERG['poi'] if im_kern(*p(q['lat'], q['lon']))], poi_info):
    x, y = p(q['lat'], q['lon'])
    if q['t'] in ('bar', 'cafe', 'restaurant'):
        # V6.1: 2–4 Menschen auf dem Gehweg/Platz vor dem Lokal. Fußabdruck 0,7 m Radius (Schultern, Arme), Mindestabstand der Fußabdrücke 0,6 m
        # (Mittelpunkte >= 2,0 m), nie im Gebäudeumriss (>= 1,0 m Abstand zur Wand), nicht unter einem POI-Auto [A]
        cand = [s for s in D['strassen'] if s['c'] in FAHR + ('pedestrian', 'footway')]
        bl = min(cand, key=lambda s: LineString(pts(s['p'])).distance(Point(x, y)))
        L = LineString(pts(bl['p'])); a = L.interpolate(L.project(Point(x, y))); vx, vy = x - a.x, y - a.y; l = math.hypot(vx, vy) or 1; vx /= l; vy /= l
        wand = strahl(a.x, a.y, vx, vy, 14); tx, ty = -vy, vx
        n = 2 + int(h('m', q['id']) * 3); gew_m = 0
        if wand <= 14:
            kandidaten = []
            for ds in (1.45, 1.6):
                for k in range(-14, 15):
                    along = k * 0.5
                    kandidaten.append((abs(along) + ds * .3 + h('mp', q['id'], k, ds) * .2, a.x + vx * (wand - ds) + tx * along, a.y + vy * (wand - ds) + ty * along))
            kandidaten.sort()
            for _, mx, my in kandidaten:
                if gew_m >= n: break
                if in_geb(mx, my, 1.25) or not im_kern(mx, my, 4) or auf_fahrbahn(mx, my) or not auf_fussflaeche(mx, my): continue  # Korr. 17:55: nur auf OSM-Fußgängerfläche
                if strahl(mx, my, vx, vy, 3) > 1.7: continue  # Wand direkt dahinter (Lücke < 1,0 m)
                if any(not (1.0 <= strahl(mx + tx * o_, my + ty * o_, vx, vy, 4) <= 2.0) for o_ in (-2.5, -1.25, 1.25, 2.5)): continue  # Wand glatt (keine Nische, Ecke, Einfahrt neben der Person)
                if not wand_glatt(mx, my): continue  # keine Hausecke im Umkreis von 3,2 m außer der geraden Wand dahinter
                if any(math.hypot(mx - o['c'][0], my - o['c'][1]) < PERS_ABST for o in menschen): continue
                dmin = min([math.hypot(mx - o['c'][0], my - o['c'][1]) for o in menschen] + [99])
                if 2.6 < dmin < 5.0: continue  # entweder geschlossene Reihe (Lücke < 1,2 m) oder weit weg (Lücke > 3,6 m), nie eine Tasche dazwischen
                if any(rect_luecke(o['c'][0], o['c'][1], o['k'], mx, my) - 0.7 < PERS_LUFT for o in poi_autos): continue
                menschen.append(dict(c=[round(mx, 2), round(my, 2)], k=round(math.atan2(-vy, -vx) + (h('mk', q['id'], gew_m) - .5) * 1.4, 2), f=int(h('mf', q['id'], gew_m) * 6)))
                info['menschen'] += 1; gew_m += 1
        # V6.1 Korr. 13:49: reicht die Wandreihe nicht, frei stehende Gruppe auf einem Platz/in der Fußgängerzone vor dem Lokal [A]:
        # >= 2,6 m von jedem Haus und nur vor einer glatten Wand (Durchfahrt statt Tasche), nicht auf der Fahrbahn, nicht im Madrice-Korridor, >= 4,5 m Luft zu POI-Autos.
        if gew_m < 2:
            frei_k = []
            for gx in range(-14, 15):
                for gy in range(-14, 15):
                    mx, my = x + gx, y + gy; r_ = math.hypot(gx, gy)
                    if r_ < 3 or r_ > 14: continue
                    frei_k.append((r_ + h('mo', q['id'], gx, gy) * .3, mx, my))
            frei_k.sort()
            for _, mx, my in frei_k:
                if gew_m >= n: break
                Pm = Point(mx, my)
                if not (any(pl.contains(Pm) for pl in PLAETZE) or FUSS.distance(Pm) < 2.0): continue
                if in_geb(mx, my, 2.6) or not im_kern(mx, my, 4) or auf_fahrbahn(mx, my) or auf_korridor(mx, my, 6.0) or not wand_glatt(mx, my, 4.2): continue
                if any(rect_luecke(o['c'][0], o['c'][1], o['k'], mx, my) - 0.7 < PERS_LUFT for o in poi_autos): continue
                dmin = min([math.hypot(mx - o['c'][0], my - o['c'][1]) for o in menschen] + [99])
                if dmin < 2.4 or 2.6 < dmin < 5.0: continue
                if gew_m > 0 and dmin > 2.6: continue  # Gruppe bleibt geschlossen
                menschen.append(dict(c=[round(mx, 2), round(my, 2)], k=round(math.atan2(y - my, x - mx) + (h('mk', q['id'], gew_m) - .5) * 1.4, 2), f=int(h('mf', q['id'], gew_m) * 6)))
                info['menschen'] += 1; gew_m += 1
# V6.1 Korr. 16:16: Platzpersonen. Mit den Lokal-Gruppen allein blieben 7 Personen (V6: 23). Zusätzlich stehen einzelne Personen FREI auf Plätzen
# (OSM place/pedestrian-Flächen) und Fußgängerflächen [A]. Regeln: >= 2,6 m von jedem Haus (Roller 1,2 m passt mit >= 1,4 m Luft beidseitig vorbei),
# >= b/2 + 2,0 m von jeder Fahrstraßen-Mittellinie (nie Fahrbahn, nie Parkstreifen), >= 4,5 m Luft zu jedem möglichen Parkplatz und POI-Auto,
# >= 6 m vom Madrice-Korridor, >= 4 m vom Spielfeldrand, >= 3,8 m von jeder anderen Person (nie eine Tasche, Lücke > 3,0 m), nie auf einem Dach.
# Reihenfolge reihum je Platz, damit nicht ein Platz alles bekommt; höchstens 4 je Fläche. Alles deterministisch (h()).
ZIEL_PERSONEN = 24
def platz_ok(mx, my):
    if in_geb(mx, my, 2.6) or not im_kern(mx, my, 4) or auf_korridor(mx, my, 6.0): return False
    P = Point(mx, my)
    if any(_FB[i][0].distance(P) < _FB[i][1] + 2.0 for i in _FB_IDX.query(P.buffer(14))): return False
    if nah_parkplatz(mx, my): return False
    if any(rect_luecke(o['c'][0], o['c'][1], o['k'], mx, my) - 0.7 < PERS_LUFT for o in poi_autos): return False
    if any(math.hypot(mx - o['c'][0], my - o['c'][1]) < 3.8 for o in menschen): return False
    return True
flaechen_p = [(i, pl) for i, pl in enumerate(PLAETZE) if pl.area > 40 and any(im_kern(*pl.representative_point().coords[0]) for _ in (0,)) or (pl.area > 40 and pl.intersects(kern))]
PLATZ_ZAEHL = {}
kand_je = {}
for i, pl in flaechen_p:
    x0, y0, x1, y1 = pl.bounds; lst = []
    gx = x0
    while gx < x1:
        gy = y0
        while gy < y1:
            mx, my = gx + h('px', i, int(gx), int(gy)) * 1.0, gy + h('py', i, int(gx), int(gy)) * 1.0
            if pl.contains(Point(mx, my)): lst.append((h('po', i, int(gx), int(gy)), mx, my))
            gy += 2.0
        gx += 2.0
    lst.sort(); kand_je[i] = lst
runde = 0
while len(menschen) < ZIEL_PERSONEN and runde < 8:
    neu = 0
    for i, pl in flaechen_p:
        if len(menschen) >= ZIEL_PERSONEN: break
        if PLATZ_ZAEHL.get(i, 0) >= 4: continue
        while kand_je[i]:
            _, mx, my = kand_je[i].pop(0)
            if not platz_ok(mx, my): continue
            nx_, ny_ = pl.representative_point().coords[0]
            menschen.append(dict(c=[round(mx, 2), round(my, 2)], k=round(h('pk', i, int(mx), int(my)) * 6.283 - 3.1416, 2), f=int(h('pf2', i, int(mx), int(my)) * 6)))
            PLATZ_ZAEHL[i] = PLATZ_ZAEHL.get(i, 0) + 1; neu += 1; break
    runde += 1
    if not neu: break
print('Platzpersonen: %d auf %d Flächen (%s), Personen gesamt %d' % (sum(PLATZ_ZAEHL.values()), len(PLATZ_ZAEHL), dict(PLATZ_ZAEHL), len(menschen)))
# Slots für zufällige Autos (ohne die von POI-Autos belegten); Dichte je Straße [A]: Corso 1 je 25 m, sonst 1 je 140 m
slots_frei = [[r1(s['x']), r1(s['y']), round(s['k'], 3), 1 if s['corso'] else 0] for s in SLOTS if not s.get('belegt') and all(rect_luecke(s['x'], s['y'], s['k'], o['c'][0], o['c'][1]) - 0.7 >= PERS_LUFT for o in menschen)]
# ---------- V6.1 Korr. 13:49: Kollisionsumrisse an echten Durchgängen (tunnel=building_passage) [A] ----------
# Vorher schaltete das Spiel im Umkreis b/2 + 0,8 m um JEDE Durchgangslinie die Hauskollision ganz ab: Dächer neben dem Bogen und an den
# Eingängen waren befahrbar. Jetzt: Kollisionsumriss = Haus minus Röhre (genau die gezeichnete Bogenbreite b, flache Enden, 1,5 m über die
# Fassaden hinaus verlängert). Gezeichnete Dächer bleiben unverändert (Zeichnung nutzt weiter den OSM-Umriss).
def _roehre(s_):
    P_ = pts(s_['p']); (ax, ay), (bx, by) = P_[0], P_[1]; (cx, cy), (dx, dy) = P_[-2], P_[-1]
    l1 = math.hypot(bx - ax, by - ay) or 1; l2 = math.hypot(dx - cx, dy - cy) or 1
    P_ = [(ax - (bx - ax) / l1 * 1.5, ay - (by - ay) / l1 * 1.5)] + P_ + [(dx + (dx - cx) / l2 * 1.5, dy + (dy - cy) / l2 * 1.5)]
    return LineString(P_).buffer(s_['b'] / 2, cap_style=2, join_style=2)
ROEHREN = [(_roehre(s_), LineString(pts(s_['p'])).buffer(s_['b'] / 2, cap_style=2)) for s_ in D['strassen'] if s_.get('d')]
kgeb = []
for gi, g in enumerate(GEB):
    tr = [r_ for r_, kurz in ROEHREN if kurz.intersection(g).area > 0.5]  # nur Häuser, durch die der Durchgang selbst führt (Nachbarn bleiben voll)
    if not tr: continue
    rest = g.difference(unary_union(tr))
    teile = [q_ for q_ in getattr(rest, 'geoms', [rest]) if q_.geom_type == 'Polygon' and q_.area > 0.05]
    kgeb.append([gi, [[round(v_, 2) for xy in list(q_.exterior.coords)[:-1] for v_ in xy] for q_ in teile]])
# ---------- Verkehrsnetz: Kanten im Kern mit freier Breite >= 4,8 m [A] (keine Gassen) ----------
kanten_ok = []
for i, e in enumerate(D['graph']['kanten']):
    P = pts(e['p']); L = LineString(P)
    if e['w'] < 5 or L.length < 1: kanten_ok.append(0); continue
    ok = all(im_kern(*P[0]) for _ in [0]) and im_kern(*P[-1]) and kern.contains(L)
    if ok:
        for k in range(0, int(L.length // 4) + 1):
            a = L.interpolate(k * 4); b = L.interpolate(min(L.length, k * 4 + 1)); tx, ty = b.x - a.x, b.y - a.y; l = math.hypot(tx, ty) or 1
            nx, ny = -ty / l, tx / l
            if min(strahl(a.x, a.y, nx, ny, 6), 6) + min(strahl(a.x, a.y, -nx, -ny, 6), 6) < 4.8: ok = False; break
    if ok:  # V5b: Fahrspur samt Fahrzeugbreite (Versatz bis 1,75 m + halbe Breite 0,85 m = 2,6 m) darf nirgends in ein Haus ragen, Prüfung alle 1 m
        for k in range(0, int(L.length) + 1):
            a = L.interpolate(min(L.length, k)); b = L.interpolate(min(L.length, k + 0.5)); c0 = L.interpolate(max(0, k - 0.5)); tx, ty = b.x - c0.x, b.y - c0.y; l = math.hypot(tx, ty) or 1
            nx, ny = -ty / l, tx / l
            if any(in_geb(a.x + nx * d, a.y + ny * d) for d in (2.6, -2.6, 1.3, -1.3)): ok = False; break
    kanten_ok.append((2 if CORSO.distance(L.interpolate(.5, normalized=True)) < 1 else 1) if ok else 0)

# ---------- V5b [T] t946u: Gassenparker (Pacman-Prinzip) und Erreichbarkeitsziele ----------
# Ein Auto (3,9 x 1,7 m) mittig in einer Gasse mit freier Breite W <= 3,9 m lässt je Seite < 1,1 m: der Roller (Kollisionsradius 0,6 m,
# also 1,2 m breit) kommt nicht vorbei -> die Gasse ist gesperrt. Kandidaten alle 5 m auf Kanten des OSM-Straßengraphs [A].
AUTO_L, AUTO_B, ROLLER_R = 3.9, 1.7, 0.6
KN, KA = D['graph']['knoten'], D['graph']['kanten']
KL = [LineString(pts(e['p'])) for e in KA]
STRL = [(LineString(pts(t['p'])), t) for t in D['strassen']]; strl_idx = STRtree([l for l, _ in STRL])
def klasse_bei(pt):
    best = None
    for i in strl_idx.query(pt.buffer(3)):
        d = STRL[i][0].distance(pt)
        if best is None or d < best[0]: best = (d, STRL[i][1]['c'], STRL[i][1].get('d', 0))
    return best
kante_im_kern = [1 if (KL[i].length > 0 and kern.contains(KL[i])) else 0 for i in range(len(KA))]
gassen_slots = []
for ei, e in enumerate(KA):
    L = KL[ei]
    if not kante_im_kern[ei] or L.length < 12: continue
    for k in range(1, int(L.length // 5)):
        d = k * 5.0
        if d < 5 or L.length - d < 5: continue
        a = L.interpolate(d); b = L.interpolate(min(L.length, d + 1)); c0 = L.interpolate(max(0, d - 1))
        tx, ty = b.x - c0.x, b.y - c0.y; l = math.hypot(tx, ty) or 1; tx /= l; ty /= l; nx, ny = -ty, tx
        kb = klasse_bei(a)
        if not kb or kb[0] > 1.5 or kb[1] not in FAHR or kb[2]: continue
        if not im_kern(a.x, a.y, 8) or in_geb(a.x, a.y) or nah_kreuzung(a.x, a.y, 9): continue
        if any(pl.distance(a) < 2 for pl in PLAETZE): continue
        if math.hypot(a.x - D['start'][0], a.y - D['start'][1]) < 25: continue
        if auf_korridor(a.x, a.y, 5.0): continue
        r_, l_ = strahl(a.x, a.y, nx, ny, 6), strahl(a.x, a.y, -nx, -ny, 6); W = r_ + l_
        if not (AUTO_B + 0.5 <= W <= 3.9): continue
        cx, cy = a.x + nx * (r_ - l_) / 2, a.y + ny * (r_ - l_) / 2
        ok = True
        for ex in (-AUTO_L / 2, -1.0, 0, 1.0, AUTO_L / 2):
            px, py = cx + tx * ex, cy + ty * ex
            if in_geb(px, py) or strahl(px, py, nx, ny, 3) < AUTO_B / 2 + 0.1 or strahl(px, py, -nx, -ny, 3) < AUTO_B / 2 + 0.1: ok = False; break
        if not ok: continue
        if any(math.hypot(g[0] - cx, g[1] - cy) < 10 for g in gassen_slots): continue
        if any(rect_luecke(cx, cy, math.atan2(ty, tx), o['c'][0], o['c'][1]) - 0.7 < PERS_LUFT for o in menschen): continue
        gassen_slots.append([r1(cx), r1(cy), round(math.atan2(ty, tx), 3), ei, round(W, 1)])
# Ziele, die nach jedem Neustart erreichbar bleiben müssen [A]: Start (Strada Comunale Delfino), Orte (Werkstatt), Bars/Geschäfte (POI), Plätze
def naechster_knoten(x, y):
    best = None
    for i, e in enumerate(KA):
        if not kante_im_kern[i]: continue
        for kn in (e['a'], e['b']):
            dd = math.hypot(KN[kn][0] - x, KN[kn][1] - y)
            if best is None or dd < best[0]: best = (dd, kn)
    return best
nachb = {}
for i, e in enumerate(KA):
    if kante_im_kern[i]: nachb.setdefault(e['a'], []).append((e['b'], i)); nachb.setdefault(e['b'], []).append((e['a'], i))
def erreichbar(start, gesperrt=frozenset()):
    seen = {start}; st = [start]
    while st:
        u = st.pop()
        for v, i in nachb.get(u, []):
            if i in gesperrt or v in seen: continue
            seen.add(v); st.append(v)
    return seen
orte_v6 = []
for bid, typ, schild in ((1076569179, 'polizei', 'Polizia Municipale'), (1077907525, 'werkstatt', 'Werkstatt')):
    b = next((g for g in D['gebaeude'] if g.get('i')==bid), None)
    if not b: continue
    g = Polygon(pts(b['p'])); c = g.representative_point()
    orte_v6.append(dict(t=typ, schild=schild, geb=bid, c=[r1(c.x), r1(c.y)]))
zroh = [('Start Strada Comunale Delfino', D['start'])] + [('Ort ' + o['t'], o['c']) for o in D['orte']] + \
       [('Ort ' + o['t'] + ' ' + str(o['geb']), o['c']) for o in orte_v6] + \
       [('POI ' + q['t'] + ' ' + str(q['id']), q['c']) for q in poi_info] + \
       [('Platz ' + str(i), list(pl.representative_point().coords[0])) for i, pl in enumerate(PLAETZE) if im_kern(*pl.representative_point().coords[0])]
startknoten = naechster_knoten(*D['start'])[1]; basis = erreichbar(startknoten)
ziele = []
for name, c in zroh:
    dd, kn = naechster_knoten(*c)
    ziele.append(dict(n=name, c=[r1(c[0]), r1(c[1])], k=kn, d=round(dd, 1), basis=kn in basis))
# ---------- Vegetation ----------
# OSM-Bäume (natural=tree, OSM-API 28.11.) an echter Lage; generierte Büsche/Bäume auf freien Flächen im Kern (fester Seed) [A];
# außerhalb des Kerns zeichnet das Spiel Weinreben und Olivenhaine prozedural [T t944u „alles Wein oder Oliven“], generiert.
STR_LINIEN = [(LineString(pts(s['p'])), s['b']) for s in D['strassen']]
str_idx = STRtree([l for l, _ in STR_LINIEN])
def auf_weg(x, y, rand):
    pt = Point(x, y)
    for i in str_idx.query(pt.buffer(12)):
        l, b = STR_LINIEN[i]
        if l.distance(pt) < b / 2 + rand: return True
    return any(pl.distance(pt) < rand for pl in PLAETZE)
ROLLER_PUFFER = 0.6
def freiraum(x, y):
    """V6.1: größter Kronenradius, der die Straßenfläche (halbe Breite) plus Rollerpuffer 0,6 m nicht berührt (alle Straßenklassen)."""
    pt = Point(x, y); m = 99.0
    for i in str_idx.query(pt.buffer(14)):
        l, b = STR_LINIEN[i]; m = min(m, l.distance(pt) - b / 2 - ROLLER_PUFFER)
    return m
osm_baeume = []; ausgeblendet = []; OSM_MIN_KRONE = 1.2
for q in ERG['baeume']:
    x, y = p(q['lat'], q['lon'])
    if 0 <= x <= M['breite'] and 0 <= y <= M['hoehe']:
        fr = freiraum(x, y); r0 = 3.0 + 0.0  # Kronenradius im Spiel: 3,0 + hash*1,4 (spiel.js); hier nur die Obergrenze rm
        if fr - 0.3 < OSM_MIN_KRONE: ausgeblendet.append(dict(id=q['id'], c=[r1(x), r1(y)], frei=round(fr, 2), grund='Baumstamm in Straßenfläche + Rollerpuffer')); continue
        osm_baeume.append(dict(c=[r1(x), r1(y)], id=q['id'], kern=im_kern(x, y), rm=round(min(fr - 0.3, 9.0), 2)))
gen = []
minx, miny, maxx, maxy = kern.bounds; RAST = 7.0
for gx in range(int(minx // RAST), int(maxx // RAST) + 1):
    for gy in range(int(miny // RAST), int(maxy // RAST) + 1):
        u1, u2, u3 = h('v', gx, gy), h('vx', gx, gy), h('vy', gx, gy)
        x, y = (gx + u2) * RAST, (gy + u3) * RAST
        if not im_kern(x, y) or in_geb(x, y, 1.6) or auf_weg(x, y, 1.6): continue
        gr = 1.0 + h('vg', gx, gy) * (1.2 if u1 < .55 else 2.2)
        if freiraum(x, y) < gr + 0.3: continue   # V6.1: Krone nie über Straßenfläche + Rollerpuffer
        if any(math.hypot(b['c'][0] - x, b['c'][1] - y) < 4 for b in osm_baeume): continue
        typ = 'busch' if u1 < .55 else 'olive' if u1 < .75 else 'pinie' if u1 < .83 else 'feige' if u1 < .93 else 'zitrus'
        gr = 1.0 + h('vg', gx, gy) * (1.2 if typ == 'busch' else 2.2)
        gen.append(dict(c=[r1(x), r1(y)], t=typ, r=round(gr, 1)))
# ---------- Dachszenen (Easter Eggs) auf grauen Flachdächern [A] ----------
SZENEN = ['liege', 'grill', 'party', 'waesche', 'tauben', 'nonna', 'tomaten', 'katze']
kand = []
for b in D['gebaeude']:
    for j, q in enumerate(b.get('d', [])):
        if q['t'] != 2: continue
        g = Polygon(pts(q['p']))
        if g.area < 30 or not im_kern(g.centroid.x, g.centroid.y): continue
        kand.append((h('dach', b['i'], j), b['i'], j, g, q['r']))
kand.sort()
dach = []; zaehl = {s: 0 for s in SZENEN}; ANZ = 4  # je Szene 4 Dächer, Abstand >= 60 m zwischen gleichen Szenen
for u0, bid, j, g, rr in kand:
    s = SZENEN[int(u0 * 1e6) % len(SZENEN)]
    if zaehl[s] >= ANZ: 
        s = min(zaehl, key=lambda k: zaehl[k])
        if zaehl[s] >= ANZ: break
    c = g.representative_point()
    if any(math.hypot(d['c'][0] - c.x, d['c'][1] - c.y) < (60 if d['s'] == s else 25) for d in dach): continue
    from shapely import maximum_inscribed_circle
    mic = maximum_inscribed_circle(g); cc = mic.coords[0]; rin = mic.length
    c = Point(cc[0], cc[1])
    if any(math.hypot(d['c'][0] - c.x, d['c'][1] - c.y) < (60 if d['s'] == s else 25) for d in dach): continue
    groesse = min(4.0, math.sqrt(g.area) * .45, (rin - 0.35) / 1.1)   # V6.1: Szene (Ausdehnung bis 1,05·g) liegt ganz im Dach, 0,35 m Abstand zum Rand
    if groesse < 2.2: continue
    dach.append(dict(s=s, c=[r1(c.x), r1(c.y)], r=rr, g=round(groesse, 1), geb=bid, j=j)); zaehl[s] += 1
out = dict(meta=dict(stand='V6.1', quellen='OSM-Auszug 2026-10-27 (Gebäude, Straßen, Plätze); OSM-API-Abruf 2026-11-28 (Lage und Gattung von Bars/Cafés/Restaurants/Geschäften, natural=tree). © OpenStreetMap-Mitwirkende, ODbL 1.0',
                     kern='Stadtkern [A]: OSM-Gebäude +30 m, größte Fläche, -18 m, ohne Löcher, vereinfacht 4 m' + '; + 25-m-Korridor um die Strada Comunale Delfino (Startstraße B1)',
                     dichte='Zufallsparker [A]: Corso und Viale Antonio Gramsci 1 je 25 m, sonst 1 je 140 m. Keine Parker auf dem Korridor Delfino–Madrice/Accursio–Piazza Duomo–Via Belvedere–Piazza Baldi [T t953u]. Gassenparker nur abseits dieses Korridors und nur wenn alle Ziele erreichbar bleiben',
                     vegetation='OSM natural=tree an echter Lage; übrige Vegetation generiert (Seed fest); Umland Wein/Oliven generiert nach [T] t944u; kein Luftbild'),
           kern=[r1(v) for xy in list(kern.exterior.coords)[:-1] for v in xy], kern_flaeche=round(kern.area), start_im_kern=start_im_kern,
           kgeb=kgeb, slots=slots_frei, gassen_slots=gassen_slots, orte=orte_v6, kante_im_kern=kante_im_kern, ziele=ziele, startknoten=startknoten, auto_mass=[AUTO_L, AUTO_B], poi_autos=poi_autos, menschen=menschen, pois=poi_info, verkehr=kanten_ok,
           baeume_osm=osm_baeume, baeume_gen=gen, dachszenen=dach, osm_baeume_ausgeblendet=ausgeblendet, kern_erweitert_kanten=gekappt_kanten, kern_erweitert_stuecke=gekappt, rand_variante=VARIANTE, rand_luecken=rand_luecken_K, rand_sperren=rand_sperren)
open(os.path.join(HIER, '..', 'daten', 'sambuca_v61.js' if VARIANTE == 'K' else 'sambuca_v61s.js'), 'w').write('window.SAMBUCA_V61=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
print('Gassenslots %d auf %d Kanten | Ziele %d, davon im Grundnetz erreichbar %d' % (len(gassen_slots), len(set(g[3] for g in gassen_slots)), len(ziele), sum(z['basis'] for z in ziele)))
print('Kern %.0f m² (%d Punkte), Start im Kern %s | Slots %d (Corso %d) | POI %d im Kern, POI-Autos %d, Menschen %d | Verkehrskanten %d (Corso %d) von %d | OSM-Bäume %d (im Kern %d), generiert %d | Dachszenen %d %s' % (
    kern.area, len(kern.exterior.coords), start_im_kern, len(slots_frei), sum(s[3] for s in slots_frei), len(poi_info), len(poi_autos), len(menschen),
    sum(1 for k in kanten_ok if k), sum(1 for k in kanten_ok if k == 2), len(kanten_ok), len(osm_baeume), sum(1 for b in osm_baeume if b['kern']), len(gen), len(dach), zaehl))
