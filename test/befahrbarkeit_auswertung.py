#!/usr/bin/env python3
"""Auswertung befahrbarkeit_roh.json -> Liste der blockierten Stellen (Weg-ID, Name, Koordinate, Ursache), getrennt nach
Fehler / gewollte Gassensperre (Pacman, t946u) / Spielfeldrand-Sackgasse (gewollt). Aufruf: auswertung.py <Ordner mit befahrbarkeit_roh.json>"""
import json, sys, os, collections, math
from shapely.geometry import LineString
HIER = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(HIER, '..')
ORD = sys.argv[1]
datei = sys.argv[2] if len(sys.argv) > 2 else 'sambuca_v6.js'
lade = lambda f: (lambda t: json.loads(t[t.index('=') + 1:t.rstrip().rindex(';')]))(open(os.path.join(V, 'daten', f)).read())
D = lade('sambuca.js'); M = D['meta']; namen = D['namen']
R = json.load(open(os.path.join(ORD, 'befahrbarkeit_roh.json')))
osm = json.load(open(os.path.join(V, 'werkzeuge', 'osm_auszug_2026-10-27.json')))
xy = lambda lat, lon: ((lon - M['lon0']) * M['mlon'] - M['x0'], -(lat - M['lat0']) * M['mlat'] - M['y0'])
ways = [(e['id'], e['tags'].get('name', ''), e['tags']['highway'], LineString([xy(g['lat'], g['lon']) for g in e['geometry']])) for e in osm['elements'] if e['type'] == 'way' and 'highway' in e.get('tags', {}) and 'geometry' in e]
K = D['graph']['kanten']; geo = {g['ei']: g for g in R['geo']}
wid = {}
for ei, g in geo.items():
    e = K[ei]; ln = LineString(list(zip(e['p'][0::2], e['p'][1::2]))); n = max(2, int(ln.length) + 1); pts = [ln.interpolate(t / (n - 1), normalized=True) for t in range(n)]
    best = None
    for w in ways:
        f = sum(1 for q in pts if w[3].distance(q) < 1.5) / n
        if f > .6 and (best is None or f > best[0]): best = (f, w)
    wid[ei] = (best[1][0], best[1][1], best[1][2]) if best else (0, '', '')
def lonlat(x, y): return (M['lat0'] - (y + M['y0']) / M['mlat'], (x + M['x0']) / M['mlon'] + M['lon0'])
NSEED = len(R['seeds'])
ur_name = {'geb_ende': 'Straßenende an Hausmauer (Sackgasse, gewollt)', 'rand_sackgasse': 'Spielfeldrand am Straßenende (gewollt)', 'rand_trennt': 'Spielfeldrand trennt die Straße (Fehler)', 'rand': 'Spielfeldrand (Wand)', 'geb': 'Gebäude', 'mensch': 'Mensch', 'fest': 'festes Auto (POI)', 'gasse': 'Gassenparker (Pacman, erlaubt)', 'zufall': 'Zufallsparker'}
agg = {}
for s in R['seeds']:
    for ei, i0, i1, c in s['stuecke']:
        g = geo[ei]; n = g['n']; ur = max(c, key=c.get)
        # statische Ursachen haben Vorrang vor Parkern innerhalb eines Stücks
        for pr in ('rand', 'geb', 'mensch', 'fest', 'gasse', 'zufall'):
            if pr in c: ur = pr; break
        typ = ur
        r0 = g['r0']
        if ur == 'rand': typ = 'rand_sackgasse' if (i0 == 0 or i1 == n - 1 or set(r0[i1:]) == {'1'} or set(r0[:i0 + 1]) == {'1'}) else 'rand_trennt'
        if ur == 'geb': typ = 'geb_ende' if (i0 == 0 or i1 == n - 1) else 'geb'
        mid = (i0 + i1) // 2; key = (ei, typ, mid // 10)
        a = agg.setdefault(key, dict(ei=ei, typ=typ, seeds=0, i0=i0, i1=i1, laenge=0)); a['seeds'] += 1; a['i0'] = min(a['i0'], i0); a['i1'] = max(a['i1'], i1)
stellen = []
for (ei, typ, _), a in agg.items():
    g = geo[ei]; i0, i1 = a['i0'], a['i1']; mid = (i0 + i1) // 2; x, y = g['pt'][mid]; la, lo = lonlat(x, y)
    w = wid[ei]
    stellen.append(dict(kante=ei, weg_id=w[0], name=w[1] or '(ohne Namen)', klasse=w[2], x=x, y=y, lat=round(la, 7), lon=round(lo, 7), von_m=i0, bis_m=i1 + 1, laenge_m=i1 - i0 + 1, ursache=typ, seeds_betroffen=a['seeds'], breite_m=g['w']))
VAR = lade(datei).get('rand_variante', '')   # K: Kern bleibt, abgeschnittene Straßen enden am Rand (gewollt, Wenden getestet in rand_wenden_v61.js)
kat = lambda s: 'randende_K' if (s['ursache'] == 'rand_trennt' and VAR == 'K') else 'gewollt_gasse' if s['ursache'] == 'gasse' else 'gewollt_rand' if s['ursache'] == 'rand_sackgasse' else 'gewollt_ende_haus' if s['ursache'] == 'geb_ende' else 'fehler'
for s in stellen: s['kategorie'] = kat(s)
stellen.sort(key=lambda s: (s['kategorie'], -s['seeds_betroffen'], s['weg_id']))
# Vegetation / Szene / Deko
veg = []
for v in R['vegetation']:
    g = geo[v['ei']]; mid = (v['i0'] + v['i1']) // 2; x, y = g['pt'][mid]; la, lo = lonlat(x, y); w = wid[v['ei']]
    veg.append(dict(kante=v['ei'], weg_id=w[0], name=w[1] or '(ohne Namen)', klasse=w[2], x=x, y=y, lat=round(la, 7), lon=round(lo, 7), von_m=v['i0'], bis_m=v['i1'] + 1, laenge_m=v['i1'] - v['i0'] + 1, arten=v['arten'], alle_spuren_bedeckt_m=v['alleSpuren'], breite_m=g['w']))
veg.sort(key=lambda s: -s['alle_spuren_bedeckt_m'])
kor_namen = {'Via Accursio Miraglia', 'Strada Comunale Madrice', 'Piazza Duomo', 'Via Belvedere', 'Piazza Baldi Centellis'}
fehler = [s for s in stellen if s['kategorie'] == 'fehler']
zus = dict(basis=R['basis'], seeds=NSEED, kanten_im_feld=R['stat']['inFeld'], laenge_im_feld_m=R['stat']['laenge'], stichpunkte=R['stat']['samples'], spuren=5,
           konsistenz_echte_kollision=R['kons'], seitenfehler=R['fehler'],
           fehler_stellen=len(fehler), fehler_stellen_nach_ursache=dict(collections.Counter(s['ursache'] for s in fehler)),
           randende_K_stellen=len([s for s in stellen if s['kategorie'] == 'randende_K']), variante=VAR,
           gewollt_gasse_stellen=len([s for s in stellen if s['kategorie'] == 'gewollt_gasse']),
           gewollt_ende_haus_stellen=len([s for s in stellen if s['kategorie'] == 'gewollt_ende_haus']),
           gewollt_rand_sackgasse_stellen=len([s for s in stellen if s['kategorie'] == 'gewollt_rand']),
           vegetation_stuecke=len(veg), vegetation_stuecke_alle_spuren=len([v for v in veg if v['alle_spuren_bedeckt_m']]), vegetation_meter=sum(v['laenge_m'] for v in veg),
           vegetation_arten=dict(collections.Counter(a for v in veg for a in v['arten'])))
# Korridor Delfino -> Piazza Baldi: Kanten mit den Korridornamen
kor_kanten = sorted({ei for ei, w in wid.items() if w[1] in kor_namen})
kor_probleme = [s for s in stellen if s['kante'] in kor_kanten and s['kategorie'] != 'gewollt_gasse']
kor_gasse = [s for s in stellen if s['kante'] in kor_kanten and s['kategorie'] == 'gewollt_gasse']
kor_veg = [v for v in veg if v['kante'] in kor_kanten]
# Delfino-Startstück: Kante der Startstraße
zus['korridor'] = dict(kanten=kor_kanten, namen=sorted(kor_namen), sperren_gesamt=len(kor_probleme), sperren_gassenparker=len(kor_gasse), stellen=kor_probleme, vegetation_stuecke=len(kor_veg), vegetation_meter=sum(v['laenge_m'] for v in kor_veg), laenge_m=round(sum(geo[ei]['L'] for ei in kor_kanten)))
json.dump(dict(zusammenfassung=zus, stellen=stellen, vegetation=veg), open(os.path.join(ORD, 'blockierte_stellen.json'), 'w'), ensure_ascii=False, indent=1)
# CSV
import csv
with open(os.path.join(ORD, 'blockierte_stellen.csv'), 'w', newline='') as f:
    w = csv.writer(f, delimiter=';'); w.writerow(['kategorie', 'weg_id', 'name', 'klasse', 'kante', 'x', 'y', 'lat', 'lon', 'von_m', 'bis_m', 'laenge_m', 'breite_m', 'ursache', 'seeds_betroffen_von_%d' % NSEED])
    for s in stellen: w.writerow([s['kategorie'], s['weg_id'], s['name'], s['klasse'], s['kante'], s['x'], s['y'], s['lat'], s['lon'], s['von_m'], s['bis_m'], s['laenge_m'], s['breite_m'], ur_name.get(s['ursache'], s['ursache']), s['seeds_betroffen']])
with open(os.path.join(ORD, 'vegetation_auf_fahrflaeche.csv'), 'w', newline='') as f:
    w = csv.writer(f, delimiter=';'); w.writerow(['weg_id', 'name', 'klasse', 'kante', 'x', 'y', 'lat', 'lon', 'von_m', 'bis_m', 'laenge_m', 'breite_m', 'arten', 'alle_spuren_bedeckt_m'])
    for v in veg: w.writerow([v['weg_id'], v['name'], v['klasse'], v['kante'], v['x'], v['y'], v['lat'], v['lon'], v['von_m'], v['bis_m'], v['laenge_m'], v['breite_m'], json.dumps(v['arten'], ensure_ascii=False), v['alle_spuren_bedeckt_m']])
print(json.dumps({k: v for k, v in zus.items() if k != 'korridor'}, ensure_ascii=False, indent=1))
print('KORRIDOR', json.dumps({k: v for k, v in zus['korridor'].items() if k != 'stellen'}, ensure_ascii=False), )
for s in zus['korridor']['stellen']: print('  Korridor-Sperre:', s)
print('--- Fehler-Stellen (Top 15)')
for s in fehler[:15]: print(' ', s['kategorie'], s['weg_id'], s['name'], (s['x'], s['y']), s['laenge_m'], 'm', s['ursache'], s['seeds_betroffen'], 'Seeds')
