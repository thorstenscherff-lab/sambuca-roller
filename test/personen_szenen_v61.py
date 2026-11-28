#!/usr/bin/env python3
"""B/G: automatische Prüfung der Personen und Dachszenen aus den Daten. Aufruf: personen_szenen_v61.py <daten.js> <Ausgabe.json>
B: Mindestabstand der Mittelpunkte, Überlappung der gezeichneten Fußabdrücke (r=1,05 m), Personen in Gebäudeumrissen, Abstand zur Wand.
G: Szene (Ausdehnung 1,1·g) vollständig im Dachteil-Polygon mit Abstand zum Rand."""
import json, sys, math, itertools
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(f).read())
D = lade(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'daten', 'sambuca.js')); V = lade(sys.argv[1])
pts = lambda f: list(zip(f[0::2], f[1::2]))
GEB = [Polygon(pts(b['p'])).buffer(0) for b in D['gebaeude']]; idx = STRtree(GEB)
RF = 1.05 if 'stand' in V['meta'] and 'V6.1' in V['meta']['stand'] else 0.7   # Fußabdruck der gezeichneten Figur je Version
M = V['menschen']; res = {'personen': len(M), 'fussabdruck_r_m': RF}
dm = [(math.hypot(a['c'][0] - b['c'][0], a['c'][1] - b['c'][1]), i, j) for (i, a), (j, b) in itertools.combinations(enumerate(M), 2)]
dm.sort(); res['min_abstand_mittelpunkte_m'] = round(dm[0][0], 2) if dm else None
res['paare_fussabdruck_ueberlappt'] = sum(1 for d, i, j in dm if d < 2 * RF)
res['paare_luecke_unter_0_6m'] = sum(1 for d, i, j in dm if d - 2 * RF < 0.6)
inn = 0; nah = 0; wand_min = 99
for m in M:
    pt = Point(*m['c'])
    for i in idx.query(pt.buffer(4)):
        d = GEB[i].distance(pt); wand_min = min(wand_min, d)
        if GEB[i].contains(pt): inn += 1
        if d < RF: nah += 1
res['personen_im_gebaeudeumriss'] = inn; res['personen_fussabdruck_ragt_in_gebaeude'] = nah; res['min_abstand_zur_wand_m'] = round(wand_min, 2)
S = V['dachszenen']; res['szenen'] = len(S); aus = []; mins = 99
for d in S:
    g = d['g']; rad = 1.1 * g
    b = next((b for b in D['gebaeude'] if b['i'] == d['geb']), None)
    teil = None
    if b and 'j' in d and d['j'] < len(b.get('d', [])): teil = Polygon(pts(b['d'][d['j']]['p'])).buffer(0)
    elif b: teil = Polygon(pts(b['p'])).buffer(0)
    if teil is None: aus.append(d); continue
    rand = teil.exterior.distance(Point(*d['c'])) - rad if teil.contains(Point(*d['c'])) else -99
    mins = min(mins, rand)
    if rand < 0: aus.append(dict(s=d['s'], c=d['c'], g=g, rand_m=round(rand, 2)))
res['szenen_ausserhalb_dachteil'] = len(aus); res['szenen_abstand_zum_rand_min_m'] = round(mins, 2); res['szenen_details_ausserhalb'] = aus
res['szenen_groesse_g_min'] = min(d['g'] for d in S); res['szenen_ausdehnung_durchmesser_min_m'] = round(2.2 * min(d['g'] for d in S), 1)
json.dump(res, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1); print(json.dumps(res, ensure_ascii=False))
