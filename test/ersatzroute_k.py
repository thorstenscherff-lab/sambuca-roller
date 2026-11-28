"""V6.1: Ersatzroute innerhalb des Kerns (Variante K) für den Weg Delfino → Via Accursio Miraglia → Strada Comunale Madrice → Piazza Duomo [T t953u].
Dijkstra über den Straßengraph (Kantenlänge = Mittellinie). Variante K: nur Kanten, die ganz im Kern liegen (kante_im_kern). Vergleich: alle Kanten (OSM-Weg ohne Feldrand)."""
import json, heapq, sys
from shapely.geometry import LineString, Point
lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(f).read())
pts = lambda f: list(zip(f[0::2], f[1::2]))
D = lade('../daten/sambuca.js'); K = lade('../daten/sambuca_v61.js'); S = lade('../daten/sambuca_v61s.js'); M = D['meta']
o = json.load(open('osm_auszug_2026-10-27.json'))
xy = lambda la, lo: ((lo - M['lon0']) * M['mlon'] - M['x0'], -(la - M['lat0']) * M['mlat'] - M['y0'])
ways = [(e['id'], e['tags'].get('name', ''), LineString([xy(g['lat'], g['lon']) for g in e['geometry']])) for e in o['elements'] if e['type'] == 'way' and 'highway' in e.get('tags', {}) and 'geometry' in e]
G = D['graph']; KA = G['kanten']; KN = G['knoten']
def wid(e):
    L = LineString(pts(e['p'])); n = max(2, int(L.length) + 1); P = [L.interpolate(t / (n - 1), normalized=True) for t in range(n)]; best = None
    for i, nm, w in ways:
        f = sum(1 for q in P if w.distance(q) < 1.5) / n
        if f > .6 and (best is None or f > best[0]): best = (f, i, nm)
    return best[1:] if best else (None, '')
def dijk(erlaubt, quelle):
    dist = {quelle: 0}; vor = {}; h = [(0, quelle)]
    nb = {}
    for i, e in enumerate(KA):
        if erlaubt(i): nb.setdefault(e['a'], []).append((e['b'], i)); nb.setdefault(e['b'], []).append((e['a'], i))
    while h:
        d, u = heapq.heappop(h)
        if d > dist.get(u, 1e18): continue
        for v, i in nb.get(u, []):
            L = LineString(pts(KA[i]['p'])).length; nd = d + L
            if nd < dist.get(v, 1e18): dist[v] = nd; vor[v] = (u, i); heapq.heappush(h, (nd, v))
    return dist, vor
def pfad(vor, z):
    out = []
    while z in vor: u, i = vor[z]; out.append(i); z = u
    return out[::-1]
def knoten_nahe(x, y): return min(range(len(KN)), key=lambda i: (KN[i][0] - x) ** 2 + (KN[i][1] - y) ** 2) if isinstance(KN[0], list) else min(range(len(KN)), key=lambda i: (KN[i]['x'] - x) ** 2 + (KN[i]['y'] - y) ** 2)
# Ziel Piazza Duomo und Madrice-Kante
def mitte(name):
    for s in D['strassen'] + D['flaechen']:
        if s.get('n', -1) >= 0 and D['namen'][s['n']] == name: P = pts(s['p']); return (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P))
ziel = {n: knoten_nahe(*mitte(n)) for n in ['Piazza Duomo', 'Piazza Baldi Centellis']}
q = K['startknoten']
res = {}
mad = [i for i, e in enumerate(KA) if wid(e)[0] == 239029184]
for name, z in ziel.items():
    for var, erl in [('alle Kanten (OSM, ohne Feldrand)', lambda i: True), ('Variante K (nur Kanten ganz im Kern)', lambda i: K['kante_im_kern'][i]), ('Variante S (nur Kanten ganz im Kern S)', lambda i: S['kante_im_kern'][i])]:
        d, vor = dijk(erl, q)
        if z not in d: res[(name, var)] = None; continue
        P = pfad(vor, z); ids = []
        for i in P:
            w = wid(KA[i]); L = round(LineString(pts(KA[i]['p'])).length)
            if ids and ids[-1][0] == w[0]: ids[-1][2] += L
            else: ids.append([w[0], w[1], L])
        res[(name, var)] = dict(laenge_m=round(d[z]), mit_madrice=any(i in mad for i in P), kanten=P, wege=ids)
for (n, v), r in res.items(): print(n, '|', v, '|', json.dumps(r, ensure_ascii=False))
json.dump({f'{n} | {v}': r for (n, v), r in res.items()}, open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/ersatzroute.json', 'w'), ensure_ascii=False, indent=1)
print('Madrice-Kanten', mad)
