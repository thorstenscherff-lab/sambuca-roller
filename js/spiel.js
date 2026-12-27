/* Sambuca Roller, Version 7.18. Eigener Code, keine Fremdbibliothek.
   Karte: © OpenStreetMap-Mitwirkende, ODbL (daten/sambuca.js, erzeugt mit werkzeuge/baue_daten.py). */
'use strict';
(function () {
const tr=window.SR.t;
// In der Online-Fassung gelten immer reguläre Startbedingungen.
const optionsQuery=Scores.enabled?'':location.search;
[tr('Himmelblau','Sky blue','Azzurro'),tr('Rot','Red','Rosso'),tr('Mint','Mint','Menta'),tr('Anthrazit','Charcoal','Antracite')].forEach((label,i)=>S1.colors[i][0]=label);
const T0 = performance.now();
const VERSION = 'v7.18';
const FARBE = {
  feld: '#a7a466', feldDunkel: '#8f9152', baum: '#4f5a2b', baumHell: '#66733a', // V5 (t943u): Wiese statt „Wüste“ [A]
  ortsgrund: '#a99a7e', ortsgrundFuge: '#9a8b70', pflaster: '#b3a486', park: '#6f7b3d', platz: '#d8c8a0', platzFuge: '#c2b08a',
  parkplatz: '#6b6966', friedhof: '#7b8056',
  rand: '#1f1c1e', asphalt: '#5d5a55', asphaltHell: '#67645e', mittellinie: '#d8d0b4',
  fussweg: '#bfae8a', treppe: '#a8987a', feldweg: '#9b8458',
  schatten: 'rgba(16,16,28,0.58)', kante: '#2a2420',
  // Dächer nach Fachprüfung 27.12.2026 [A]: alte Hohlziegel verwittert (4 Töne je Haus), Neubau-Ziegel rot, Flachdach grau (Bauvorgabe 26.11.)
  ziegelAlt: ['#9a6a50', '#a8785a', '#8a6b55', '#968677', '#a36e52'],
  ziegelNeu: ['#c0553a', '#b84f36', '#c96245'],
  moertel: '#d9cbb0', flechte: 'rgba(120,118,108,.55)',
  dach: [ ['#a65f3f', '#7a4630', '#c48a64'],
          ['#c0553a', '#8f3e2a', '#d97a5c'],
          ['#99978f', '#7f7d76', '#b3b1a9'],   // Flachdach grau
          ['#c8865a', '#a86a44', '#dc9a6c'] ], // Wahrzeichen
  wzKante: '#f4e3b2'
};
const KAMERA_SICHT_M = 48;       // V2 (R2/R3): kürzere Bildschirmseite zeigt ~48 m (V1: 160 m) [A]
const ROLLER_R = 0.6;            // Kollisionsradius m (V1: 0,9) [A]
const ROLLER_KREISE = [[0, ROLLER_R], [.75, .5], [1.05, .2], [-.55, .5]]; // V6.1 Korr. 13:49: Hauskollision entlang der Grafik [A] (Abstand vom Mittelpunkt, Radius)
const ROLLER_GRAFIK = 1.24;       // V5 (t946u): maßstäblich zum Auto, Grafik ca. 2,1 m lang, 0,9 m breit (V4: 2,0 = 4,2 m) [A]; Kollisionsradius unverändert
const $ = (id) => document.getElementById(id);
const cv = $('welt'), ctx = cv.getContext('2d', { alpha: false });
let D, W, H, dpr = 1, vw = 0, vh = 0;
let geb = [], str = [], fl = [], wz = [], passagen = [];
let V5 = null, kern = [], kernBB = [0, 0, 0, 0];  // V5: Spielfeld = Stadtkern [A]
let gitterGeb, gitterStr, ZELLE = 32;
const spiel = window.__spiel = { version: VERSION, bereit: false, fps: 0, frames: 0, kollisionen: 0, ladeMs: 0, fehler: [] };

// ---------- Hilfen ----------
function hash(i) { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967295; }
function bboxVon(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
function neuesGitter() { return { z: new Map() }; }
function insGitter(g, bb, idx, rand = 0) {
  const x0 = Math.floor((bb[0] - rand) / ZELLE), y0 = Math.floor((bb[1] - rand) / ZELLE), x1 = Math.floor((bb[2] + rand) / ZELLE), y1 = Math.floor((bb[3] + rand) / ZELLE);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x * 100000 + y; let a = g.z.get(k); if (!a) g.z.set(k, a = []); a.push(idx); }
}
function ausGitter(g, x0, y0, x1, y1) {
  const s = new Set(); const a0 = Math.floor(x0 / ZELLE), b0 = Math.floor(y0 / ZELLE), a1 = Math.floor(x1 / ZELLE), b1 = Math.floor(y1 / ZELLE);
  for (let x = a0; x <= a1; x++) for (let y = b0; y <= b1; y++) { const a = g.z.get(x * 100000 + y); if (a) for (const i of a) s.add(i); }
  return s;
}
function punktInPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function abstandSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const qx = ax + t * dx, qy = ay + t * dy; return [Math.hypot(px - qx, py - qy), qx, qy]; }
function ll2w(lat, lon) { const m = D.meta; return [(lon - m.lon0) * m.mlon - m.x0, -(lat - m.lat0) * m.mlat - m.y0]; }
function w2ll(x, y) { const m = D.meta; return [m.lat0 - (y + m.y0) / m.mlat, m.lon0 + (x + m.x0) / m.mlon]; }
spiel.ll2w = (a, b) => ll2w(a, b); spiel.w2ll = (a, b) => w2ll(a, b);

// ---------- Daten vorbereiten ----------
const navarroFront={x:1519.38,y:832.95,a:.39387,w:3.85};
const sanGiorgio={x:1522.27,y:850.29,r:3.92,a:.73,
 square:[1535,850.4,1531.4,846.7,1528.2,844.9,1523.9,843.4,1519.4,844.5,1516.5,847,1514.1,850.9,1512.4,856.2,1511,863.6]};
function onPortal(x,y,pad=0){
 const {x:a,y:b,r}=sanGiorgio;
 return (x-a)**2+(y-b)**2<(r+pad)**2
}
let streets;
// Source keys always address the original section order before the eave sort.
const survey=window.SR_SURVEY;
const plantBase={garden:8,grove:9,orchard:10,dry:11,hedge:12,park:13,paved:2,grass:8,pitch:13};
const plantTint={garden:'#52753598',grove:'#6b702dae',orchard:'#97713294',dry:'#cc995bc5',hedge:'#394e26dd',park:'#486c30b0',grass:'#62783a8e',pitch:'#7e8d3885'};
let gardens=[];
function prepareTown(){
 // Preserve texture seeds outside the rebuilt blocks, even when the number
 // of units changes. Collision stays on the exterior shell of each block.
 D.gebaeude.push(survey.newBlock);
 let offset=0;
 for(const [i,b] of D.gebaeude.entries()){
  b.formerOffset=offset;offset+=survey.origin[i];
  if(survey.replace[i]){b.d=survey.replace[i];b.renewed=true}
 }
 VITA.roofs=survey.parties;
 for(const [i,j,t,r,f,s] of survey.type){
  const q=D.gebaeude[i].d[j];
  if(t!=null)q.t=t;
  if(r!=null)q.r=r;
  if(f!=null)q.f=f;
  if(s!=null)q.s=s;
  if(q.t===2)q.f=0
 }
 for(const [i,t,r,f] of survey.joined){
  const b=D.gebaeude[i];b.sharedRoof=true;
  for(const q of b.d){
   q.t=t;q.r=r??b.a;q.f=f??0
  }
 }
 const {patches,removeFl,trees}=survey.green;
 D.flaechen=D.flaechen.filter((_,idx)=>!removeFl.includes(idx));
 gardens=patches.map(f=>({...f,bb:bboxVon(f.p)}));
 // Only render land cover. Do not feed outlying polygons to navigation
 // or to the parking and traffic queries that run in every frame.
 window.SAMBUCA_V61.baeume_gen=trees.map(([x,y,r,t])=>({c:[x,y],r,t}))
}
function vorbereiten() {
  prepareTown();
  streets=window.SR_STRADE(D);
  W = D.meta.breite; H = D.meta.hoehe;
  corsoN = D.namen.indexOf('Corso Umberto I'); BELEBT_N = new Set([corsoN, D.namen.indexOf('Viale Antonio Gramsci')].filter((n) => n >= 0));
  gitterGeb = neuesGitter(); gitterStr = neuesGitter();
  geb = D.gebaeude.map((b, i) => { const bb = bboxVon(b.p); insGitter(gitterGeb, bb, i, 4);
    const d = (b.d || []).map((q, j) => { const qb = bboxVon(q.p); return { ...q, j, surveyCm:survey.h[i][j], bb: qb, rahmen: dachRahmen({ p: q.p, a: q.r }, qb) }; }).sort((u, v) => u.h - v.h);
    return { ...b, bb, mapIndex:i, k: b.p, rahmen: dachRahmen(b, bb), d }; }); // V6.1 Korr. 13:49: Kollision = gezeichneter OSM-Umriss p (vorher vereinfachtes k bei 281 Häusern: 402,8 m² Dach lagen außerhalb der Kollision)
  str = D.strassen.map((s, i) => { const bb = bboxVon(s.p); insGitter(gitterStr, bb, i, s.b); return { ...s, surface: window.BELAG[i], bb, name: s.n >= 0 ? D.namen[s.n] : '' }; });
  prepareRelief();
  const joins=new Map();
  for(let t of str)for(let i=0;i<t.p.length;i+=2){
    let k=t.p[i]+','+t.p[i+1];joins.set(k,(joins.get(k)||0)+1)
  }
  for(let t of str)t.ends=[0,t.p.length-2].filter(i=>joins.get(t.p[i]+','+t.p[i+1])>1);
  fl = D.flaechen.map((f) => ({ ...f, bb: bboxVon(f.p), name: f.n >= 0 ? D.namen[f.n] : '' }));
  wz = D.wahrzeichen;municipio=geb.find(b=>b.i===238427483);
  passagen = str.filter((s) => s.d);preparePassages();
  // Straßen im Ort: Mittelpunkt eines Abschnitts < 12 m von einem Gebäude -> Gassenboden bis zu den Fassaden (V2, R3)
  // V6.1: Ortsgrund (heller Pflasterboden) nur dort, wo die Straße wirklich im Ort liegt (Stücke à ≤4 m, Mitte < 12 m von einem Gebäude);
  // vorher zog sich der 18-m-Streifen über die ganze Straße bis ins Umland (Madrice) und wirkte wie eine riesige Fahrbahn.
  for (const s of str) { s.ogP = []; let cur = null;
    for (let k = 0; k < s.p.length - 2; k += 2) { const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 4));
      for (let j = 0; j < n; j++) { const x0 = ax + (bx - ax) * j / n, y0 = ay + (by - ay) * j / n, x1 = ax + (bx - ax) * (j + 1) / n, y1 = ay + (by - ay) * (j + 1) / n, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let nah = false;
        for (const i of ausGitter(gitterGeb, mx - 12, my - 12, mx + 12, my + 12)) { const b = geb[i].bb; if (mx > b[0] - 12 && mx < b[2] + 12 && my > b[1] - 12 && my < b[3] + 12) { nah = true; break; } }
        if (nah) { if (!cur) { cur = [x0, y0]; s.ogP.push(cur); } cur.push(x1, y1); } else cur = null; } } }
  for (const s of str) { s.imOrt = false; for (let k = 0; k < s.p.length - 2 && !s.imOrt; k += 2) { const mx = (s.p[k] + s.p[k + 2]) / 2, my = (s.p[k + 1] + s.p[k + 3]) / 2; for (const i of ausGitter(gitterGeb, mx - 12, my - 12, mx + 12, my + 12)) { const b = geb[i].bb; if (mx > b[0] - 12 && mx < b[2] + 12 && my > b[1] - 12 && my < b[3] + 12) { s.imOrt = true; break; } } } }
  V5 = window.SAMBUCA_V61 || window.SAMBUCA_V6 || window.SAMBUCA_V5 || { kern: [], slots: [], poi_autos: [], menschen: [], verkehr: [], baeume_osm: [], baeume_gen: [], dachszenen: [], orte: [] };
  // Nur für die Kostenmessung: ?ohne=veg,pers,szen schaltet Vegetation, Personen bzw. Dachszenen ab (Standard: alles an)
  { const o = new Set(((optionsQuery.match(/[?&]ohne=([^&]*)/) || [])[1] || '').split(',')); if (o.has('veg')) V5 = { ...V5, baeume_gen: [], baeume_osm: [] }; if (o.has('szen')) V5 = { ...V5, dachszenen: [] }; if (o.has('pers')) V5 = { ...V5, menschen: [] }; }
  kern=V5.kern.slice();
  // Eastern forecourt, upper garden and access roads 516/518. The old
  // notch in the game limit clipped the entire entrance to the car park.
  if(kern[0]===1657.2 && kern[18]===1671.8)
   kern.splice(0,18,1690.5,454.3,1675.9,435.2,1666.4,426.4,1651.6,419.3);
  const edge=kern.findIndex((x,i)=>i%2===0&&x===1777.3&&kern[i+1]===724.6);
  if(edge!==-1)kern.splice(edge+2,0,1777,706,1783.3,700.8,1783.3,694.2,1781.2,688.1,1784.3,686,1784.3,682.4,1782.1,680.5,1776.9,681.7,1756.4,680.1,1750,680.4); kernBB = bboxVon(kern);
  // V6.1 Korr. 13:49: Kollisionsumrisse je Haus (kr). An echten Durchgängen: Haus minus Röhre der gezeichneten Bogenbreite (baue_v61.py, kgeb)
  for (const b of geb) b.kr = [b.k]; for (const [gi, teile] of (V5.kgeb || [])) if (geb[gi]) geb[gi].kr = teile;
  // Terrace scenes are only possible on level sections of the current
  // roof model. Never let old rooftop tables override the actual material.
  const decks=new Set(roofs.filter(q=>q.t===2&&q.home.kind!=='poste').map(q=>q.blockId+':'+q.j));
  VITA.roofs=VITA.roofs.filter(t=>decks.has(t[4]+':'+t[5]));
  // Piazza Navarro. Clear the island and align the tables with the two
  // map sections on the north side reserved for the Navarro frontage.
  VITA.spots=VITA.spots.filter(t=>Math.hypot(t[0]-sanGiorgio.x,t[1]-sanGiorgio.y)>5);
  for(const [u,i] of [[-2.21,3],[.21,4],[2.69,5]]){
    const {x,y,a}=navarroFront;
    const c=Math.cos(a),s=Math.sin(a);
    const px=x+u*c-1.96*s,py=y+u*s+1.96*c;
    if(!VITA.spots.some(t=>t[0]===px&&t[1]===py))VITA.spots.push([px,py,a,1.14,i])
  }
  V5={...V5,dachszenen:V5.dachszenen.filter(t=>decks.has(t.geb+':'+t.j))};
  SZENEN_DACH = new Set((V5.dachszenen || []).filter((d) => d.j !== undefined).map((d) => d.geb * 1000 + d.j));
  for(let q of VITA.roofs)SZENEN_DACH.add(q[4]*1000+q[5]);
  // V6-Orte (Polizia, Werkstatt Via Catena) an die bestehende Ortsliste hängen; Schild ist Gattungsname [T] t950u/t951u
  if (V5.orte && V5.orte.length) {
    const alt = D.orte || [];
    D.orte = alt.concat(V5.orte.filter((o) => !alt.some((a) => Math.hypot(a.c[0] - o.c[0], a.c[1] - o.c[1]) < 4)));
  }
  for(let q of D.orte)if(q.t==='werkstatt')q.schild=q.geb===1077907525?'Techno Moto':'Cannata Motori';
  prepareStreets();
  baeumeSaeen();
  muenzenKandBauen();openTerrace();
}
// Dachrahmen: Umriss gedreht auf die Traufrichtung a (x entlang First, y quer), Bereich in Metern
function dachRahmen(b, bb) {
  const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, c = Math.cos(b.a), s = Math.sin(b.a);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < b.p.length; i += 2) { const dx = b.p[i] - cx, dy = b.p[i + 1] - cy; const u = dx * c + dy * s, v = -dx * s + dy * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  return { cx, cy, x0, x1, y0, y1 };
}
// Surveyed trees and crowns inferred from repeat observations.
let baeume = [], gitterBaum;
function baeumeSaeen() {
  // Tree positions include mapped points. Species and canopy radii are approximations.
  // Außerhalb des Kerns zeichnet zeichneUmland() Weinreben und Olivenhaine (generiert nach [T] t944u). Kein Luftbild.
  gitterBaum = neuesGitter(); baeume = [];
  for (const b of V5.baeume_osm) baeume.push([b.c[0], b.c[1], Math.min(3.0 + hash(b.id % 100000) * 1.4, b.rm ?? 99), 'osm']); // V6.1: Krone endet 0,6 m vor der Straßenfläche (rm aus baue_v61.py)
  for (const b of V5.baeume_gen) if(!onPortal(b.c[0],b.c[1],b.r))baeume.push([b.c[0], b.c[1], b.r, b.t]);
  if(V5.baeume_gen.length){
   // Umbrella pine on the west forecourt. The shrubs are inside the low retaining wall.
   baeume.push([1574.5,502.9,4.52,'pignone'],[1572.4,499.6,2.52,'pignone']);
   for(let j=0;j<7;j++)baeume.push([1581.1+j*2.35,508.34-j*.96,1.05+(j%3)*.10,j%3===0?'oleander':'lentisco'])
  }
  if(V5.baeume_gen.length){
   // Keep the protected street line and sight lines to stopping places clear.
   const {corso,gramsci,delfino}=streets;
   baeume=baeume.filter(([x,y,r])=>{
    const d=corso.near(x,y);
    if(d.d<9.3||delfino.near(x,y).d<5.55||gramsci.near(x,y).d<5.9||aufDach(x,y)||aufFahrbahn(x,y,.04))return false;
    if(fl.some(f=>f.t==='pitch'&&punktInPoly(x,y,f.p)))return false;
    return !streets.bays.some(p=>Math.abs(p.x-x)<3&&Math.abs(p.y-y)<3&&Math.hypot(p.x-x,p.y-y)<2.54)
   });
   for(const side of [-1,1])for(let i=14;i<678;i+=7.75){
    const t=i+hash(345*i)*1.6;
    const {x,y}=corso.at(t,side*(side>0?8.62:4.29));
    if(abstandGeb(x,y)<1.07||aufFahrbahn(x,y,.02)||VITA.spots.some(q=>Math.hypot(q[0]-x,q[1]-y)<2.9)||
       streets.bays.some(p=>Math.hypot(p.x-x,p.y-y)<2.75))continue;
    const r=1.13+hash(i+81)*.72;
    baeume.push([x,y,r,hash(i+10)>.78?'oleander':'arancio'])
   }
  }
  // Fill the low hedges visible at the fork. Respect the open kerb and
  // the building's footprint, even where an orthophoto projects the crown.
  if(V5.baeume_gen.length)for(const bed of gardens)if(bed.t==='hedge'){
   const [x,y,X,Y]=bed.bb;
   for(let a=x+.33;a<X;a+=.83)for(let b=y+.34;b<Y;b+=.82){
    if(!punktInPoly(a,b,bed.p)||aufDach(a,b)||aufFahrbahn(a,b,.72))continue;
    const pos=streets.delfino.near(a,b);
    let u=a,v=b;
    if(pos.d<7.6&&pos.z>0){
     const n=streets.delfino.at(pos.h,7.36+hash(a*b)*.38);u=n.x;v=n.y
    }
    if(aufDach(u,v)||aufFahrbahn(u,v,.62)||abstandGeb(u,v)<.5||
        baeume.some(q=>Math.abs(u-q[0])<2&&Math.hypot(u-q[0],v-q[1])<.56)||
        streets.bays.some(q=>Math.hypot(u-q.x,v-q.y)<2.57))continue;
    baeume.push([u,v,.62+hash(a+b)*.34,hash(a*v)<.91?'lentisco':'oleander'])
   }
  }
  baeume.forEach((b, i) => insGitter(gitterBaum, [b[0], b[1], b[0], b[1]], i, b[2] + 2));
}
function frei(x, y, abG, abS) {
  for (const i of ausGitter(gitterGeb, x - abG, y - abG, x + abG, y + abG)) { const b = geb[i].bb; if (x > b[0] - abG && x < b[2] + abG && y > b[1] - abG && y < b[3] + abG) return false; }
  for (const i of ausGitter(gitterStr, x - abS, y - abS, x + abS, y + abS)) { const s = str[i]; for (let k = 0; k < s.p.length - 2; k += 2) if (abstandSeg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3])[0] < abS + s.b / 2) return false; }
  for (const f of fl) if (x > f.bb[0] && x < f.bb[2] && y > f.bb[1] && y < f.bb[3] && punktInPoly(x, y, f.p)) return false;
  return true;
}

// ---------- Kachel-Renderer (Karte wird einmal je Kachel gezeichnet) ----------
const KACHEL_PX = 512; let kachelSkala = 5; const kacheln = new Map(); let kachelWarteschlange = [];
const OPT = !/[?&]opt=0(?:&|$)/.test(optionsQuery); // V6: Leistungsoptionen, abschaltbar für Vorher-Messung
const KACHEL_MAX = OPT ? 72 : 40;
function kachelM() { return KACHEL_PX / kachelSkala; }
function pfad(c, p, s, ox, oy) { c.moveTo((p[0] - ox) * s, (p[1] - oy) * s); for (let i = 2; i < p.length; i += 2) c.lineTo((p[i] - ox) * s, (p[i + 1] - oy) * s); }
let SZENEN_DACH = new Set();
let corsoN = -1, BELEBT_N = new Set();
function zeichneKachel(tx, ty) {
  const s = kachelSkala, km = kachelM(), ox = tx * km, oy = ty * km;
  const c = document.createElement('canvas'); c.width = c.height = KACHEL_PX; const g = c.getContext('2d');
  const q = (rand) => [ox - rand, oy - rand, ox + km + rand, oy + km + rand];
  const im=(bb,r)=>bb[2]>=ox-r&&bb[0]<=ox+km+r&&bb[3]>=oy-r&&bb[1]<=oy+km+r;
  // 1 Grund (Feld) mit leichter Struktur
  g.fillStyle = pattern(g,"grass",s); g.fillRect(0, 0, KACHEL_PX, KACHEL_PX);
  g.fillStyle = FARBE.feldDunkel; for (let i = 0; i < 60; i++) { const h1 = hash(tx * 7919 + ty * 104729 + i * 31); const h2 = hash(h1 * 1e9 + 3); g.globalAlpha = .25; g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, 3 + hash(i + h1 * 1e6) * 14 * s / 5, 2 * s / 5 + 1); } g.globalAlpha = 1;
  zeichneUmland(g, tx, ty, s, ox, oy, km);
  const bs = [...ausGitter(gitterGeb, ...q(10))].sort((a, b) => a - b).map((i) => geb[i]).filter((b) => im(b.bb, 10));
  const ss = [...ausGitter(gitterStr, ...q(12))].sort((a, b) => a - b).map((i) => str[i]).filter((t) => im(t.bb, 12));
  // 2 Ortsgrund: heller Pflasterboden um die Häuser (Gassen und Höfe von Fassade zu Fassade, wie im Ort) [A]
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = pattern(g,'walk',s); g.lineWidth = 12 * s;
  g.beginPath(); for (const b of bs) { pfad(g, b.p, s, ox, oy); g.closePath(); } g.fill(); g.stroke();
  g.strokeStyle = pattern(g,'walk',s); g.beginPath(); for (const t of ss) { if (!t.imOrt || t.c === 'footway' || t.c === 'path' || t.c === 'steps' || t.c === 'track') continue; for (const q of t.ogP) pfad(g, q, s, ox, oy); } g.lineWidth = 18 * s; g.stroke();
  g.fillStyle = FARBE.ortsgrundFuge; g.globalAlpha = .35; for (let i = 0; i < 260; i++) { const h1 = hash(tx * 3571 + ty * 6007 + i * 17), h2 = hash(h1 * 1e9 + 7); g.fillRect(h1 * KACHEL_PX, h2 * KACHEL_PX, .5 * s, .35 * s); } g.globalAlpha = 1;
  // 3 Flächen
  for (const f of gardens.concat(fl)) { if (!im(f.bb, 2)) continue; g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath();
    if(plantTint[f.t]){g.fillStyle=pattern(g,'grass',s);g.fill();g.fillStyle=plantTint[f.t];g.fill();continue}
    g.fillStyle = f.t==='paved'?pattern(g,'walk',s):f.t === 'platz' ? pattern(g,'cobblestone',s) : f.t === 'parking' ? FARBE.parkplatz : f.t === 'cemetery' ? FARBE.friedhof : FARBE.park; g.fill();
    if (f.t === 'platz') { g.save(); g.clip(); g.strokeStyle = FARBE.platzFuge; g.lineWidth = Math.max(1, .12 * s); const st = 1.6 * s; g.beginPath(); for (let x = -((ox * s) % st); x < KACHEL_PX; x += st) { g.moveTo(x, 0); g.lineTo(x, KACHEL_PX); } for (let y = -((oy * s) % st); y < KACHEL_PX; y += st) { g.moveTo(0, y); g.lineTo(KACHEL_PX, y); } g.stroke(); g.restore(); g.beginPath(); pfad(g, f.p, s, ox, oy); g.closePath(); g.strokeStyle = FARBE.rand; g.lineWidth = .35 * s; g.stroke(); }
  }
  for(const {p,id} of streets.walks)if(ss.includes(str[id])){
   g.beginPath();pfad(g,p,s,ox,oy);g.closePath();g.fillStyle=pattern(g,'walk',s);g.fill();
   if(id===104||id===446){g.fillStyle=id===104?'#b35b4f55':'#f1e6c63c';g.fill()}
  }
  // Gemeinsame Bordkante vor dem Fahrbahnbelag. Keine Rahmen quer durch Einmündungen.
  const rank=t=>t.n===corsoN?9:BELEBT_N.has(t.n)?8:surface(t)==='asphalt'?6:t.c==='residential'?5:t.c==='steps'?1:2;
  const roads=ss.filter(t=>!t.d).sort((a,b)=>rank(a)-rank(b)||a.b-b.b);
  g.lineJoin='round';g.lineCap='butt';
  function paintWay(t,width,paint){
    g.beginPath();pfad(g,t.p,s,ox,oy);g.lineWidth=width*s;g.strokeStyle=paint;g.stroke();
    // Nur an echten Knoten eine Lücke auf der Außenseite der Kurve ausfüllen.
    if(t.ends.length){
     g.fillStyle=paint;
     for(let i of t.ends){
      const x=(t.p[i]-ox)*s,y=(t.p[i+1]-oy)*s;
      if(x<-10*s||y<-10*s||x>512+10*s||y>512+10*s)continue;
      g.beginPath();g.arc(x,y,width*s/2,0,7);g.fill()
     }
    }
  }
  for(let t of roads)if(rank(t)>2)paintWay(t,t.b+.48,'#dacca9');
  for(let t of roads)if(rank(t)>2)paintWay(t,t.b+.22,'#60514a');
  for(let t of roads)if(t.n===corsoN)paintWay(t,t.b,'#d6cdb6');
  for(let t of roads){
   paintWay(t,t.b,pattern(g,surface(t),s));
   if(t.asphaltFrom)paintWay({p:t.p.slice(t.asphaltFrom),ends:[]},t.b,pattern(g,'asphalt',s));
  }
  // The bay surface joins the street before any white dividers are painted.
  for(const b of streets.bays)if(b.x>=ox-5&&b.x<ox+km+5&&b.y>=oy-5&&b.y<oy+km+5){
   g.beginPath();pfad(g,b.p,s,ox,oy);g.closePath();g.fillStyle=pattern(g,surface(str[b.id]),s);g.fill()
  }
  for(const {p} of streets.paint)if(p[0]>=ox-8&&p[0]<ox+km+8&&p[1]>=oy-8&&p[1]<oy+km+8){
   g.beginPath();pfad(g,p,s,ox,oy);g.closePath();g.fillStyle='#ffefd5b8';g.fill()
  }
  for(let t of roads)if(t.c==='steps'||t.c==='secondary'||t.c==='tertiary'){
    const steps=t.c==='steps';g.beginPath();pfad(g,t.p,s,ox,oy);
    g.strokeStyle=steps?'#8a7b60':FARBE.mittellinie;g.lineWidth=(steps?t.b:.15)*s;
    g.setLineDash(steps?[.25*s,.35*s]:[2.5*s,3*s]);g.stroke();g.setLineDash([])
  }
  g.lineCap='round';
  terrainLight(g,ox,oy,s);
  // 5 Bäume und Büsche (V5: OSM-Bäume an echter Lage + generierte Vegetation, Arten sizilientypisch [A])
  for (const i of [...ausGitter(gitterBaum, ...q(10))].sort((a, b) => a - b)){
    const [x,y,r]=baeume[i],pad=r*1.4+6;
    if(x>=ox-pad&&y>=oy-pad&&x<=ox+km+pad&&y<=oy+km+pad)zeichneBaum(g,baeume[i],s,ox,oy)
  }
  // 6 Schatten der Häuser (Licht oben links)
  drawRelief(g,ox,oy,s,false);
  // 7 Dächer: Wahrzeichen wie V2, alle anderen als Hausparzellen im Stil von Design v4.5 (V3)
  for (const b of bs) { if(!im(b.bb,2))continue; if (b.m === 3 || !b.d.length) zeichneDach(g, b, s, ox, oy); else zeichneParzellen(g, b, s, ox, oy); }
  drawRelief(g,ox,oy,s,true);
  // 7b V5: Dachszenen (Easter Eggs) auf grauen Flachdächern, statisch, fester Seed [A]
  for (const d of V5.dachszenen) if (d.c[0] > ox - 8 && d.c[0] < ox + km + 8 && d.c[1] > oy - 8 && d.c[1] < oy + km + 8) zeichneDachszene(g, d, s, ox, oy);
  // 9 Wahrzeichen-Zusätze (Kuppel, Turm)
  for (const w of wz) { if(w.c[0]<ox-65||w.c[0]>ox+km+65||w.c[1]<oy-65||w.c[1]>oy+km+65)continue; if (w.kuppel) kuppel(g, w.kuppel, s, ox, oy); if(belfry[w.id])campanile(g,belfry[w.id],s,ox,oy);else if (w.turm) turm(g, w.turm, s, ox, oy); }
  arches(g,s,ox,oy);panorama(g,s,ox,oy);
  // 10 V5: außerhalb des Spielfelds abgedunkelt, Rand gestrichelt
  if (kern.length && !(kernBB[0] < ox && kernBB[2] > ox + km && kernBB[1] < oy && kernBB[3] > oy + km && allesImKern(ox, oy, km))) {
    g.beginPath(); g.rect(0, 0, KACHEL_PX, KACHEL_PX); pfad(g, kern, s, ox, oy); g.closePath(); g.fillStyle = 'rgba(40,28,16,.30)'; g.fill('evenodd');
    g.save();
    // Entlang des Belvedere bildet die Brüstung selbst den sichtbaren Abschluss.
    if(ox<1795&&ox+km>1742&&oy<715&&oy+km>675){
     g.beginPath();g.rect(0,0,512,512);g.rect((1743-ox)*s,(677.5-oy)*s,45*s,35*s);g.clip('evenodd')
    }
    g.beginPath(); pfad(g, kern, s, ox, oy); g.closePath(); g.strokeStyle = 'rgba(31,28,30,.55)'; g.lineWidth = .9 * s; g.stroke();
    g.setLineDash([1.6 * s, 1.2 * s]); g.strokeStyle = '#f2e6c4'; g.lineWidth = .45 * s; g.stroke(); g.setLineDash([]);g.restore();
  }
  for (const q of (V5.rand_sperren || [])) if (q[0] > ox - 8 && q[0] < ox + km + 8 && q[1] > oy - 8 && q[1] < oy + km + 8) zeichneSperre(g, q, s, ox, oy);
  g.globalAlpha=.078;g.fillStyle=pattern(g,'grain',s);g.fillRect(0,0,512,512);
  return c;
}
// V3: Dachstil nach Design v4.5 (Palette, Tusche-Konturen, Zweiton-Schattierung, Firstlinien, Hohlziegel-Reihen, Wassertanks),
// gezeichnet auf Hausparzellen aus OSM-Umrissen (werkzeuge/baue_daten.py). Kein Luftbild. Flachdächer grau (Bauvorgabe t884u).
const DACH = {
  tinte: '#1a1618',
  ziegel: ['#968674', '#8c7e6e', '#a0907c', '#84786a', '#92806c'],     // v4.5 ZIEGEL (graubraun, verwittert)
  terra: ['#ba7e62', '#b0765c', '#c2886a', '#b47a5e', '#bc8266'],      // v4.5 TERRA (Terrakotta, verblasst)
  flach: ['#a29e96', '#9a968f', '#aaa69d', '#938f89', '#9e9a91'],      // grau statt hell (Bauvorgabe 26.11. t884u), leicht warm [A]
  weiss: ['#f4f1ea', '#efece4', '#f7f4ee'],
  first: '#e2d6be', bruestung: '#c6c3bb', flechte: 'rgba(118,116,104,.55)',
  // V4: Tonziegel (coppi siciliani), gebrannter Ton in Ocker- bis Rotbrauntönen, alt und verwittert bzw. neuere Terrakotta [A]
  tonZ: ['#b77650', '#a9694a', '#c08658', '#9d6145', '#b27052', '#c5905f', '#a7734f'], tonRinne: '#7a4a34',
  terraZ: ['#c8693f', '#d07548', '#bd5f38', '#c97a4c', '#b9653f'], terraRinne: '#8a4128',
  verwittert: '#8f8170'
};
const LICHT = [-.7, -.7];  // Licht von oben links (Schatten nach unten rechts wie v4.5)
function zeichneParzellen(g, b, s, ox, oy) {
  if(b.i===114429874){
    // Ufficio postale, Viale Gramsci. All three parcels share one roof.
    // Local metres from the west end of the south facade, as in ufficio().
    const p=b.p,angle=Math.atan2(p.at(-1)-p[1],p.at(-2)-p[0]);
    const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
    g.save();g.translate((p[0]-ox)*s,(p[1]-oy)*s);g.scale(s,s);
    // Recessed windows, low concrete fins and the entrance canopy.
    g.save();g.rotate(angle);g.transform(1,0,.2,1,0,0);
    rect('#766656',0,-.08,15.05,1.28);rect('#364044',3.3,.16,10.6,.9);
    rect('#3d312d',1,.15,2,.98);
    for(let i=0;i<50;i++){
      const x=.1+i*.3,h=i>=11&&i<46?1.12:.45;
      rect('#837461',x+.08,0,.12,h);rect(i%3?'#eddbc2':'#c6b59e',x,0,.11,h)
    }
    rect('#675744',.64,.94,2.88,.5);rect('#d7c6ae',.6,.88,2.88,.42);
    g.restore();
    // The footprint is expressed in world axes. Clip before applying the roof angle.
    g.beginPath();pfad(g,p,1,p[0],p[1]);g.closePath();
    g.save();g.clip();g.rotate(angle);
    rect('#d5cabb',-1,-19,17,20);rect('#bcae9c',-1,-19,17,4.05);
    for(let i=0;i<16;i++){
      rect('#8274623b',i,-18,.055,18);rect('#fffce03b',i+.055,-18,.055,18)
    }
    // Rear service boxes and two rows of translucent skylights.
    const box=(x,y,w,h,top)=>{
      rect('#554e488c',x+.12,y+.29,w,h);rect('#9b8c7c',x,y,w,h+.14);
      rect('#f1e4d1',x,y,w,h);rect(top,x+.1,y+.1,w-.2,h-.2)
    };
    rect('#8c8074',1.67,-13.68,5.5,.9);
    for(let i=0;i<3;i++)box(7.57+i*1.43,-14.02,1.29,1.2,'#645f5b');
    for(let i=0;i<7;i++)for(let row=0;row<2;row++){
      const x=3.85+i*1.12,y=-12.49+row*3.67;
      box(x,y,1.02,1.46,'#a4aaa9');rect('#e3ebe7',x+.15,y+.15,.72,1.08)
    }
    // South-facing photovoltaic field with short returns at its ends.
    for(let row=0;row<3;row++){
      const y=-2.58-row*2.08,glass=g.createLinearGradient(0,y,0,y+2.03);
      glass.addColorStop(0,'#1c3041');glass.addColorStop(.58,'#405f77');glass.addColorStop(1,'#243348');
      for(let i=0;i<10;i++){
        if(row===2&&i>0&&i<8)continue;
        const x=2.2+i*1.15;
        rect('#655d55ba',x+.1,y+.25,1.16,2.04);rect('#b4b8b8',x,y,1.15,2.07);
        rect(glass,x+.04,y+.04,1.07,1.99);
        for(let n=1;n<12;n++){
          rect('#bed6eb55',x+.04,y+2.03*n/12,1.07,.024);
          if(n<6)rect('#bed6eb55',x+1.15*n/6,y+.04,.022,1.99)
        }
      }
    }
    g.restore();g.lineJoin='round';g.beginPath();pfad(g,p,1,p[0],p[1]);g.closePath();
    for(const [w,color] of [[.42,'#584838'],[.27,'#f2e3cc']]){
      g.strokeStyle=color;g.lineWidth=w;g.stroke()
    }
    g.rotate(angle);g.translate(1.84,.77);g.scale(.82,.66);
    g.fillStyle='#ffcb22';g.strokeStyle='#20253a';g.lineWidth=.11;
    g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.fill();g.stroke();
    g.lineWidth=.17;g.beginPath();g.moveTo(-.56,.46);g.lineTo(-.34,-.44);
    g.bezierCurveTo(.36,-.57,.14,.12,-.43,.04);
    g.moveTo(.13,-.44);g.lineTo(.69,-.44);g.moveTo(.43,-.44);g.lineTo(.21,.46);g.stroke();
    g.restore();return
  }
  const lw = (m, min = 1) => Math.max(min, m * s);
  for (const q of b.envelope?[b.envelope]:b.d) {
    const margin=1.6;
    if(q.bb[2]<ox-margin||q.bb[3]<oy-margin||q.bb[0]>ox+KACHEL_PX/s+margin||q.bb[1]>oy+KACHEL_PX/s+margin)continue;
    const szDach = q.t === 2 && SZENEN_DACH.has(b.i * 1000 + q.j);  // V6.1 (G): Dach mit Szene weiß
    const pal = szDach ? DACH.weiss : q.t === 2 ? DACH.flach : q.t === 1 ? [DACH.terraRinne] : [DACH.tonRinne];
    g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.fillStyle = pal[q.c % pal.length]; g.fill();
    const R0 = q.rahmen; g.save(); g.clip();
    g.translate((R0.cx - ox) * s, (R0.cy - oy) * s); g.rotate(q.r);
    const X0 = R0.x0 * s - 2, X1 = R0.x1 * s + 2, Y0 = R0.y0 * s - 2, Y1 = R0.y1 * s + 2, ym = ((R0.y0+R0.y1)/2+(R0.y1-R0.y0)*(q.copertura[5]/1000))*s;
    const ca = Math.cos(q.r), sa = Math.sin(q.r);
    const licht = (vx, vy) => (vx * ca - vy * sa) * LICHT[0] + (vx * sa + vy * ca) * LICHT[1];
    const ton = (w) => w > 0 ? 'rgba(255,236,206,.10)' : 'rgba(30,10,0,.20)';
    const hid = b.i * 131 + q.c * 7 + Math.round(R0.cx * 10);
    if (q.t === 2) { // Flachdach grau: Plattenfugen, Brüstung, Wassertank, Antenne
      flatRoof(g,s,hid,X0,Y0,X1-X0,Y1-Y0,szDach);
      if(!q.street&&!q.equipment&&!szDach&&hash(q.visualId+202)>=.36){flatProps(g,s,hid,X0,Y0,X1-X0,Y1-Y0);weather(g,s,hid,X0,Y0,X1-X0,Y1-Y0,false)}
      g.restore();
      g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.strokeStyle = ['#d4cfc0','#b9ac9c','#968b81'][Math.floor(hash(hid+12)*3)]; g.lineWidth = lw(.28); g.stroke();
      const fl = (R0.x1 - R0.x0) * (R0.y1 - R0.y0);
      if (!q.street&&!q.equipment&&!szDach && fl > 30 && hash(q.visualId+202)>=.36 && hash(hid + 5) < .3) { const ax = (R0.cx - ox) * s, ay = (R0.cy - oy) * s, L = 1.1 * s; g.strokeStyle = '#1e1e1e'; g.lineWidth = lw(.06); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + L * .8, ay + L * .6); for (let j = 0; j < 4; j++) { g.moveTo(ax + L * .2 * j - .25 * s, ay + L * .15 * j + .25 * s); g.lineTo(ax + L * .2 * j + .25 * s, ay + L * .15 * j - .25 * s); } g.stroke(); }
    } else {
      g.fillStyle=roofTexture(g,q.t,s,(q.copertura[0]-16)%4);
      g.fillRect(X0,Y0,X1-X0,Y1-Y0);
      if (q.f === 1) { // Pultdach: eine Fläche, hohe Kante mit Mörtel
        g.fillStyle = ton(licht(0, q.s)); g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
        const yf = q.s > 0 ? Y0 + 2 : Y1 - 2; g.strokeStyle = DACH.first; g.globalAlpha = .8; g.lineWidth = lw(.16); g.beginPath(); g.moveTo(X0, yf); g.lineTo(X1, yf); g.stroke(); g.globalAlpha = 1;
      } else {
        g.fillStyle = ton(licht(0, -1)); g.fillRect(X0, Y0, X1 - X0, ym - Y0);
        g.fillStyle = ton(licht(0, 1)); g.fillRect(X0, ym, X1 - X0, Y1 - ym);
        let e = 0;
        if (q.f === 2) { e = Math.min((Y1 - Y0) / 2, (X1 - X0) / 2) - 2;
          g.fillStyle = ton(licht(-1, 0)); g.beginPath(); g.moveTo(X0 + 2, Y0); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, Y1); g.closePath(); g.fill();
          g.fillStyle = ton(licht(1, 0)); g.beginPath(); g.moveTo(X1 - 2, Y0); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y1); g.closePath(); g.fill(); }
        // Firstlinie: Tusche, darauf heller Mörtel (v4.5 „clear ridge lines“)
        const pfadFirst = () => { g.beginPath(); if (e > 0) { g.moveTo(X0 + 2, Y0); g.lineTo(X0 + 2 + e, ym); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y0); g.moveTo(X0 + 2, Y1); g.lineTo(X0 + 2 + e, ym); g.moveTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, Y1); } else { g.moveTo(X0, ym); g.lineTo(X1, ym); } };
        pfadFirst(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.24); g.stroke();
        pfadFirst(); g.strokeStyle = DACH.first; g.lineWidth = lw(.11); g.stroke();
      }
      ageRoof(g,s,hid,X0,Y0,X1-X0,Y1-Y0,ym);weather(g,s,hid,X0,Y0,X1-X0,Y1-Y0,true);if (q.t === 0) { g.fillStyle = DACH.flechte; for (let j = 0; j < 3; j++) { const u = hash(hid * 3 + j), v = hash(hid * 5 + j * 3); if (u < .55) { g.beginPath(); g.arc(X0 + u / .55 * (X1 - X0), Y0 + v * (Y1 - Y0), (.2 + v * .3) * s, 0, 7); g.fill(); } } }
      g.restore();
    }
    if(q.copertura){
      const [,r,gc,b]=q.copertura;
      g.save();g.beginPath();pfad(g,q.p,s,ox,oy);g.closePath();
      g.globalCompositeOperation='multiply';
      g.fillStyle='rgb('+[r,gc,b].map(n=>Math.min(255,n*2)).join(',')+')';g.fill();
      g.globalCompositeOperation='screen';
      g.fillStyle='rgb('+[r,gc,b].map(n=>Math.max(0,Math.round((n-128)*.72))).join(',')+')';g.fill();g.restore()
    }
    g.beginPath(); pfad(g, q.p, s, ox, oy); g.closePath(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.15);g.stroke();
    // In der Umgebung höherer Dächer erreicht weniger Himmelslicht den Innenhof.
    if(q.skylight===undefined){
     let sum=0,w=0;
     for(const run of roofRuns(q)){
      sum+=run.len*(run.near?Math.min(5,run.h0):1);w+=run.len
     }
     q.skylight=clamp((q.eave-q.baseZ-7)*.033+.022*(sum/Math.max(1,w)-1),-.12,.15)
    }
    g.fillStyle=q.skylight>0?'#ffd596':'#211835';g.globalAlpha=Math.abs(q.skylight);g.fill();g.globalAlpha=1;
    if(!q.street&&!q.equipment)roofFurniture(g,q,s,ox,oy);
    if(q.equipment){
     g.save();g.beginPath();pfad(g,q.p,s,ox,oy);g.closePath();g.clip();
     for(const e of q.equipment){
      g.beginPath();pfad(g,e.p,s,ox,oy);g.closePath();
      g.shadowColor='#221e29a6';g.shadowOffsetX=e.h*s*.31;g.shadowOffsetY=e.h*s*.24;
      g.fillStyle=e.rgb||'#d6c6ab';g.fill();g.shadowColor='transparent';
      g.strokeStyle='#504335';g.lineWidth=lw(e.feature?.08:.15);g.stroke()
     }
     g.restore()
    }
    roofEdge(g,q,s,ox,oy,hid);
  }
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath(); g.strokeStyle = DACH.tinte; g.lineWidth = lw(.3, 1.5); g.stroke();
}
function zeichneDach(g, b, s, ox, oy) {
  const [f, dunkel, hell] = FARBE.dach[b.m];
  const h0 = hash(b.i), R0 = b.rahmen;
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  const grund = b.m === 0 ? FARBE.ziegelAlt[Math.floor(h0 * FARBE.ziegelAlt.length)] : b.m === 1 ? FARBE.ziegelNeu[Math.floor(h0 * 3)] : f;
  g.fillStyle = grund; g.fill();
  g.save(); g.clip();
  g.translate((R0.cx - ox) * s, (R0.cy - oy) * s); g.rotate(b.a);
  const X0 = R0.x0 * s - 2, X1 = R0.x1 * s + 2, Y0 = R0.y0 * s, Y1 = R0.y1 * s;
  if (b.m === 2) { // Flachdach grau (Bauvorgabe 26.11.): Fugen, Brüstung innen, Wassertank, Antenne [A]
    g.strokeStyle = 'rgba(90,88,82,.35)'; g.lineWidth = Math.max(1, .06 * s); g.beginPath(); for (let x = X0; x < X1; x += 1.0 * s) { g.moveTo(x, Y0); g.lineTo(x, Y1); } for (let y = Y0; y < Y1; y += 1.0 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
  } else if (b.m === 3) {
    g.fillStyle=roofTexture(g,0,s,2);g.fillRect(X0,Y0,X1-X0,Y1-Y0);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X0, (Y0 + Y1) / 2, X1 - X0, Y1 - Y0);
    g.strokeStyle = hell; g.lineWidth = Math.max(1.2, .3 * s); g.beginPath(); g.moveTo(X0, (Y0 + Y1) / 2); g.lineTo(X1, (Y0 + Y1) / 2); g.stroke();
  } else { // Hohlziegel (coppi): Rinnen quer zur Traufe, Fleckung je Ziegelfeld, Mörtel am First, Flechten [A]
    const tiefe = (R0.y1 - R0.y0), pult = b.f === 1, walm = b.f === 2;
    const n = Math.max(1, Math.round(tiefe / (pult ? 6 : 9))), st = (Y1 - Y0) / n;
    const Lx = -.7, Ly = -.7; // Licht von oben links (Welt)
    const ca = Math.cos(b.a), sa = Math.sin(b.a);
    const hellAuf = (vx, vy) => { const wx = vx * ca - vy * sa, wy = vx * sa + vy * ca; return wx * Lx + wy * Ly; }; // Normale im gedrehten System -> Licht
    const pal = b.m === 0 ? FARBE.ziegelAlt : FARBE.ziegelNeu;
    // Fleckung: Felder 0,9 x 0,9 m in Nachbartönen
    const fx = .9 * s; let k = 0;
    for (let x = X0; x < X1; x += fx) for (let y = Y0; y < Y1; y += fx) { const q = hash(b.i * 31 + (k++)); if (q < .45) { g.globalAlpha = .45; g.fillStyle = pal[Math.floor(q / .45 * pal.length)]; g.fillRect(x, y, fx + .5, fx + .5); } }
    g.globalAlpha = 1;
    for (let j = 0; j < n; j++) {
      const ya = Y0 + j * st, yb = ya + st, ym = (ya + yb) / 2;
      if (pult) { // eine Fläche, fällt zur Straßenseite b.s
        const sh = hellAuf(0, b.s) > 0 ? .10 : -.12; g.fillStyle = sh > 0 ? 'rgba(255,240,220,' + sh + ')' : 'rgba(0,0,0,' + (-sh) + ')'; g.fillRect(X0, ya, X1 - X0, st);
        const gr = g.createLinearGradient(0, ya, 0, yb); const hoch = b.s > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.14)', tief = b.s > 0 ? 'rgba(0,0,0,.14)' : 'rgba(255,240,220,.10)'; gr.addColorStop(0, hoch); gr.addColorStop(1, tief); g.fillStyle = gr; g.fillRect(X0, ya, X1 - X0, st);
        g.strokeStyle = FARBE.moertel; g.globalAlpha = .55; g.lineWidth = Math.max(1, .18 * s); g.beginPath(); const yf = b.s > 0 ? ya : yb; g.moveTo(X0, yf); g.lineTo(X1, yf); g.stroke(); g.globalAlpha = 1;
      } else {
        const a1 = hellAuf(0, -1), a2 = hellAuf(0, 1);
        g.fillStyle = a1 > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.16)'; g.fillRect(X0, ya, X1 - X0, ym - ya);
        g.fillStyle = a2 > 0 ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.16)'; g.fillRect(X0, ym, X1 - X0, yb - ym);
        if (walm) { const e = Math.min((yb - ya) / 2, (X1 - X0) / 2); const sx = hellAuf(-1, 0) > 0 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.18)', sx2 = hellAuf(1, 0) > 0 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.18)';
          g.fillStyle = sx; g.beginPath(); g.moveTo(X0 + 2, ya); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, yb); g.closePath(); g.fill();
          g.fillStyle = sx2; g.beginPath(); g.moveTo(X1 - 2, ya); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, yb); g.closePath(); g.fill(); }
        g.strokeStyle = FARBE.moertel; g.globalAlpha = .75; g.lineWidth = Math.max(1.2, .28 * s); g.beginPath();
        if (walm) { const e = Math.min((yb - ya) / 2, (X1 - X0) / 2); g.moveTo(X0 + 2 + e, ym); g.lineTo(X1 - 2 - e, ym); g.moveTo(X0 + 2, ya); g.lineTo(X0 + 2 + e, ym); g.lineTo(X0 + 2, yb); g.moveTo(X1 - 2, ya); g.lineTo(X1 - 2 - e, ym); g.lineTo(X1 - 2, yb); }
        else { g.moveTo(X0, ym); g.lineTo(X1, ym); }
        g.stroke(); g.globalAlpha = 1;
      }
      if (j > 0) { g.strokeStyle = 'rgba(30,20,14,.45)'; g.lineWidth = Math.max(1, .14 * s); g.beginPath(); g.moveTo(X0, ya); g.lineTo(X1, ya); g.stroke(); } // Stufe zwischen Dachstreifen
    }
    // Rinnen (coppi): abwechselnd Rinne dunkel / Rücken hell, Abstand ca. 0,45 m
    const rp = .45 * s;
    g.lineWidth = Math.max(1, .14 * s); g.strokeStyle = 'rgba(40,22,14,.42)'; g.beginPath(); for (let x = X0; x < X1; x += rp) { g.moveTo(x, Y0); g.lineTo(x, Y1); } g.stroke();
    g.lineWidth = Math.max(.8, .08 * s); g.strokeStyle = 'rgba(255,235,205,.22)'; g.beginPath(); for (let x = X0 + rp / 2; x < X1; x += rp) { g.moveTo(x, Y0); g.lineTo(x, Y1); } g.stroke();
    // Ziegelreihen (Überlappung) ca. alle 0,4 m quer
    g.strokeStyle = 'rgba(40,22,14,.16)'; g.lineWidth = Math.max(.6, .05 * s); g.beginPath(); for (let y = Y0; y < Y1; y += .4 * s) { g.moveTo(X0, y); g.lineTo(X1, y); } g.stroke();
    if (b.m === 0) { g.fillStyle = FARBE.flechte; for (let q = 0; q < 6; q++) { const u = hash(b.i * 7 + q), v = hash(b.i * 11 + q * 3); if (u < .6) { g.beginPath(); g.arc(X0 + u / .6 * (X1 - X0), Y0 + v * (Y1 - Y0), (.25 + v * .35) * s, 0, 7); g.fill(); } } }
  }
  g.restore();
  g.beginPath(); pfad(g, b.p, s, ox, oy); g.closePath();
  if (b.m === 3) { g.strokeStyle = FARBE.wzKante; g.lineWidth = .55 * s; g.stroke(); g.strokeStyle = FARBE.kante; g.lineWidth = .2 * s; g.stroke(); }
  else if (b.m === 2) { g.strokeStyle = '#6f6d67'; g.lineWidth = Math.max(1, .3 * s); g.stroke(); g.strokeStyle = '#c2c0b8'; g.lineWidth = Math.max(1, .1 * s); g.stroke(); } // Brüstung
  else { g.strokeStyle = 'rgba(42,30,22,.8)'; g.lineWidth = Math.max(1, .16 * s); g.stroke(); }
  if (b.m === 2) { const area = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]);
    if (area > 70 && h0 < .6) { const ax = (R0.cx - ox) * s, ay = (R0.cy - oy) * s; g.strokeStyle = '#3a3a3a'; g.lineWidth = Math.max(1, .08 * s); g.beginPath(); g.moveTo(ax - .8 * s, ay); g.lineTo(ax + .8 * s, ay); g.moveTo(ax, ay - .5 * s); g.lineTo(ax, ay + .5 * s); g.stroke(); } }
}
// V6.1 (Variante K): rot-weiße Schranke quer zur Straße dort, wo der Spielfeldrand eine Straße abschneidet (keine Schrift, kein Wappen, reine Zeichnung)
function zeichneSperre(g, [x, y, a, w], s, ox, oy) {
  g.save(); g.translate((x - ox) * s, (y - oy) * s); g.rotate(a); const h = w / 2 + .9, n = Math.ceil(2 * h / .6), d = .5 * s;
  g.fillStyle = 'rgba(20,14,10,.35)'; g.fillRect(-.1 * s, (-h + .25) * s, d + .25 * s, 2 * h * s);
  for (let i = 0; i < n; i++) { const y0 = -h + i * .6, l = Math.min(.6, h - y0); g.fillStyle = i % 2 ? '#f2ece0' : '#bf3a2c'; g.fillRect(-d / 2, y0 * s, d, l * s); }
  g.strokeStyle = '#2a2420'; g.lineWidth = Math.max(1, .06 * s); g.strokeRect(-d / 2, -h * s, d, 2 * h * s);
  for (const e of [-h, h]) { g.fillStyle = '#4a4540'; g.beginPath(); g.arc(0, e * s, .32 * s, 0, 7); g.fill(); g.stroke(); }
  g.restore();
}
// Glockenstühle auf den Kirchenumrissen. Bei kleinen Bauten flacher Glockengiebel statt freistehendem Turm.
const belfry={
 114429529:[1751,777,2.4,-.44,0],238053634:[1285,1030,3,-.56,0],
 737667030:[1467,843,3.8,-.52,0],737749371:[1246.5,1139,2.4,-.6,0],
 737749372:[1386.7,923,2.5,-.51,0],737749373:[1544,737.5,4.7,-.57,1],
 1077777336:[1206.5,1064,2.5,-.45,0],
 238096302:[1656.5,728.4,5.9,-.26,2],238051364:[1371,1030.2,5.2,-.25,1]
};
function campanile(g,[x,y,k,a,kind],s,ox,oy){
 g.save();g.translate((x-ox)*s,(y-oy)*s);g.rotate(a);g.scale(s*k,s*k);
 const block=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const poly=(d,c,l='#231c21',b=.03)=>{const p=new Path2D(d);g.fillStyle=c;g.fill(p);g.strokeStyle=l;g.lineWidth=b;g.stroke(p)};
 const c='#e9cd9c',d='#a47652',ink='#211c21',h=kind?.83:.62;
 block(-.4,-.12,1.08,1.42,'#17172591');block(-.49,-h,1,h+.5,ink);
 block(-.44,-h,.89,h+.45,d);block(-.46,-h,.13,h+.43,c);block(.31,-h,.08,h+.43,'#79523e');
 block(-.52,.32,1.05,.11,ink);block(-.55,.27,1.06,.08,c);
 for(let i=0;i<2;i++){
  g.save();g.translate(i?.203:-.203,.2);g.scale(.9,kind?1:.87);
  poly('M-.17 0V-.39Q-.16-.71 0-.71Q.16-.71.17-.39V0Z',ink,c,.045);
  block(-.02,-.64,.04,.2,d);
  poly('M-.13-.13Q-.085-.17-.077-.36Q0-.47.077-.36Q.085-.17.13-.13Z','#cd8b3a');
  block(-.14,-.17,.28,.05,'#ffeaaa');block(-.03,-.08,.06,.05,c);g.restore()
 }
 block(-.56,-h,1.12,.15,ink);block(-.54,-h-.02,1.06,.09,'#fce4b5');
 g.translate(0,-h);
 if(kind){
  poly('M-.54-.76L.52-.76L.54 0H-.54Z','#aa693e');
  poly('M-.54-.76H.52L0-.4Z','#ffd39c');
  poly('M.52-.76L.54 0L0-.4Z','#644330');
  poly('M-.54 0L0-.4L.54 0Z','#854734');
  if(kind===2){
   for(let i=0;i<5;i++){g.fillStyle=['#212939','#128590','#f4c657','#328494','#f6d582'][i];g.beginPath();g.arc(0,-.4,.39-i*.078,0,7);g.fill()}
  }
 }else poly('M-.59 0L0-.38L.59 0Z','#d4ad75');
 let yy=kind?-.4:-.3;
 block(-.038,yy-.48,.076,.52,ink);block(-.17,yy-.35,.34,.075,ink);
 block(-.018,yy-.49,.025,.48,'#ffec9b');block(-.15,yy-.34,.29,.02,c);
 g.restore()
}
let municipio;
function inMunicipio(o){return Math.abs(o.x-1479)<24&&Math.abs(o.y-896)<19&&punktInPoly(o.x,o.y,municipio.p)}
function preparePassages(){
 for(const t of passagen){
  const [a,b,x,y]=t.p;
  const roof=geb.find(h=>punktInPoly((a+x)/2,(b+y)/2,h.p));
  t.roof=roof;t.width=t.n===corsoN?5.35:Math.min(t.b,3.6);
  t.portals=[0,t.p.length-2].map(i=>{
   const u=t.p[i],v=t.p[i+1],j=i?i-2:2;
   return [u,v,Math.atan2(v-t.p[j+1],u-t.p[j]),t.width]
  })
 }
}
function coveredAt(q){
 for(const t of passagen){
  const [x,y,a,b]=t.bb,r=t.width*.5+.7;
  if(q.x<x-r||q.x>a+r||q.y<y-r||q.y>b+r||!t.roof)continue;
  for(let i=2;i<t.p.length;i+=2)if(abstandSeg(q.x,q.y,t.p[i-2],t.p[i-1],t.p[i],t.p[i+1])[0]<=r&&punktInPoly(q.x,q.y,t.roof.p))return t
 }
}
function coverPassages(ox,oy,z,km){
 // Ein schmaler Ausschnitt aus der fertigen Dachkachel verdeckt Fahrzeuge und Wegweiser.
 const X=ox+cv.width/z,Y=oy+cv.height/z;
 for(const t of passagen){
  const [a,b,c,d]=t.bb,r=t.width/2+1.6,x0=Math.max(ox,a-r),y0=Math.max(oy,b-r),x1=Math.min(X,c+r),y1=Math.min(Y,d+r);
  if(x0>x1||y0>y1||!t.roof)continue;
  ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
  ctx.beginPath();pfad(ctx,t.roof.p,1,0,0);ctx.closePath();ctx.clip();
  for(let i=Math.floor(x0/km);i<=Math.floor(x1/km);i++)for(let j=Math.floor(y0/km);j<=Math.floor(y1/km);j++){
   const cover=kacheln.get(i+','+j);if(cover)ctx.drawImage(cover,i*km,j*km,km+.45/z,km+.45/z)
  }
  const dusk=game.free?0:clamp((game.done-2)*.24,0,1);
  if(dusk){ctx.fillStyle='rgba(28,27,73,'+dusk*.39+')';ctx.fillRect(x0,y0,x1-x0,y1-y0)}
  ctx.restore()
 }
 if(coveredAt(R)){
   ctx.save();ctx.translate(R.x,R.y);ctx.rotate(R.kurs);dot(0,0,1.04,'#111828cf');
   ctx.lineWidth=.11;ctx.strokeStyle='#ffdc78';ctx.stroke();
   ctx.fillStyle='#ffe9ae';ctx.fill(new Path2D('M.63 0L-.46-.46L-.21 0L-.46.46Z'));ctx.restore()
 }
}
function arches(g,s,ox,oy,projectY=null,span=512){
 for(const t of passagen)for(const [x,y,a,w] of t.portals){
  const py=projectY?projectY(x,y):y;
  if(projectY&&(t.roof?.i===1077935631||t.roof?.i===238427483&&y>901))continue;
  if(x<ox-6||x>ox+span/s+6||py<oy-6||py>oy+span/s+6)continue;
  g.save();g.translate((x-ox)*s,(py-oy)*s);g.rotate(a-Math.PI/2);g.scale(w*s,w*s);
  const c=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
  c(-.47,-.035,.94,.46,'#1b132083');
  c(-.44,-.06,.88,.29,'#15141c');c(-.36,.19,.72,.07,'#3a3031');
  for(let f of [-1,1]){
   c(f*.478-.079,-.04,.158,.42,'#29212a');
   for(let j=0;j<4;j++)c(f*.478-.066,j*.095,.13,.079,j%2?'#9e7b5d':'#dec194');
   c(f*.355-.042,.147,.084,.085,'#db7c34');c(f*.355-.025,.154,.05,.058,'#ffe9a4')
  }
  g.beginPath();g.moveTo(-.53,.32);g.quadraticCurveTo(0,-.25,.53,.32);g.lineWidth=.195;g.strokeStyle='#38262a';g.stroke();
  for(let j=0;j<9;j++){
   const u=(j-4)*.11;
   g.save();g.translate(u,.035+u*u*1.03);g.rotate(Math.atan(2.06*u));
   c(-.056,-.079,.112,.158,j===4?'#ffebc5':j%2?'#bb8d63':'#e5bf8b');
   c(-.055,-.075,.11,.027,'#ffe4b1');g.restore()
  }
  c(-.07,-.09,.14,.205,'#fce4b5');
  g.restore()
 }
}
// Piazza Baldi Centellis → Terrazzo Belvedere. Local metres, traced against
// the orthophoto. The stair rhythms and paving colours are visual estimates.
// The walking surface, route and camera all continue to follow the same DEM.
function panorama(g,s,ox,oy,projectY=null){
 if(!projectY&&(ox>1795||oy>715||ox+512/s<1734||oy+512/s<675))return;
 const t=fl.find(f=>f.name==='Terrazzo Belvedere');
 const py=projectY||((x,y)=>y);
 const plan=p=>p.map((v,k)=>k%2?py(p[k-1],v):v);
 g.save();g.scale(s,s);g.translate(-ox,-oy);
 const path=(p,c,w)=>{g.beginPath();pfad(g,p,1,0,0);g.lineWidth=w;g.strokeStyle=c;g.stroke()};
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const poly=(p,c)=>{g.beginPath();pfad(g,p,1,0,0);g.closePath();g.fillStyle=c;g.fill()};
 const beam=(x,y,dx,dy,w,c)=>path([x,y,x+dx,y+dy],c,w);
 const fade=(a,b,c,d,from,to)=>{const f=g.createLinearGradient(a,b,c,d);f.addColorStop(0,from);f.addColorStop(1,to);return f};
 g.lineCap='butt';g.lineJoin='round';
 // Pale stone plaza. Pattern origin and all wear marks stay in world space
 // so neighbouring cached tiles share grout lines, even during zoom changes.
 g.save();
 poly(plan(t.p),'#c3b39f');g.clip();
 g.save();g.translate(1751,py(1751,701));g.rotate(-.375);g.scale(1/27,1/27);
 g.globalAlpha=.32;rect(-22*27,-20*27,62*27,50*27,pattern(g,'paving_stones',22));
 g.restore();
 for(let i=0;i<42;i++){
  const x=1745+39*hash(187*i+819),y=py(x,681+31*hash(411*i+186)),r=.5+3.1*hash(377*i);
  const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,i%3?'#fff5ce26':'#55463823');a.addColorStop(1,'#afa28f00');
  rect(x-r,y-r,2*r,2*r,a)
 }
 // Shadows along the two houses at the head of the ascent.
 for(const p of [[1745.2,687.1,1749.3,697,1753.6,698.7,1750,689.7],
                 [1752.8,704.9,1755.4,710.8,1759.4,713,1756.6,706.7]]){
  poly(plan(p),'#26213650')
 }
 g.restore();
 // Broad steps and landings between the two houses. Clip the south edge
 // behind the projected eaves, instead of painting on the adjoining roofs.
 g.save();
 const southern=projectY?2.36:0;
 const boundary=plan([1735,703,1742.6,699.2,1749.3,697,1756.2,694.3,1759.6,701.9,1752.8,704.9,1744.4,708.7,1737.3,711]);
 for(const j of [11,13])boundary[j]-=southern;
 g.beginPath();pfad(g,boundary,1,0,0);g.closePath();g.clip();
 const start=py(1740.3,705.1),end=py(1751.1,700.8);
 g.translate(1740.3,start);g.rotate(Math.atan2(end-start,10.8));
 // Leave room for the visible front of the south building. A short
 // threshold covers the end of the generic rounded road surface beneath.
 g.translate(0,-1.02);g.scale(1,.854);
 const reach=19.8;
 // Edge stones over the curved end of the asphalt on the lower side.
 rect(-2.87,3.54,8.5,1.49,'#78624e');
 for(let i=0;i<7;i++){
  const u=-2.86+i*1.22;
  rect(u,3.67,1.17,1.16,i%2?'#b9a082':'#b1997e');
  rect(u,3.7,1.17,.48,'#d7c09d');
  rect(u,4.22,1.17,.07,'#6d5645');
 }
 rect(-2.86,3.7,8.5,.09,'#f3d9ad');
 rect(-2.87,-3.72,.87,7.44,'#99846d');
 for(let i=0;i<7;i++){
  rect(-2.82,-3.7+1.06*i,.79,1.015,i%2?'#c3ab8b':'#d6bd9a');
  rect(-2.82,-3.7+1.06*i,.073,1.015,'#f8eaca')
 }
 rect(-2,-3.72,reach,7.44,'#c9b9a2');
 for(let i=0;i<9;i++){
  const x=-2+2.2*i;
  rect(x,-3.72,2.2,7.44,i%2?'#cebea6':'#d9cab0');
  for(let j=0;j<7;j++){
   const y=-3.6+(j+.1)*1.1-.27*(i%2);
   rect(x,y,2.2,.044,'#8f78604d')
  }
  for(let j=0;j<3;j++){
   const u=x+j*.39;
   rect(u,-3.72,.4,7.44,'#897464');
   rect(u+.11,-3.72,.275,7.44,j===0?'#eadcc2':'#dfceaf');
   rect(u+.102,-3.72,.075,7.44,'#fff6d8');
   for(let h=0;h<5;h++)rect(u+.11,-3.35+h*1.52+(j%2)*.74,.26,.045,'#90755590')
  }
  rect(x+1.23,-3.72,.08,7.44,'#f9f0cf')
 }
 rect(-2,-3.72,reach,2.4,fade(0,-3.72,0,-1.32,'#32222bb0','#35243200'));
 for(const off of [-3.61,3.61]){
  rect(-2,off+.11,reach,.18,'#2f22294a');
  rect(-2,off-.12,reach,.24,'#927961');
  rect(-2,off-.12,reach,.087,'#ffecbd');
  for(let i=0;i<9;i++)rect(-2+2.2*i,off-.13,.055,.26,'#725839')
 }
 g.restore();
 // A low continuous wall with sitting ledges, worn coping and four benches.
 for(const src of [t.p.slice(0,26),t.p.slice(34).concat(t.p.slice(0,2))]){
  const p=plan(src);
  path(p.map((v,k)=>v+(k%2?.54:.35)),'#271a2558',1.31);
  path(p,'#41352a',1.04);path(p,'#987450',.92);
  for(let i=0;i<p.length-2;i+=2){
    let x=p[i],y=p[i+1],dx=p[i+2]-x,dy=p[i+3]-y,D=Math.hypot(dx,dy);
    g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
    const n=Math.ceil(D/1.26),l=D/n;
    for(let j=0;j<n;j++){
      rect(l*j,-.4,l-.036,.8,j%3===0?'#dbc29f':'#e0cba6');
      rect(l*j,-.39,l-.02,.055,'#fff3cf')
    }
    g.restore()
  }
  path(p,'#6f533c',.48);path(p,'#af906b',.36);path(p,'#e1c49c',.16)
 }
 for(const [x,y,a] of [[1757.6,682.7,.08],[1769.9,683.36,.08],[1764.5,708.7,-.41],[1775,703.7,-.52]]){
  g.save();g.translate(x,py(x,y));g.rotate(a);
  rect(-1.06,.07,2.77,.67,'#15162570');rect(-1.35,-.3,2.7,.62,'#503e38');
  for(let i=0;i<3;i++)rect(-1.32,-.33+i*.17,2.64,.13,'#e2c296');
  g.restore()
 }
 // The Calvario looks towards the round lookout through three openings.
 // Two circular shafts, two outer piers and a short second flight of steps.
 g.translate(1778.6,py(1778.6,684.79));g.rotate(-.386);
 rect(-3.15,-2.61,3.35,5.22,'#745543');
 for(let j=0;j<7;j++){
  const x=-3.1+j*.394;
  rect(x+.053,-2.41,.331,4.82,j%2?'#e4d3b3':'#d3b993');
  rect(x+.037,-2.41,.078,4.82,'#fff5d5');
  for(let i=-1;i<=1;i++)rect(x+.06,1.42*i+.48*(j%2),.31,.043,'#988163')
 }
 for(const y of [-2.56,2.56]){
  rect(-3.25,y-.23,3.45,.46,'#87674e');rect(-3.29,y-.27,3.44,.36,'#e2cead');
  rect(-3.29,y-.27,3.4,.064,'#fff1c8');
 }
 g.save();
 g.globalAlpha=.28;
 for(const y of [-2.39,-.79,.79,2.39])beam(0,y,1.63,4.4,Math.abs(y)>1?.84:.55,'#1b1424');
 rect(1.13,1.93,1.05,5.16,'#1b1424');
 g.restore();
 for(const y of [-2.39,-.79,.79,2.39]){
  const w=Math.abs(y)>1?.82:.55;
  rect(-.47,y-w*.5-.13,.92,w+.26,'#765139');
  rect(-.5,y-w*.5-.16,.90,w+.21,'#ead2a2');
  const c=g.createLinearGradient(-.36,0,.4,0);
  ['#543621','#9c6c3e','#d1a96b','#ad7747','#714728'].forEach((v,i)=>c.addColorStop(i*.25,v));
  beam(-.12,y,.52,-1.28,w,c);
  beam(.32,y-.68,.18,-.4,w+.075,'#71472d');
  rect(-.032,y-1.42,.97,.45,'#d7ad71')
 }
 rect(.01,-4.18,1.02,5.95,'#63402a');rect(.071,-4.27,1.08,5.81,'#b5864d');
 rect(.059,-4.41,1.19,5.9,'#744a2d');
 for(let i=0;i<5;i++){
  rect(.073,-4.39+i*1.17,1.1,1.14,['#c8a576','#d2af7d','#c49b62'][i%3]);
  rect(.084,-4.38+i*1.17,.085,1.11,'#edd3a1')
 }
 g.restore()
}

function kuppel(g, [x, y, r], s, ox, oy) {
  const X = (x - ox) * s, Y = (y - oy) * s, R = r * s;
  g.fillStyle = 'rgba(20,14,10,.45)'; g.beginPath(); g.arc(X + .9 * s, Y + 1.2 * s, R, 0, 7); g.fill();
  const gr = g.createRadialGradient(X - R * .35, Y - R * .35, R * .1, X, Y, R); gr.addColorStop(0, '#d5d7d6'); gr.addColorStop(1, '#727a7c');
  g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = Math.max(1, .12 * s); for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(k * Math.PI / 4) * R, Y + Math.sin(k * Math.PI / 4) * R); g.stroke(); }
  g.fillStyle = '#efe6c8'; g.beginPath(); g.arc(X, Y, R * .25, 0, 7); g.fill(); g.strokeStyle = FARBE.kante; g.lineWidth = .2 * s; g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke();
}
function turm(g, [x, y, k], s, ox, oy) {
  const X = (x - ox) * s, Y = (y - oy) * s, e = k / 2 * s;
  g.fillStyle = 'rgba(20,14,10,.5)'; g.fillRect(X - e + 2.5 * s, Y - e + 3.2 * s, 2 * e, 2 * e);
  const tri = (a, b, c, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill(); };
  const m = [X, Y]; tri([X - e, Y - e], [X + e, Y - e], m, '#dca07a'); tri([X - e, Y - e], [X - e, Y + e], m, '#c88a62'); tri([X + e, Y - e], [X + e, Y + e], m, '#9c6646'); tri([X - e, Y + e], [X + e, Y + e], m, '#8a5a3d');
  g.strokeStyle = FARBE.wzKante; g.lineWidth = .4 * s; g.strokeRect(X - e, Y - e, 2 * e, 2 * e);
}
function kachel(tx, ty) {
  const k = tx + ',' + ty; let c = kacheln.get(k);
  if (c) { kacheln.delete(k); kacheln.set(k, c); return c; }
  return null;
}
function kachelSofort(tx, ty) { const k = tx + ',' + ty; let c = kacheln.get(k); if (!c) { const t0 = spiel.profil.an ? performance.now() : 0; c = zeichneKachel(tx, ty); if (spiel.profil.an) { spiel.profil.kachelMs += performance.now() - t0; spiel.profil.kachelN++; } kacheln.set(k, c); while (kacheln.size > KACHEL_MAX) kacheln.delete(kacheln.keys().next().value); } return c; }

// ---------- Minikarte ----------
let miniBild; const MINI_S = 0.35;
function miniVorbereiten() {
  miniBild = document.createElement('canvas'); miniBild.width = Math.ceil(W * MINI_S); miniBild.height = Math.ceil(H * MINI_S);
  const g = miniBild.getContext('2d'); g.fillStyle = '#1c424b'; g.fillRect(0, 0, miniBild.width, miniBild.height);
  g.lineCap = g.lineJoin = 'round';
  for(const f of gardens.concat(fl))if(plantTint[f.t]){
   g.beginPath();pfad(g,f.p,MINI_S,0,0);g.fillStyle=f.t==='dry'?'#676740':'#42643f';g.fill()
  }
  for (const t of str) { if (t.c === 'footway' || t.c === 'path' || t.c === 'steps') continue; g.beginPath(); pfad(g, t.p, MINI_S, 0, 0); g.strokeStyle = '#c9b986'; g.lineWidth = Math.max(1.4, t.b * MINI_S * 1.6); g.stroke(); }
  for (const f of fl) { if (f.t !== 'platz') continue; g.beginPath(); pfad(g, f.p, MINI_S, 0, 0); g.fillStyle = '#e2d3a8'; g.fill(); }
  for (const b of geb) { g.beginPath(); pfad(g, b.p, MINI_S, 0, 0); g.fillStyle = b.m === 3 ? '#eb8a49' : '#3a6263'; g.fill(); }
  if (kern.length) { g.beginPath(); g.rect(0, 0, miniBild.width, miniBild.height); pfad(g, kern, MINI_S, 0, 0); g.closePath(); g.fillStyle = 'rgba(30,22,12,.45)'; g.fill('evenodd'); g.beginPath(); pfad(g, kern, MINI_S, 0, 0); g.closePath(); g.strokeStyle = '#f2e6c4'; g.lineWidth = 1.2; g.stroke(); }
  // The static background is also used by the full map. Keep a canvas if
  // ImageBitmap is unavailable or the browser cannot allocate the snapshot.
  if(typeof createImageBitmap==='function'){
   const source=miniBild;
   createImageBitmap(source).then(bitmap=>{
    if(miniBild===source)miniBild=bitmap;
    else bitmap.close()
   }).catch(()=>{})
  }
}
function zeichneOrt(o, X, Y) {
  // Stecknadel: Werkstatt mit Schlüssel, Polizia mit neutralem Schild (kein Wappen, kein Dienstsiegel) [A]
  const typ = o.typ || o.t, pol = typ === 'polizei';
  const nadel = pol ? '#4a6d8c' : '#e8792f', schildTxt = o.schild || (pol ? 'Polizia Municipale' : tr("Werkstatt","Garage","Officina")), txtF = pol ? '#d7e6f4' : '#ffd7a8';
  ctx.save(); ctx.translate(X, Y);
  ctx.fillStyle = 'rgba(20,14,10,.4)'; ctx.beginPath(); ctx.ellipse(2, 2, 7, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = nadel; ctx.strokeStyle = '#1a1618'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -8, -14, -14, -14, -26); ctx.arc(0, -26, 14, Math.PI, 0); ctx.bezierCurveTo(14, -14, 4, -8, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (pol) {
    // einfaches Rechteck-Abzeichen, keine Wappenform, keine Sterne, keine Schrift im Abzeichen
    ctx.lineWidth = 2; ctx.strokeRect(-6, -33, 12, 10); ctx.beginPath(); ctx.moveTo(-6, -28); ctx.lineTo(6, -28); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(5, -32); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -33, 3.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(-6, -19, 3.5, 0, 7); ctx.stroke();
  }
  ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center'; const b = ctx.measureText(schildTxt).width + 12;
  ctx.fillStyle = 'rgba(31,28,30,.82)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-b / 2, -60, b, 18, 9) : ctx.rect(-b / 2, -60, b, 18); ctx.fill(); ctx.fillStyle = txtF; ctx.fillText(schildTxt, 0, -47);
  ctx.restore();
}
function zeichneMini() {
  const m = $('mini'); const px = Math.round(116 * dpr); if (m.width !== px) { m.width = m.height = px; }
  const g = m.getContext('2d'); const z = 1.0 * dpr; // 1 css-px Mini = 1/0.35 m -> Sicht ~330 m
  g.fillStyle = '#3c372f'; g.fillRect(0, 0, px, px);
  const x=R.x*MINI_S-px/(2*z),y=R.y*MINI_S-px/(2*z);
  g.drawImage(miniBild,x,y,px/z,px/z,0,0,px,px);
  for (const o of (D.orte || [])) { const X = px / 2 + (o.c[0] - R.x) * MINI_S * z, Y = px / 2 + (o.c[1] - R.y) * MINI_S * z; if (X > 0 && Y > 0 && X < px && Y < px) { g.fillStyle = (o.typ || o.t) === 'polizei' ? '#4a6d8c' : '#e8792f'; g.strokeStyle = '#1a1618'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(X, Y, 4 * dpr, 0, 7); g.fill(); g.stroke(); } }
  drawMini(g,px);g.save(); g.translate(px / 2, px / 2); g.rotate(R.kurs); g.fillStyle = '#7fe0c0'; g.strokeStyle = '#1f1c1e'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.moveTo(7 * dpr, 0); g.lineTo(-5 * dpr, -5 * dpr); g.lineTo(-3 * dpr, 0); g.lineTo(-5 * dpr, 5 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();

}


// ================= V5 =================
function allesImKern(ox, oy, km) { return punktInPoly(ox, oy, kern) && punktInPoly(ox + km, oy, kern) && punktInPoly(ox, oy + km, kern) && punktInPoly(ox + km, oy + km, kern) && !kantenInRechteck(ox, oy, km); }
function kantenInRechteck(ox, oy, km) { for (let i = 0; i < kern.length; i += 2) { const x = kern[i], y = kern[i + 1]; if (x > ox && x < ox + km && y > oy && y < oy + km) return true; } return false; }
function imKern(x, y) { return !kern.length || punktInPoly(x, y, kern); }
// Umland (außerhalb des Kerns): Weinreben-Reihen und Olivenhaine, Felder 40 m, Art und Reihenrichtung per Hash (generiert nach [T] t944u, kein Luftbild)
function zeichneUmland(g, tx, ty, s, ox, oy, km) {
  if (!kern.length || (ox > kernBB[0] && oy > kernBB[1] && ox + km < kernBB[2] && oy + km < kernBB[3] && allesImKern(ox, oy, km))) return;
  g.save(); g.beginPath(); g.rect(0, 0, KACHEL_PX, KACHEL_PX); pfad(g, kern, s, ox, oy); g.closePath(); g.clip('evenodd');
  const F = 40; const cx0 = Math.floor(ox / F), cy0 = Math.floor(oy / F), cx1 = Math.floor((ox + km) / F), cy1 = Math.floor((oy + km) / F);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const u = hash(cx * 92821 + cy * 68917 + 11), x0 = (cx * F - ox) * s, y0 = (cy * F - oy) * s, w = F * s;
    g.save(); g.beginPath(); g.rect(x0 + .6 * s, y0 + .6 * s, w - 1.2 * s, w - 1.2 * s); g.clip();
    if (u < .55) { // Weinberg: Erde, Rebreihen alle 2,4 m, Reben als Punkte
      g.fillStyle = '#b89a68'; g.fillRect(x0, y0, w, w); const a = (hash(cx * 31 + cy * 57) < .5 ? 0 : Math.PI / 2) + (hash(cx * 7 + cy * 3) - .5) * .5;
      g.translate(x0 + w / 2, y0 + w / 2); g.rotate(a); g.fillStyle = '#5f6e2c'; g.strokeStyle = '#4c5a22'; g.lineWidth = .9 * s; g.setLineDash([.9 * s, .35 * s]);
      g.beginPath(); for (let r = -w; r < w; r += 2.4 * s) { g.moveTo(-w, r); g.lineTo(w, r); } g.stroke(); g.setLineDash([]);
    } else if (u < .93) { // Olivenhain: trockene Wiese, Bäume im 6-m-Raster mit Versatz
      g.fillStyle = '#a9a56a'; g.fillRect(x0, y0, w, w);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const h1 = hash(cx * 1009 + cy * 2003 + i * 37 + j * 101), x = x0 + (i * 6 + 2.5 + (h1 - .5) * 1.4) * s, y = y0 + (j * 6 + 2.5 + (hash(h1 * 1e7) - .5) * 1.4) * s, r = (1.6 + h1 * .9) * s;
        g.fillStyle = 'rgba(30,24,10,.32)'; g.beginPath(); g.arc(x + .6 * s, y + .7 * s, r, 0, 7); g.fill(); g.fillStyle = '#7d8a58'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#97a372'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .45, 0, 7); g.fill(); }
    } else { g.fillStyle = '#b3ad72'; g.fillRect(x0, y0, w, w); }
    g.restore();
  }
  g.restore();
}
// Dachszenen in Draufsicht, fiktive generische Figuren, keine Schrift/Logos [A]
function figur(g, x, y, a, s, kleid, haar = '#3a2a20', haut = '#d9a47c') { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(20,14,10,.35)'; g.beginPath(); g.ellipse(.08 * s, .1 * s, .30 * s, .22 * s, 0, 0, 7); g.fill();
  g.fillStyle = kleid; g.beginPath(); g.ellipse(0, 0, .24 * s, .32 * s, 0, 0, 7); g.fill();
  g.strokeStyle = '#1a1410'; g.lineWidth = Math.max(.06, .08 * s); g.stroke();
  g.fillStyle = haut; g.beginPath(); g.arc(0, 0, .13 * s, 0, 7); g.fill(); g.strokeStyle = '#1a1410'; g.lineWidth = Math.max(.04, .05 * s); g.stroke();
  g.fillStyle = haar; g.beginPath(); g.arc(-.03 * s, 0, .11 * s, Math.PI * .5, Math.PI * 1.5); g.fill(); g.restore(); }
function zeichneDachszene(g, d, s, ox, oy) {
  // V6: Szene etwas größer und mit Kontrastplatte, damit sie bei Fahrzoom erkennbar bleibt; Dachzeichnung unverändert [A]
  const X = (d.c[0] - ox) * s, Y = (d.c[1] - oy) * s, m = d.g / 3 * 1.35; g.save(); g.translate(X, Y); g.rotate(d.r);
  // V6.1 (G): keine Kreisplatte mehr; die Szene sitzt direkt auf dem weißen Flachdach
  g.strokeStyle = '#2a2420';
  g.scale(m, m); g.lineWidth = .08 * s; g.strokeStyle = '#2a2420';
  const h1 = (k) => hash(Math.round(d.c[0] * 10) * 31 + Math.round(d.c[1] * 10) * 17 + k);
  const KL = ['#d9534f', '#3a7bd5', '#f0c419', '#5cb85c', '#e67e22', '#9b59b6', '#ecf0f1', '#1abc9c'];
  switch (d.s) {
    case 'liege': { g.fillStyle = '#f4f1e6'; g.fillRect(-1.0 * s, -.35 * s, 2.0 * s, .7 * s); g.strokeRect(-1.0 * s, -.35 * s, 2.0 * s, .7 * s); g.fillStyle = '#3a7bd5'; for (let k = 0; k < 5; k++) g.fillRect((-1 + k * .4) * s, -.35 * s, .2 * s, .7 * s);
      g.fillStyle = '#d9a47c'; g.beginPath(); g.ellipse(-.1 * s, 0, .75 * s, .18 * s, 0, 0, 7); g.fill(); g.fillStyle = '#d9534f'; g.fillRect(-.15 * s, -.17 * s, .35 * s, .34 * s); g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(-.8 * s, 0, .15 * s, 0, 7); g.fill();
      g.globalAlpha = .85; for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f4f1e6' : '#e67e22'; g.beginPath(); g.moveTo(1.3 * s, .9 * s); g.arc(1.3 * s, .9 * s, .9 * s, k * .785, (k + 1) * .785); g.fill(); } g.globalAlpha = 1; break; }
    case 'grill': { g.fillStyle = '#2b2b2f'; g.beginPath(); g.arc(0, 0, .4 * s, 0, 7); g.fill(); g.fillStyle = '#e8572a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc((h1(k) - .5) * .5 * s, (h1(k + 9) - .5) * .5 * s, .07 * s, 0, 7); g.fill(); }
      g.strokeStyle = '#999'; g.lineWidth = .03 * s; g.beginPath(); for (let k = -3; k <= 3; k++) { g.moveTo(-.35 * s, k * .1 * s); g.lineTo(.35 * s, k * .1 * s); } g.stroke(); g.fillStyle = 'rgba(220,220,220,.35)'; g.beginPath(); g.arc(.5 * s, -.6 * s, .4 * s, 0, 7); g.arc(.9 * s, -1.0 * s, .3 * s, 0, 7); g.fill();
      g.fillStyle = '#b5895a'; g.fillRect(-1.6 * s, .6 * s, 1.0 * s, .6 * s); for (let k = 0; k < 3; k++) figur(g, Math.cos(k * 2.1 + 1) * 1.0 * s, Math.sin(k * 2.1 + 1) * 1.0 * s, k * 2.1 + 1 + Math.PI, s, KL[(k + 2) % 8]); break; }
    case 'party': { g.strokeStyle = '#2a2420'; g.lineWidth = .03 * s; g.beginPath(); g.moveTo(-1.8 * s, -1.4 * s); for (let k = 1; k <= 6; k++) g.lineTo((-1.8 + k * .6) * s, (k % 2 ? -1.0 : -1.4) * s); g.stroke();
      for (let k = 0; k <= 6; k++) { g.fillStyle = KL[k % 8]; g.beginPath(); g.arc((-1.8 + k * .6) * s, (k % 2 ? -1.0 : -1.4) * s, .09 * s, 0, 7); g.fill(); }
      g.fillStyle = '#f4f1e6'; g.fillRect(-.5 * s, -.3 * s, 1.0 * s, .6 * s); g.strokeRect(-.5 * s, -.3 * s, 1.0 * s, .6 * s); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#3e8a5a' : '#8e2b2b'; g.beginPath(); g.arc((-.3 + k * .2) * s, 0, .06 * s, 0, 7); g.fill(); }
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + h1(k) * .4, rr = 1.1 + h1(k + 3) * .5; figur(g, Math.cos(a) * rr * s, Math.sin(a) * rr * s, a + Math.PI + (h1(k + 5) - .5), s, KL[k % 8], ['#3a2a20', '#d8b25a', '#1c1c1c', '#8a4b2a'][k % 4]); } break; }
    case 'waesche': { g.strokeStyle = '#555'; g.lineWidth = .03 * s; for (const yy of [-.6, .6]) { g.beginPath(); g.moveTo(-1.8 * s, yy * s); g.lineTo(1.8 * s, yy * s); g.stroke(); for (let k = 0; k < 6; k++) { g.fillStyle = KL[(k + (yy > 0 ? 3 : 0)) % 8]; const w = (.3 + h1(k + yy * 10) * .3) * s; g.fillRect((-1.6 + k * .58) * s, yy * s, w, (.35 + h1(k * 3) * .3) * s); } }
      g.fillStyle = '#c7b7a0'; g.beginPath(); g.ellipse(1.6 * s, 1.3 * s, .35 * s, .25 * s, 0, 0, 7); g.fill(); g.stroke(); break; }
    case 'tauben': { g.fillStyle = '#8a6a48'; g.fillRect(-1.0 * s, -.7 * s, 1.4 * s, 1.0 * s); g.strokeRect(-1.0 * s, -.7 * s, 1.4 * s, 1.0 * s); g.strokeStyle = '#5a4630'; g.beginPath(); for (let k = 1; k < 4; k++) { g.moveTo((-1 + k * .35) * s, -.7 * s); g.lineTo((-1 + k * .35) * s, .3 * s); } g.stroke();
      for (let k = 0; k < 7; k++) { const x = (h1(k) * 3.2 - 1.6) * s, y = (h1(k + 20) * 2.2 - .4) * s, a = h1(k + 40) * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = k % 3 ? '#9aa0a8' : '#c8ccd2'; g.beginPath(); g.ellipse(0, 0, .17 * s, .09 * s, 0, 0, 7); g.fill(); g.fillStyle = '#5c6470'; g.beginPath(); g.arc(.15 * s, 0, .05 * s, 0, 7); g.fill(); g.restore(); } break; }
    case 'nonna': { g.fillStyle = '#7a5434'; g.fillRect(-.35 * s, -.35 * s, .7 * s, .7 * s); g.strokeRect(-.35 * s, -.35 * s, .7 * s, .7 * s); g.fillRect(-.45 * s, -.35 * s, .12 * s, .7 * s);
      figur(g, 0, 0, 0, s, '#1f1f24', '#c9c9c9', '#e0b090'); g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(.9 * s, .1 * s, .3 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#6b3f22'; g.beginPath(); g.arc(.9 * s, .1 * s, .08 * s, 0, 7); g.fill();
      for (let k = 0; k < 3; k++) { g.fillStyle = '#b5552f'; g.beginPath(); g.arc((-1.2 + k * .45) * s, 1.0 * s, .18 * s, 0, 7); g.fill(); g.fillStyle = '#d94a6a'; g.beginPath(); g.arc((-1.2 + k * .45) * s, 1.0 * s, .1 * s, 0, 7); g.fill(); } break; }
    case 'tomaten': { for (let b = 0; b < 2; b++) { g.fillStyle = '#c9a06a'; g.fillRect((-1.6 + b * 1.7) * s, -.5 * s, 1.4 * s, 1.0 * s); g.strokeRect((-1.6 + b * 1.7) * s, -.5 * s, 1.4 * s, 1.0 * s);
        g.fillStyle = '#b5281e'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc((-1.48 + b * 1.7 + i * .22) * s, (-.38 + j * .25) * s, .08 * s, 0, 7); g.fill(); } }
      for (let k = 0; k < 5; k++) { g.fillStyle = '#a0522d'; g.beginPath(); g.arc((-1.5 + k * .7) * s, 1.0 * s, .22 * s, 0, 7); g.fill(); g.fillStyle = k % 2 ? '#4f7f3a' : '#6a9a45'; g.beginPath(); g.arc((-1.5 + k * .7) * s, 1.0 * s, .16 * s, 0, 7); g.fill(); } break; }
    case 'katze': { // V6.1 Korr. 16:16 [T]: keine Kreisplatte/Ring unter der Katze (sie sitzt direkt auf dem weißen Dach)
      g.fillStyle = '#e08a3a'; g.beginPath(); g.ellipse(.1 * s, -.05 * s, .28 * s, .2 * s, .4, 0, 7); g.fill(); g.beginPath(); g.arc(.32 * s, .1 * s, .12 * s, 0, 7); g.fill(); g.strokeStyle = '#e08a3a'; g.lineWidth = .06 * s; g.beginPath(); g.arc(-.05 * s, .1 * s, .25 * s, 1.5, 3.2); g.stroke();
      g.fillStyle = '#c9a45a'; g.beginPath(); g.arc(1.1 * s, .7 * s, .2 * s, 0, 7); g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = .05 * s; g.stroke(); break; }   // Futternapf klein, braun (nicht wie ein Wassertank)
  }
  g.restore();
}
// ---------- V5: parkende Autos (wechselnde Belegung, auch vor Geschäften) und Menschen vor Bars ----------
let parker = [], gitterPark, menschen = [], menschKoll = [];
let seed = 1; const zufall = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const DICHTE = { corso: 21, sonst: 108, gasseAnteil: .58 };   // m Straßenlänge je Zufallsparker [A], Slotabstand ca. 6 m; Gassenslots: 58 % belegt [A]
let nachbarnKern = null;
function alleZieleErreichbar(gesperrt) {
  const G = D.graph; if (!nachbarnKern) { nachbarnKern = G.knoten.map(() => []); G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i]) { nachbarnKern[e.a].push([e.b, i]); nachbarnKern[e.b].push([e.a, i]); } }); }
  const gesehen = new Uint8Array(G.knoten.length), st = [V5.startknoten]; gesehen[V5.startknoten] = 1;
  while (st.length) { const u = st.pop(); for (const [v, i] of nachbarnKern[u]) if (!gesehen[v] && !gesperrt.has(i)) { gesehen[v] = 1; st.push(v); } }
  return V5.ziele.every((z) => !z.basis || gesehen[z.k]);
}
const repeatable=new URLSearchParams(optionsQuery).has('seed');
let lastParked=new Set(repeatable?[]:loadParking());
function loadParking(){try{return JSON.parse(localStorage.getItem('sr7.parked'))||[]}catch{return []}}
const bay=(x,y)=>x+'/'+y;
// A bay is a rotated rectangle, never just a point. Intersect every nearby
// facade segment in the car's local axes, including mirrors and bumper.
function bodyClear(x,y,k){
 const c=Math.cos(k),s=Math.sin(k),L=2.01,W=1.03;
 function hits(q){
  const bb=q.bb;
  if(bb[0]>x+2.3||bb[2]<x-2.3||bb[1]>y+2.3||bb[3]<y-2.3)return false;
  const p=q.p;
  if(punktInPoly(x,y,p))return true;
  let a=p[p.length-2]-x,b=p[p.length-1]-y,u=a*c+b*s,v=b*c-a*s;
  for(let i=0;i<p.length;i+=2){
   a=p[i]-x;b=p[i+1]-y;
   const U=a*c+b*s,V=b*c-a*s,dx=U-u,dy=V-v;
   // Separating axes of the two box sides and the segment normal.
   if(Math.min(u,U)<=L&&Math.max(u,U)>=-L&&Math.min(v,V)<=W&&Math.max(v,V)>=-W&&
      Math.abs(u*dy-v*dx)<=L*Math.abs(dy)+W*Math.abs(dx))return true;
   u=U;v=V
  }
  return false
 }
 for(const i of ausGitter(gitterGeb,x-2.3,y-2.3,x+2.3,y+2.3))if(hits(geb[i]))return false;
 for(const i of ausGitter(roofGrid,x-2.3,y-2.3,x+2.3,y+2.3))if(hits(roofs[i]))return false;
 return true
}
// A wall south of an otherwise valid parking bay may hide most of the
// car in the fixed projection. Keep the driver's view of obstacles open.
const parkingChecks=new Map();
function usableBay(x,y,k){
 if(onPortal(x,y,2.4))return false;
 const id=bay(x,y)+'/'+k;
 if(parkingChecks.has(id))return parkingChecks.get(id);
 let ok=bodyClear(x,y,k);
 if(ok){
  const c=Math.cos(k),s=Math.sin(k),base=quota(x,y);
  let hidden=0;
  check:for(const t of [-1.4,0,1.4])for(const w of [-.54,0,.54]){
   const u=x+t*c-w*s,v=y+t*s+w*c;
   for(let d=.13;d<5;d+=.3){
    const q=roofAt(u,v+d);
    if(!q||d>.22*((q.baseZ-base)*1.82+q.eave-q.baseZ)+.29)continue;
    if(++hidden>=4){ok=false;break check}
    break
   }
  }
 }
 parkingChecks.set(id,ok);
 return ok
}
function fitBay(x,y,k){
 const c=Math.cos(k),s=Math.sin(k);
 for(const offset of [0,.16,-.16,.32,-.32,.46,-.46]){
  const X=x-s*offset,Y=y+c*offset;
  if(usableBay(X,Y,k))return [X,Y]
 }
}
function fitLane(x,y,k,id){
 const p=D.graph.kanten[id].p;
 const c=Math.cos(k),s=Math.sin(k);
 for(const d of [0,2.4,-2.4,4.8,-4.8,7.2,-7.2]){
  const X=x+d*c,Y=y+d*s;
  if(d){
   // Move obstructions only along their own road segment, never across junctions.
   if(Math.hypot(X-p[0],Y-p[1])<6||Math.hypot(X-p.at(-2),Y-p.at(-1))<6)continue;
   let aligned=false;
   for(let i=2;i<p.length;i+=2){
    if(abstandSeg(X,Y,p[i-2],p[i-1],p[i],p[i+1])[0]<.35&&
       Math.abs(Math.sin(k-Math.atan2(p[i+1]-p[i-1],p[i]-p[i-2])))<.14){aligned=true;break}
   }
   if(!aligned)continue
  }
  const pos=fitBay(X,Y,k);
  if(pos)return pos
 }
}
function prepareStreets(){
 const {corso,original}=streets;
 // Move old pavement activity off the corrected travel and parking lanes.
 const clear=[];
 function seating(x,y,r){
  const pos=original.near(x,y);
  if(pos.d>10)return [x,y];
  const sign=pos.z>0?1:-1;
  for(const a of [sign,-sign]){
   for(const t of [0,-1.8,1.8,3.8,-3.8,6,-6,8.5,-8.5]){
    const p=corso.at(pos.h+t,a>0?9.35:-(3.26+r+.72));
    if(abstandGeb(p.x,p.y)<r+.26||aufFahrbahn(p.x,p.y,-r)||clear.some(([x,y,w])=>Math.hypot(p.x-x,p.y-y)<w+r+.18))continue;
    clear.push([p.x,p.y,r]);return [p.x,p.y]
   }
  }
 }
 VITA.spots=VITA.spots.flatMap(([x,y,k,r,n])=>{
  const p=seating(x,y,r);return p?[[...p,k,r,n]]:[]
 });
 V5.menschen=V5.menschen.flatMap(m=>{
  const c=seating(...m.c,.48);return c?[{...m,c}]:[]
 });
 // The same bay envelope is used by parking, traffic and both renderers.
 streets.layout(({x,y,k,id})=>{
  if(!imKern(x,y)||!usableBay(x,y,k)||coveredAt({x,y})||Math.hypot(x-D.start[0],y-D.start[1])<10)return false;
  const u=Math.cos(k),v=Math.sin(k);
  if(VITA.spots.some(q=>Math.hypot(q[0]-x,q[1]-y)<2.2+q[3]))return false;
  for(const j of ausGitter(gitterStr,x-6,y-6,x+6,y+6)){
   const t=str[j];if(j===id||!FAHR_KLASSEN.has(t.c)||t.d)continue;
   for(let i=2;i<t.p.length;i+=2){
    for(let d=-1.52;d<=1.53;d+=1.52)
     if(abstandSeg(x+d*u,y+d*v,t.p[i-2],t.p[i-1],t.p[i],t.p[i+1])[0]<t.b/2+.92)return false
   }
  }
  return true
 })
}
let safeParking;
function parkingPlan(){
 if(safeParking)return safeParking;
 const regular=[],lanes=[],front=[];
 // Old point data also included cars far outside the road on walks or
 // private courtyards. Retain curbside positions or actual parking lots.
 function curbside(x,y,a){
  if(fl.some(f=>f.t==='parking'&&punktInPoly(x,y,f.p)))return true;
  for(let j of ausGitter(gitterStr,x-7,y-7,x+7,y+7)){
   const r=str[j];if(!FAHR_KLASSEN.has(r.c)||r.d)continue;
   for(let i=2;i<r.p.length;i+=2){
    const d=abstandSeg(x,y,r.p[i-2],r.p[i-1],r.p[i],r.p[i+1])[0];
    const k=Math.atan2(r.p[i+1]-r.p[i-1],r.p[i]-r.p[i-2]);
    if(d<=r.b/2+1.52-2*Math.abs(Math.sin(k-a)))return true
   }
  }
  return false
 }
 const remapped=(x,y,k)=>streets.replaced(x,y)||!curbside(x,y,k)||streets.bays.some(p=>Math.abs(x-p.x)<5&&Math.abs(y-p.y)<5&&Math.hypot(x-p.x,y-p.y)<5);
 const surveyed=streets.bays.map(b=>[b.x,b.y,b.k,+(b.id===104),b]);
 const rows=V5.slots.map(([x,y,k,corso])=>{
  if(remapped(x,y,k))return null;
  const p=fitBay(x,y,k);
  if(p){const row=[...p,k,corso];regular.push(row);return row}
 });
 function alternative(x,y,corso){
  let nearest=null,r2=36*36;
  for(const q of regular){
   if(corso!==undefined&&q[3]!==corso)continue;
   const d=(q[0]-x)**2+(q[1]-y)**2;
   if(d<r2){r2=d;nearest=q}
  }
  return nearest
 }
 for(let i=0;i<rows.length;i++)if(rows[i]===undefined){
  const [x,y,,corso]=V5.slots[i];rows[i]=alternative(x,y,corso)
 }
 for(const {c:[x,y],k} of V5.poi_autos){
  if(remapped(x,y,k))continue;
  const p=fitBay(x,y,k);
  front.push(p?[...p,k]:alternative(x,y))
 }
 for(const [x,y,k,id] of V5.gassen_slots||[]){
  const p=fitLane(x,y,k,id);
  if(p)lanes.push([...p,k,id])
 }
 parkingChecks.clear();
 // Preserve the planned density even where a bay had to be dropped.
 const laneChance=Math.min(1,DICHTE.gasseAnteil*(V5.gassen_slots?.length||0)/Math.max(1,lanes.length));
 return safeParking={regular:regular.concat(surveyed),surveyed,rows,front,lanes,laneChance}
}
function shuffle(list){
 const a=list.slice();
 for(let i=a.length-1;i>0;i--){let j=Math.floor(zufall()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function indexParking(){
 gitterPark=neuesGitter();
 parker.forEach((o,i)=>insGitter(gitterPark,[o.x-2.4,o.y-2.4,o.x+2.4,o.y+2.4],i,0));
 spiel.parker=parker
}
function storeParking(){
 if(repeatable)return;
 lastParked=new Set(parker.map(o=>bay(o.x,o.y)));
 save('parked',[...lastParked])
}
// Während der Übergabe wechseln nur freie Stellplätze außerhalb des Bildes.
// Kreuzungen, Tore, laufende Ziele, Münzen und die Zufahrten der Streifen bleiben frei.
function changeParking(){
 const outside=(x,y)=>Math.hypot(x-kam.x,y-kam.y)>Math.max(85,Math.hypot(vw,vh)/kam.z*.65);
 const saved=parker,spare=shuffle(saved.filter(o=>!o.gasse&&!o.street&&outside(o.x,o.y))).slice(0,Math.floor(saved.length*.36));
 if(!spare.length)return;
 const avoid=[...places,...shops,...game.sights,...(game.delivery?.post?[game.delivery.post]:[]),...muenzen,...game.cops,...autos,game.club,R];
 const changes=new Map(),placed=[];
 for(const [x,y,k,corso,slot] of shuffle(parkingPlan().regular)){
  if(slot)continue;
  if(!spare.length)break;
  if(!outside(x,y)||Math.hypot(x-D.start[0],y-D.start[1])<10||lastParked.has(bay(x,y)))continue;
  if(avoid.some(q=>Math.abs(q.x-x)<6&&Math.abs(q.y-y)<6))continue;
  if(VITA.spots.some(t=>Math.hypot(x-t[0],y-t[1])<2.1+t[3]))continue;
  const near=o=>Math.abs(o.x-x)<5.5&&Math.abs(o.y-y)<5.5&&Math.hypot(o.x-x,o.y-y)<5.5;
  if(saved.some(near)||placed.some(near))continue;
  const old=spare.pop(),next={x,y,k,farbe:old.farbe,corso:!!corso};
  placed.push(next);changes.set(old,next)
 }
 // Turn over occupied surveyed bays locally, never draining a whole street.
 const stock=parkingPlan().surveyed;
 for(const o of saved){
  if(!o.street||!outside(o.x,o.y)||zufall()>.31)continue;
  const choices=stock.filter(([x,y,k,c,b])=>b.id===o.street&&Math.abs(b.h-o.station)<55&&
   outside(x,y)&&!lastParked.has(bay(x,y)));
  for(const [x,y,k,corso,b] of shuffle(choices)){
   if(Math.hypot(x-D.start[0],y-D.start[1])<10||avoid.some(q=>Math.abs(q.x-x)<5&&Math.abs(q.y-y)<5))continue;
   const near=z=>Math.abs(z.x-x)<6&&Math.abs(z.y-y)<6&&parkingConflict(b,z);
   if(saved.some(near)||placed.some(near))continue;
   const next={x,y,k,farbe:o.farbe,corso:!!corso,street:b.id,station:b.h,sideOfRoad:b.side};
   changes.set(o,next);placed.push(next);break
  }
 }
 parker=saved.map(q=>changes.get(q)||q);
 const ok=fahrFlut();
 if([...places,...shops,...game.sights,game.club].some(q=>!ok[q.i])||!fahrErreicht(ok,R.x,R.y)){parker=saved;return}
 indexParking();fahrG.ok=ok;
 fahrG.frei=fahrG.reserve.filter(q=>!inParkerFlache(q.x,q.y,MUENZE.abParker)&&fahrErreicht(ok,q.x,q.y));
 game.hunt=0;storeParking()
}
function parkingConflict(p,o){
 const x=o.x-p.x,y=o.y-p.y;
 if(Math.abs(x)>5.5||Math.abs(y)>5.5)return false;
 if(!o.street)return Math.hypot(x,y)<5.5;
 const c=Math.cos(p.k),s=Math.sin(p.k),u=Math.cos(o.k),v=Math.sin(o.k);
 const a=Math.abs(c*u+s*v),b=Math.abs(c*v-s*u);
 return Math.abs(x*c+y*s)<2.07*(1+a)+1.08*b&&Math.abs(y*c-x*s)<1.08*(1+a)+2.07*b&&
        Math.abs(x*u+y*v)<2.07*(1+a)+1.08*b&&Math.abs(y*u-x*v)<1.08*(1+a)+2.07*b
}
function weltVerteilen(sd){
 seed=(sd>>>0)||1;spiel.seed=seed;parker=[];
 const occupied=(x,y)=>lastParked.has(bay(x,y))||Math.hypot(x-D.start[0],y-D.start[1])<10||
   VITA.spots.some(t=>Math.hypot(x-t[0],y-t[1])<2.1+t[3])||
   parker.some(o=>Math.hypot(o.x-x,o.y-y)<5.5);
 const color=()=>AUTOFARBEN[Math.floor(zufall()*AUTOFARBEN.length)];
 const ohneZ=/[?&]parker=0/.test(optionsQuery);
 const bays=ohneZ?null:parkingPlan();
 if(!ohneZ){
  // Give each continuous row its own turnover budget. An independent
  // stream keeps unrelated gameplay randomisation stable as the map evolves.
  const prior=seed;
  const groups=new Map();
  for(const row of bays.surveyed){
   const b=row[4],zone=b.id===446&&b.h>=180&&b.h<=203?'crew':Math.floor(b.h/(b.id===104?41:b.id===2?34:49));
   const id=b.id+'#'+b.side+'#'+zone;
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(row)
  }
  for(const group of groups.values()){
   const {id,rate}=group[0][4],core=id===104||id===2||id===446;
   // Reserve enough empty stalls for the next run. Sample per block so a
   // row is still lively after the previous run's cars have been excluded.
   const fraction=id===104?.452:id===2?Math.min(.485,rate):id===446?.345:rate;
   let remaining=core?Math.max(1,Math.floor(group.length*fraction+zufall())):group.length;
   for(const [x,y,k,corso,b] of shuffle(group)){
    if(!remaining)break;
    if(lastParked.has(bay(x,y))||Math.hypot(x-D.start[0],y-D.start[1])<10||
       (!core&&zufall()>fraction)||parker.some(o=>parkingConflict(b,o)))continue;
    parker.push({x,y,k,farbe:color(),corso:!!corso,street:b.id,station:b.h,sideOfRoad:b.side});
    remaining--
   }
  }
  seed=prior;
  for(const row of shuffle(bays.front)){
   if(zufall()<.76&&row&&!occupied(row[0],row[1]))parker.push({x:row[0],y:row[1],k:row[2],farbe:color()})
  }
  for(const row of shuffle(bays.rows)){
   const r=zufall();if(!row)continue;
   const [x,y,k,corso]=row,chance=6/(corso?DICHTE.corso:DICHTE.sonst);
   if(r<chance&&!occupied(x,y))parker.push({x,y,k,farbe:color(),corso:!!corso})
  }
 }
 const gesperrt=new Set();let abgelehnt=0;
 for(const [x,y,k,kante] of ohneZ?[]:shuffle(bays.lanes)){
   if(zufall()>=bays.laneChance||gesperrt.has(kante)||occupied(x,y))continue;
   gesperrt.add(kante);
   if(alleZieleErreichbar(gesperrt))parker.push({x,y,k,farbe:color(),kante,gasse:true});
   else{gesperrt.delete(kante);abgelehnt++}
 }
 spiel.gesperrteGassen=gesperrt.size;spiel.gassenAbgelehnt=abgelehnt;
 indexParking();
  menschen = V5.menschen.map((m) => ({ x: m.c[0], y: m.c[1], k: m.k, f: m.f }));
  // V6.1 Korr. 13:49: Eine Personengruppe (Nachbarn < 2,8 m) stößt als geschlossene Kette (Kapsel zwischen den Mittelpunkten), damit der Roller
  // nicht in die Kerbe zwischen zwei Personen gedrückt wird und dort klemmt. Einzelne Personen bleiben Kreise (0,7 m) [A].
  menschKollBauen();
  spiel.parker = parker; spiel.menschen = menschen;
  muenzenVerteilen();
}
function menschKollBauen() { menschKoll = menschen.map((m) => [m.x, m.y, m.x, m.y]);
  for (let i = 0; i < menschen.length; i++) for (let j = i + 1; j < menschen.length; j++) { const u = menschen[i], v = menschen[j]; if (Math.hypot(u.x - v.x, u.y - v.y) < 2.8) menschKoll.push([u.x, u.y, v.x, v.y]); }
  // Person dicht an der Hauswand (< 1,9 m): Kapsel bis zur Wand, sonst bildet der Kreis mit der Wand eine spitze Kerbe, in der der Roller klemmt
  for (const m of menschen) { let best = 1.9, qb = null; for (const i of ausGitter(gitterGeb, m.x - 2, m.y - 2, m.x + 2, m.y + 2)) { for (const p of geb[i].kr) for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(m.x, m.y, p[k], p[k + 1], p[j], p[j + 1]); if (d < best) { best = d; qb = [qx, qy]; } } }
    if (qb) menschKoll.push([m.x, m.y, qb[0], qb[1]]); }
  spiel.menschKoll = menschKoll; }
spiel.menschenNeu = () => menschKollBauen(); // nur Test: nach Änderung von spiel.menschen
// Kreis (Roller) gegen gedrehtes Rechteck: nächster Punkt
function rechteckPunkt(o, x, y, hl, hb) { const c = Math.cos(o.k), s = Math.sin(o.k), dx = x - o.x, dy = y - o.y; const u = dx * c + dy * s, v = -dx * s + dy * c; const cu = Math.max(-hl, Math.min(hl, u)), cv2 = Math.max(-hb, Math.min(hb, v)); return [o.x + cu * c - cv2 * s, o.y + cu * s + cv2 * c, Math.abs(u) <= hl && Math.abs(v) <= hb]; }
let hindNx = 0, hindNy = 0; // V6.1 Korr. 13:49: Summe der Stoßnormalen von Parkern, Personen, KI-Autos und Rand (für das Anlegen wie an einer Wand)
// Evaluate contacts before resolving the impulse. One impact can touch several
// building segments or vehicles, but it can take at most one life per step.
const frontalSpeed=10/3.6;
function frontalImpact(type,nx,ny,otherNormal=0){
  if(game.hit||game.screen!=='run')return;
  const toward=-(R.vx*nx+R.vy*ny);
  if(toward<frontalSpeed||toward+otherNormal<frontalSpeed)return;
  // Both the front wheel and actual motion must point into the obstacle.
  // This excludes reverse manoeuvres, side swipes and being pushed from behind.
  if(toward<Math.SQRT1_2*Math.hypot(R.vx,R.vy)||
    -(Math.cos(R.kurs)*nx+Math.sin(R.kurs)*ny)<Math.SQRT1_2)return;
  game.hit=true;game.impact={type,nx,ny}
}
function hindernisKollision() {
  let getroffen = false;
  for (const i of ausGitter(gitterPark, R.x - 3, R.y - 3, R.x + 3, R.y + 3)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, R.x, R.y, 1.95, .85); let nx = R.x - qx, ny = R.y - qy, d = Math.hypot(nx, ny);
    if (d < ROLLER_R || innen) { if (innen || d < 1e-6) { const c = Math.cos(o.k + Math.PI / 2), s = Math.sin(o.k + Math.PI / 2); const sg = ((R.x - o.x) * c + (R.y - o.y) * s) >= 0 ? 1 : -1; nx = c * sg; ny = s * sg; d = 0; } else { nx /= d; ny /= d; }
      frontalImpact('parked',nx,ny);
      const tief = innen ? ROLLER_R + .85 : ROLLER_R - d; R.x += nx * (tief + .005); R.y += ny * (tief + .005); const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; } hindNx += nx; hindNy += ny; getroffen = true; } }
  for(const [ax,ay,bx,by] of menschKoll){
    if(Math.abs(R.x-ax)>4&&Math.abs(R.x-bx)>4||Math.abs(R.y-ay)>4&&Math.abs(R.y-by)>4)continue;
    const [d,qx,qy]=abstandSeg(R.x,R.y,ax,ay,bx,by);
    if(d>=ROLLER_R+.7)continue;
    // The lines linking bystanders to each other or a wall only prevent trapping.
    // Count a hit on the actual person using the closing speed, not sliding speed.
    let nx=R.x-qx,ny=R.y-qy;
    if(d<1e-6){
      const speed=Math.hypot(R.vx,R.vy);
      nx=speed?-R.vx/speed:1;ny=speed?-R.vy/speed:0
    }else{nx/=d;ny/=d}
    const vn=R.vx*nx+R.vy*ny;
    if(ax===bx&&ay===by)frontalImpact('person',nx,ny);
    R.x=qx+nx*(ROLLER_R+.705);R.y=qy+ny*(ROLLER_R+.705);
    if(vn<0){R.vx-=vn*nx;R.vy-=vn*ny}
    hindNx+=nx;hindNy+=ny;getroffen=true
  }
  if(onPortal(R.x,R.y,ROLLER_R)){
   const {x,y,r}=sanGiorgio;
   const d=Math.hypot(R.x-x,R.y-y),u=d?(R.x-x)/d:1,v=d?(R.y-y)/d:0,normal=R.vx*u+R.vy*v;
   frontalImpact('wall',u,v);
   R.x=x+(r+ROLLER_R+.005)*u;R.y=y+(r+ROLLER_R+.005)*v;
   if(normal<0){R.vx-=normal*u;R.vy-=normal*v}
   hindNx+=u;hindNy+=v;getroffen=true
  }
  for(const [x,y,a,r] of VITA.spots){
   if(Math.abs(x-R.x)>2.5||Math.abs(y-R.y)>2.5)continue;
   const d=Math.hypot(R.x-x,R.y-y),t=r+ROLLER_R-.1;
   if(d>=t)continue;
   const u=d?(R.x-x)/d:1,v=d?(R.y-y)/d:0,normal=R.vx*u+R.vy*v;
   R.x=x+t*u;R.y=y+t*v;
   if(normal<0){R.vx-=normal*u;R.vy-=normal*v}
   hindNx+=u;hindNy+=v;getroffen=true
  }
  // Spielfeldrand: wie eine Wand (Anstoß, Gleiten)
  if (kern.length && !punktInPoly(R.x, R.y, kern)) { let best = 1e9, bx = 0, by = 0; for (let i = 0, j = kern.length - 2; i < kern.length; j = i, i += 2) { const [d, qx, qy] = abstandSeg(R.x, R.y, kern[j], kern[j + 1], kern[i], kern[i + 1]); if (d < best) { best = d; bx = qx; by = qy; } }
    const nx = (bx - R.x) / (best || 1), ny = (by - R.y) / (best || 1); R.x = bx + nx * .05; R.y = by + ny * .05; const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; } hindNx += nx; hindNy += ny; getroffen = true; spiel.randKontakte = (spiel.randKontakte || 0) + 1; }
  return getroffen;
}
function zeichneParker(o) { zeichneAuto({ x: o.x, y: o.y, kurs: o.k, farbe: o.farbe, typ: 'auto', geparkt: true }); }
// V6.1 (B): Mensch in Draufsicht, gut erkennbar [A]: Schlagschatten (Licht oben links, Schatten nach unten rechts), Schultern, Arme mit Händen, Kopf mit Haaren.
// Größe bewusst überhöht (Schulterbreite 1,8 m statt ca. 0,5 m, Kopf 0,75 m); Fußabdruck 1,05 m Radius, Mindestabstand der Mittelpunkte 2,7 m (baue_v61.py).
const MENSCH_MASS = 1.5; // Überhöhung gegenüber den Zeichenmaßen unten: Schultern 1,8 m, Kopf 0,75 m, Fußabdruck 1,05 m Radius
const MENSCH_FARBEN = ['#d9534f', '#3a7bd5', '#f0c419', '#5cb85c', '#e67e22', '#ecf0f1'], MENSCH_HAAR = ['#3a2a20', '#1c1c1c', '#c9c9c9', '#8a4b2a', '#d8b25a', '#3a2a20'], MENSCH_HAUT = ['#e0b08a', '#c68c63', '#e8c3a0', '#a86f4a', '#d9a47c', '#f0cfb0'];
function zeichneMensch(m,guest=-1,wave=0,look=0) {
  // People and terrace guests share the same silhouettes. Only the hands of
  // guests move separately. Reuse 6 street and up to 12 seated portraits.
  const table=guest>=0,i=table?guest%12:m.f%6,k=table?6+i:i;
  const set=zeichneMensch.cache??(zeichneMensch.cache=[]);
  if(!set[k]){
    const g=buf(90,114),edge='#211925',skin=table?['#ffc992','#c98256','#e99861'][i%3]:MENSCH_HAUT[i];
    const hair=table?['#50332a','#251b26','#ead9ba','#ad512d'][i%4]:MENSCH_HAAR[i];
    const fabric=table?['#1b787d','#f86e41','#fff0bc','#eaba26','#3f5691','#dd4762'][i%6]:MENSCH_FARBEN[i];
    g.translate(45,57);g.scale(68,68);g.lineCap=g.lineJoin='round';
    function oval(x,y,w,h,a,c,outline=0){
      g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fillStyle=c;g.fill();
      if(outline){g.strokeStyle=edge;g.lineWidth=outline;g.stroke()}
    }
    function line(x,y,u,v,c,w){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke()
    }
    const hat=i%6===4,bun=i%6===0||i%6===3;
    // Two shoes and a shirt folded into a narrow neckline.
    for(const j of [-1,1]){
      const stride=table?.26:.14+(i%2?.13:-.13)*j;
      oval(stride,j*.21,.19,.102,-j*.12,'#30232a',.038);
      line(stride+.06,j*.18,stride+.06,j*.23,'#faf0d2',.045)
    }
    oval(-.07,0,.255,.51,0,'#383342',.057);
    oval(-.015,0,.28,.53,0,fabric,.052);
    oval(-.176,0,.095,.395,0,'#38152e53');
    for(const j of [-1,1]){
      const v=.51*j,w=.57*j,u=table?.12:.30+(i%2?.095:-.095)*j;
      line(-.061,v,u,w,edge,.312);
      line(-.061,v,u,w,skin,.209);
      line(-.063,v,.098,w,fabric,.264);
      line(-.11,v,.062,w,'#fff0bd81',.056);
      line(.112,.48*j,.155,.639*j,'#4e213354',.048);
      if(!table){
        oval(u+.023,w,.101,.083,.05,skin,.042);
        line(u+.063,w-.04,u+.093,w-.014,'#ffe0b0',.021)
      }
      line(-.03,.22*j,.106,.424*j,'#fff1c58c',.06)
    }
    if(!table&&(i===1||i===5)){
      line(-.22,-.37,.124,.417,'#40302a',.071);
      oval(-.18,.38,.153,.207,-.25,'#85452e',.035);
      line(-.14,.258,-.204,.48,'#d6994f',.045)
    }
    // Hair, partings and headwear seen from above.
    oval(0,.039,.30,.275,0,'#170f226e');
    oval(.081,0,.243,.228,0,skin,.048);
    oval(.31,0,.052,.045,0,skin);
    if(i%3===1){
      line(.248,-.17,.251,.17,edge,.046);
      for(const j of [-1,1]) oval(.26,j*.102,.051,.081,0,'#1b2731')
    }
    if(hat){
      oval(.2,0,.176,.273,0,'#ddba79',.04);
      oval(.029,0,.264,.296,0,'#f3d9a1',.046);
      oval(.016,0,.212,.232,0,'#613727');
      oval(.011,0,.181,.198,0,'#ffdea3');
      oval(.025,-.03,.136,.105,0,'#d39955')
    }else{
      oval(-.01,0,.226,.237,0,hair,.036);
      if(i%6===2)oval(.067,-.01,.176,.151,0,skin);
      else {
        for(let j=0;j<3;j++)oval(.064+(j===1?.061:0),-.14+j*.13,.103,.101,.3,hair);
        oval(.046,-.093,.13,.048,-.415,'#fff4c444');
        oval(-.033,.132,.14,.044,.32,'#160d2068')
      }
      if(bun){
        oval(-.217,.035,.126,.136,0,hair,.04);
        oval(-.228,-.013,.061,.041,0,'#fff0b245')
      }
    }
    set[k]=g.canvas
  }
  ctx.save();
  if(table){
    ctx.translate(.045*wave,0);ctx.rotate(look);ctx.scale(.573,.573)
  }else{
    ctx.translate(m.x,m.y);ctx.scale(MENSCH_MASS,MENSCH_MASS);
    ctx.fillStyle='#160f2261';ctx.beginPath();
    ctx.ellipse(.62,.82,.343,1.08,-.64,0,7);ctx.moveTo(1.408,1.5);ctx.ellipse(1.16,1.5,.248,.251,0,0,7);ctx.fill();
    ctx.fillStyle='#140d2299';ctx.beginPath();ctx.ellipse(.08,.095,.575,.49,0,0,7);ctx.fill();
    ctx.rotate(m.k)
  }
  ctx.drawImage(set[k],-.66,-.84,1.32,1.68);ctx.restore()
}

// ---------- Roller ----------
const R = spiel.roller = { slope:0, x: 0, y: 0, kurs: 0, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0, aufStrasse: true, strasse: '' };
function neustart(sd) { weltVerteilen(sd ?? (Date.now() ^ Math.floor(Math.random() * 1e9))); autosStart(); rollerStart(); muenzenNeustart(); }
function rollerStart() { const [x, y] = D.start; Object.assign(R, { x, y, kurs: D.startkurs ?? -2.25, vx: 0, vy: 0, lenk: 0, delta: 0, v: 0 }); }

// ---------- V6.2 Schritt 1: Münzen auf der Fahrbahn, Geldanzeige ----------
// Anzahl und Dichte [A]: 60 Münzen, Mindestabstand 30 m. Im Kern liegen 21,7 km befahrbare Achse; eine volle Belegung
// (eine Münze alle 30 m) wären ~700 Stück und für Schritt 1 zu viel (Überladung, Bildrate). 60 Stück ergeben auf den
// gewählten Abschnitten etwa alle 30 m eine Münze, auf der gesamten Achse im Schnitt eine je 360 m. Eine kurze Fahrt
// auf dem Corso (~710 m) trifft typischerweise mehrere. Eigener Zufallsstrom aus ?seed= (Parken und Verkehr unverändert).
// Respawn 25 s [A]: lang genug, dass eine Kehrtwende nicht sofort dieselbe Münze erneut zählt, kurz genug für eine Runde.
const MUENZE = { anzahl: 60, abstand: 30, radius: .32, sicht: 1.15, sammeln: 1.35, wert: 1, respawn: 25, abGeb: 1.4, abMensch: 2.2, abParker: 2.0, abPassage: 2.5, abStart: 6, raster: 2, freiParker: 2.0 };
// sicht 1,15 m [A][T t1011u 29.11.2026]: nur Zeichnung, Platzierungsradius bleibt 0,32 m (Kandidaten und 200-Seed-Lagen unverändert).
// Standardzoom = Zoom-Stand 1,55 auf 390×844 (Basis 8,125 px/m, z = 12,59 px/m) → Durchmesser 29,0 px (Richtwert ≥ 18–22 px, bewusst darüber: „viel größer“, ohne Suchen erkennbar).
// Fahrzoom ≈ 1,0 (typisch 40 km/h): 18,7 px. Vmax-Zoom 0,82: 15,3 px. Bisher 0,32 m → 8,1 px (Stand) / 5,2 px (Basis), im Kurzbeleg „ca. 6 px“.
// sammeln 1,35 m [A]: Aufnahme, wenn der Rollermittelpunkt die sichtbare Scheibe erreicht (sicht 1,15 + 0,20 m). Bisher 0,95 m bei 0,32-m-Scheibe; bei der neuen Größe würde 0,95 m erst deutlich innerhalb der Scheibe sammeln.
const FAHR_KLASSEN = new Set(['secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service']);
let muenzen = [], muenzeKand = [];
spiel.geld = 0; spiel.gesammelt = 0; spiel.zeit = 0; spiel.muenzen = muenzen; spiel.muenzeRegeln = MUENZE;

function fahrbahnHalbe(s) { return s.b / 2; }
function aufFahrbahn(x, y, rad) {
  const r = rad || 0;
  for (const i of ausGitter(gitterStr, x - 8, y - 8, x + 8, y + 8)) { const s = str[i]; if (!FAHR_KLASSEN.has(s.c) || s.d) continue;
    for (let k = 0; k < s.p.length - 2; k += 2) if (abstandSeg(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3])[0] < fahrbahnHalbe(s) - r) return s; }
  return null;
}
function abstandGeb(x, y) {
  let best = 99;
  for (const i of ausGitter(gitterGeb, x - 6, y - 6, x + 6, y + 6)) { const b = geb[i]; if (x < b.bb[0] - 6 || x > b.bb[2] + 6 || y < b.bb[1] - 6 || y > b.bb[3] + 6) continue;
    for (const p of (b.kr || [b.p])) { if (punktInPoly(x, y, p)) return 0; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const d = abstandSeg(x, y, p[k], p[k + 1], p[j], p[j + 1])[0]; if (d < best) best = d; } } }
  return best;
}
function inPassageNah(x, y, extra) {
  const z = extra || 0;
  for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + z) return true;
  return false;
}
function inParkerFlache(x, y, extra) {
  const r = extra || 0;
  for (const i of ausGitter(gitterPark, x - 4, y - 4, x + 4, y + 4)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, x, y, 1.95, .85); if (innen || Math.hypot(x - qx, y - qy) < r) return true; }
  return false;
}
function inPersonenFlache(x, y, extra) { const r = 1.05 + (extra || 0); for (const m of menschen) if (Math.hypot(m.x - x, m.y - y) < r) return true; return false; }
function aufDach(x, y) { const id = spiel.inGebRoh(x, y); return !!(id && !inPassage(x, y)); }
function muenzePlatzFrei(x, y) {
  if (!imKern(x, y) || aufDach(x, y) || inPassageNah(x, y, MUENZE.abPassage)) return false;
  if (!aufFahrbahn(x, y, MUENZE.radius)) return false;
  if (abstandGeb(x, y) < MUENZE.abGeb) return false;
  if (inPersonenFlache(x, y, MUENZE.abMensch - 1.05)) return false;
  if (inParkerFlache(x, y, MUENZE.abParker)) return false;
  return true;
}
let gitterKante = null, gitterKanteZ = 8;
function kanteGitterBauen() {
  const G = D.graph, Z = gitterKanteZ, zell = new Map();
  const set = (ix, iy, i) => { const k = ix + ',' + iy; const a = zell.get(k); if (a) { if (a[a.length - 1] !== i) a.push(i); } else zell.set(k, [i]); };
  for (let i = 0; i < G.kanten.length; i++) {
    if (V5.kante_im_kern && !V5.kante_im_kern[i]) continue; const p = G.kanten[i].p;
    for (let k = 0; k < p.length - 2; k += 2) {
      const ax = p[k], ay = p[k + 1], bx = p[k + 2], by = p[k + 3];
      const x0 = Math.floor(Math.min(ax, bx) / Z) - 1, x1 = Math.floor(Math.max(ax, bx) / Z) + 1;
      const y0 = Math.floor(Math.min(ay, by) / Z) - 1, y1 = Math.floor(Math.max(ay, by) / Z) + 1;
      for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) set(ix, iy, i);
    }
  }
  gitterKante = zell;
}
function kanteAn(x, y) {
  if (!gitterKante) kanteGitterBauen();
  const G = D.graph, Z = gitterKanteZ, ix = Math.floor(x / Z), iy = Math.floor(y / Z);
  const cand = gitterKante.get(ix + ',' + iy); if (!cand) return -1;
  let best = 1.6, ei = -1;
  for (const i of cand) { const p = G.kanten[i].p;
    for (let k = 0; k < p.length - 2; k += 2) { const d = abstandSeg(x, y, p[k], p[k + 1], p[k + 2], p[k + 3])[0]; if (d < best) { best = d; ei = i; } } }
  return ei;
}
function kantenVomStart(gesperrt) {
  const G = D.graph;
  if (!nachbarnKern) { nachbarnKern = G.knoten.map(() => []); G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i]) { nachbarnKern[e.a].push([e.b, i]); nachbarnKern[e.b].push([e.a, i]); } }); }
  const gesehen = new Uint8Array(G.knoten.length), st = [V5.startknoten]; if (V5.startknoten >= 0) gesehen[V5.startknoten] = 1;
  while (st.length) { const u = st.pop(); for (const [v, i] of nachbarnKern[u]) if (!gesehen[v] && !gesperrt.has(i)) { gesehen[v] = 1; st.push(v); } }
  const ok = new Uint8Array(G.kanten.length);
  G.kanten.forEach((e, i) => { if (V5.kante_im_kern[i] && !gesperrt.has(i) && (gesehen[e.a] || gesehen[e.b])) ok[i] = 1; });
  return ok;
}
function muenzenKandBauen() {
  if(window.RASTER){
   const {x0,y0,z,nx,ny,basis,candidates}=window.RASTER;
   const pixels=new Uint8Array(nx*ny),raw=atob(basis);let n=0,v=0,t=0,k=0,size=0;
   for(let j=0;j<raw.length;j++){let b=raw.charCodeAt(j);t|=(b&127)<<k;k+=7;if(b<128){if(v){pixels.fill(1,n,n+t);size+=t}n+=t;t=k=0;v=1-v}}
   if(n!==pixels.length)throw Error(tr("Fahrbahnmaske unvollständig","Incomplete road data","Dati stradali incompleti"));
   fahrG={x0,y0,z,nx,ny,basis:pixels};spiel.fahrGitterZellen=size;
   muenzeKand=candidates.map(([x,y,e])=>({x,y,e}));spiel.muenzeKandN=muenzeKand.length;return
  }
  muenzeKand = [];
  for (const s of str) {
    if (!FAHR_KLASSEN.has(s.c) || s.d) continue;
    for (let k = 0; k < s.p.length - 2; k += 2) {
      const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay); if (L < .5) continue;
      const n = Math.max(1, Math.round(L / MUENZE.raster));
      for (let j = 0; j <= n; j++) {
        const f = j / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
        if (!imKern(x, y) || inPassageNah(x, y, MUENZE.abPassage) || aufDach(x, y)) continue;
        if (!aufFahrbahn(x, y, MUENZE.radius) || abstandGeb(x, y) < MUENZE.abGeb) continue;
        const e = kanteAn(x, y); if (e < 0) continue;
        muenzeKand.push({ x: +x.toFixed(2), y: +y.toFixed(2), e });
      }
    }
  }
  // doppelte Gitterpunkte (Knoten) zusammenziehen
  const gesehen = new Set(), roh = muenzeKand; muenzeKand = [];
  for (const q of roh) { const k = Math.round(q.x * 2) + ',' + Math.round(q.y * 2); if (gesehen.has(k)) continue; gesehen.add(k); muenzeKand.push(q); }
  spiel.muenzeKandN = muenzeKand.length;
  fahrGitterBauen();
}
let fahrG = null;
function fahrGitterBauen() {
  const Z = .5, bb = kernBB, x0 = bb[0] - 2, y0 = bb[1] - 2, x1 = bb[2] + 2, y1 = bb[3] + 2;
  const nx = Math.ceil((x1 - x0) / Z) + 1, ny = Math.ceil((y1 - y0) / Z) + 1, basis = new Uint8Array(nx * ny);
  const malen = (s, halb) => {
    const halb2 = halb * halb;
    for (let k = 0; k < s.p.length - 2; k += 2) {
      const ax = s.p[k], ay = s.p[k + 1], bx = s.p[k + 2], by = s.p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, n = Math.ceil(L / (Z * .5));
      const r = Math.ceil((halb + .15) / Z);
      for (let j = 0; j <= n; j++) {
        const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n;
        const ix = Math.floor((x - x0) / Z), iy = Math.floor((y - y0) / Z);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const jx = ix + dx, jy = iy + dy; if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
          const xx = x0 + (jx + .5) * Z, yy = y0 + (jy + .5) * Z, ddx = xx - x, ddy = yy - y;
          if (ddx * ddx + ddy * ddy <= halb2) basis[jy * nx + jx] = 1;
        }
      }
    }
  };
  for (const s of str) { if (s.d) malen(s, s.b / 2 + .6); else if (FAHR_KLASSEN.has(s.c)) malen(s, fahrbahnHalbe(s)); }
  // imKern erst hier (nicht in jedem Stempel), Ergebnis identisch
  for (let i = 0; i < basis.length; i++) if (basis[i]) {
    const xx = x0 + ((i % nx) + .5) * Z, yy = y0 + (Math.floor(i / nx) + .5) * Z;
    if (!imKern(xx, yy) || (spiel.inGebRoh(xx, yy) && !inPassage(xx, yy)) || abstandGeb(xx, yy) < .55) basis[i] = 0;
  }
  fahrG = { x0, y0, z: Z, nx, ny, basis };
  spiel.fahrGitterZellen = basis.reduce((a, v) => a + v, 0);
}
function openTerrace(){
 const t=fl.find(f=>f.name==='Terrazzo Belvedere'),g=fahrG;
 if(!t||!g)return;
 const [x0,y0,x1,y1]=t.bb;
 for(let j=Math.floor((y0-g.y0)/g.z);j<=(y1-g.y0)/g.z;j++)for(let i=Math.floor((1739-g.x0)/g.z);i<=(x1-g.x0)/g.z;i++){
  const x=g.x0+(i+.5)*g.z,y=g.y0+(j+.5)*g.z;
  if(!punktInPoly(x,y,t.p)&&abstandSeg(x,y,1740.3,705.1,1751.1,700.8)[0]>1.45)continue;
  if(spiel.inGebRoh(x,y)||abstandGeb(x,y)<.58||!imKern(x,y))continue;
  if(!g.basis[j*g.nx+i]){g.basis[j*g.nx+i]=1;spiel.fahrGitterZellen++}
 }
}

function fahrFlut() {
  const g = fahrG, Z = g.z, nx = g.nx, ny = g.ny, mask = g.basis.slice();
  for (const o of parker) {
    const c = Math.cos(o.k), s = Math.sin(o.k), hl = 1.95 + .6, hb = .85 + .6;
    const xs = [], ys = [];
    for (const [a, b] of [[-hl, -hb], [hl, -hb], [hl, hb], [-hl, hb]]) { xs.push(o.x + c * a - s * b); ys.push(o.y + s * a + c * b); }
    const ix0 = Math.floor((Math.min(...xs) - g.x0) / Z), ix1 = Math.floor((Math.max(...xs) - g.x0) / Z);
    const iy0 = Math.floor((Math.min(...ys) - g.y0) / Z), iy1 = Math.floor((Math.max(...ys) - g.y0) / Z);
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) continue;
      const xx = g.x0 + (ix + .5) * Z, yy = g.y0 + (iy + .5) * Z, dx = xx - o.x, dy = yy - o.y, u = dx * c + dy * s, v = -dx * s + dy * c;
      if (Math.abs(u) <= hl && Math.abs(v) <= hb) mask[iy * nx + ix] = 0;
    }
  }
  const gesehen = new Uint8Array(mask.length), st = [], directions=[1,-1,nx,-nx,nx+1,nx-1,1-nx,-nx-1];
  const zi = (x, y) => { const ix = Math.floor((x - g.x0) / Z), iy = Math.floor((y - g.y0) / Z); if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) return -1; return iy * nx + ix; };
  let z0 = zi(D.start[0], D.start[1]);
  if (z0 < 0 || !mask[z0]) {
    let best = -1, bd = 1e9; const r = Math.ceil(4 / Z), ix = Math.floor((D.start[0] - g.x0) / Z), iy = Math.floor((D.start[1] - g.y0) / Z);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const z = (iy + dy) * nx + (ix + dx); if (z < 0 || z >= mask.length || !mask[z]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = z; } }
    z0 = best;
  }
  if (z0 >= 0) { gesehen[z0] = 1; st.push(z0); }
  while (st.length) {
    const u=st.pop();
    for(let k=0;k<8;k++){let v=u+directions[k];if(mask[v]&&!gesehen[v]){gesehen[v]=1;st.push(v)}}
  }
  return gesehen;
}
function fahrErreicht(gesehen, x, y) {
  const g = fahrG, Z = g.z, r = Math.ceil(2 / Z), ix = Math.floor((x - g.x0) / Z), iy = Math.floor((y - g.y0) / Z);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const z = (iy + dy) * g.nx + (ix + dx); if (z < 0 || z >= gesehen.length) continue;
    if (gesehen[z] && (dx * dx + dy * dy) * Z * Z <= 4.01) return true;
  }
  return false;
}
function muenzenVerteilen() {
  // Eigener Strom: darf zufall() nicht verbrauchen, sonst ändern sich die KI-Fahrzeuge in autosStart().
  let s = ((spiel.seed >>> 0) ^ 0x9E3779B9) >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gesperrt = new Set(); for (const o of parker) if (o.gasse && o.kante != null) gesperrt.add(o.kante);
  const kantenOk = kantenVomStart(gesperrt);
  const gesehen = fahrFlut();
  const frei = [];
  for (const q of muenzeKand) { if (q.e >= 0 && !kantenOk[q.e]) continue; if (inParkerFlache(q.x,q.y,MUENZE.abParker)||inPersonenFlache(q.x,q.y,MUENZE.abMensch-1.05))continue; if (!fahrErreicht(gesehen, q.x, q.y)) continue; if (Math.hypot(q.x - D.start[0], q.y - D.start[1]) < MUENZE.abStart) continue; frei.push(q); }
  fahrG.ok=gesehen; fahrG.frei=frei;fahrG.reserve=frei;
  const bins=fahrG.coinBins=new Map();
  for(const v of frei){
    const key=Math.floor(v.x/8)*4096+Math.floor(v.y/8);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(v)
  }
  const distStart = (q) => Math.hypot(q.x - D.start[0], q.y - D.start[1]);
  const wahl = [];
  // Eine Münze in 8–35 m auf der Startstraße, damit die erste Fahrt eine Münze zeigt [A]; der Rest kommt aus dem gemischten Topf.
  const nah = frei.filter((q) => { const d = distStart(q); return d >= 8 && d <= 35; }).sort((a, b) => distStart(a) - distStart(b));
  if (nah.length) wahl.push(nah[0]);
  const idx = frei.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; }
  for (const i of idx) { const q = frei[i]; if (wahl.some((w) => Math.hypot(w.x - q.x, w.y - q.y) < MUENZE.abstand)) continue; wahl.push(q); if (wahl.length >= MUENZE.anzahl) break; }
  muenzen = wahl.map((q, i) => ({ x: q.x, y: q.y, e: q.e, wert: MUENZE.wert, da: true, tot: 0, ph: rnd() * 6, id: i }));
  spiel.muenzen = muenzen; spiel.muenzeFreiN = frei.length;
}
function geldSetzen(n) { spiel.geld = n; const eu = $('euro'), el = $('geld'); if (eu) eu.textContent = String(n); if (el) el.setAttribute('data-wert', String(n)); }
function muenzenNeustart() { spiel.zeit = 0; spiel.gesammelt = 0; geldSetzen(0); }
function muenzeKlang() {
  if (!AC || !ton.an) return;
  try {
    const t0 = AC.currentTime, freqs = [1318.5, 1760]; // E6, A6: kurz, hoch, klar gegen Motor A und B [A]
    for (let i = 0; i < freqs.length; i++) {
      const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * .07;
      o.type = 'triangle'; o.frequency.value = freqs[i];
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .15);
    }
  } catch (e) { /* Klang darf das Spiel nicht anhalten */ }
}
function muenzenTick(dt) {
  spiel.zeit = (spiel.zeit || 0) + dt;
  for (const m of muenzen) {
    if (m.da) {
      if (Math.hypot(R.x - m.x, R.y - m.y) < MUENZE.sammeln) {
        m.da = false; m.tot = MUENZE.respawn; geldSetzen(spiel.geld + m.wert); spiel.gesammelt = (spiel.gesammelt || 0) + 1; muenzeKlang(); collectCoin(m);
      }
    } else {
      m.tot -= dt;
      if (m.tot <= 0) { if (Math.hypot(R.x - m.x, R.y - m.y) < MUENZE.sammeln + 1.5) m.tot = .25; else m.da = true; }
    }
  }
}
function zeichneMuenze(m) {
  const t = spiel.zeit || 0, ph = m.ph || 0;
  const puls = 1 + Math.sin(t * 3.1 + ph) * 0.05;          // dezentes Pulsieren ±5 %
  const funk = 0.55 + 0.45 * Math.max(0, Math.sin(t * 5.6 + ph * 1.8));
  const r = Math.max(.79,8.5/kam.z) * puls;
  ctx.save(); ctx.translate(m.x, m.y);
  const glow=ctx.createRadialGradient(0,0,.4*r,0,0,2.45*r);
  glow.addColorStop(0,'#ffb20dbb');glow.addColorStop(1,'#ff840000');dot(0,0,2.45*r,glow);
  ctx.fillStyle = 'rgba(16,10,6,.48)'; ctx.beginPath(); ctx.ellipse(r * .22, r * .28, r * .92, r * .58, .15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#2a1a08'; ctx.fill();           // dunkler Rand, Kontrast gegen Beige/Asphalt/Dach
  ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, 7);
  const krop = ctx.createRadialGradient(-r * .22, -r * .25, r * .05, 0, 0, r);
  krop.addColorStop(0, '#ffe47a'); krop.addColorStop(.45, '#e8b42a'); krop.addColorStop(1, '#c48418');
  ctx.fillStyle = krop; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * .58, 0, 7); ctx.strokeStyle = '#8a5810'; ctx.lineWidth = r * .07; ctx.stroke();
  ctx.fillStyle = 'rgba(255,248,220,' + (0.55 + 0.4 * funk).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(-r * .28, -r * .30, r * .26, r * .16, -.55, 0, 7); ctx.fill();
  ctx.fillStyle='#6b4009';ctx.font='900 '+r*.99+'px sans-serif';ctx.textAlign='center';ctx.fillText('€',0,r*.34);
  if (funk > 0.75) { ctx.fillStyle = '#fffef6'; ctx.beginPath(); ctx.arc(r * .20, -r * .16, r * .055, 0, 7); ctx.fill(); }
  ctx.restore();
}
spiel.aufFahrbahn = (x, y, r) => !!aufFahrbahn(x, y, r); spiel.muenzePlatzFrei = (x, y) => muenzePlatzFrei(x, y);
spiel.fahrbahnHalbe = (s) => fahrbahnHalbe(s); spiel.abstandGeb = (x, y) => abstandGeb(x, y);

const eingabe = { tasten: new Set(), stickX: 0, stickY: 0, stickAn: false };
const wrap = (w) => { while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return w; };
// V3: Einspurmodell (Fahrradmodell) wie bei einem echten Roller. Der Kurs dreht sich nur, wenn der Roller rollt:
// Gierrate = v · tan(Lenkwinkel) / Radstand. Der Lenkwinkel am Vorderrad ist sichtbar und folgt mit begrenzter Lenkgeschwindigkeit.
// Großer Lenkeinschlag bei wenig Tempo, bei hohem Tempo begrenzt durch eine (spielerisch hohe) Querbeschleunigung [A].
const VMAX_STRASSE = 16.5;       // m/s ≈ 59 km/h Höchsttempo auf Straßen (V4, t937u „etwas schneller“; V3 13,5) [A]
spiel.vmax = VMAX_STRASSE;
const RADSTAND = 1.3;            // m, typischer 125er-Roller ca. 1,3 m [A]
const LENK_MAX = 0.80;           // rad (≈46°) Einschlag bei Schritttempo [A]; Wendekreis Mitte ≈ 2·1,3/tan(0,8) ≈ 2,5 m
const QUER_MAX = 20;             // m/s² Grenze der Querbeschleunigung (arcade) [A]
const LENK_SCHRITT = 1.05;       // rad (≈60°) nur im Schritttempo < 1,6 m/s: Wenden mit den Füßen nachhelfen, wie Fahrer es in Gassen tun [A]
const LENK_RATE = 4.5;           // rad/s, wie schnell der Lenker einschlägt [A]
function lenkGrenze(v) { v = Math.abs(v); const max = v < 1.6 ? LENK_SCHRITT : v < 2.6 ? LENK_SCHRITT + (LENK_MAX - LENK_SCHRITT) * (v - 1.6) : LENK_MAX; return Math.min(max, Math.atan(RADSTAND * QUER_MAX / Math.max(.01, v * v))); }
spiel.lenkGrenze = lenkGrenze;
// V2 (R6): Touch nur per Stick. Stick-Richtung = Fahrtrichtung (Bildschirm = Karte, Norden oben), Ausschlag = Tempo, loslassen = zügig ausrollen [A].
// Motorino S1. Schub und Abkühlung laufen in Spielzeit. Ein Knopfdruck
// kann genau einmal Schub auslösen, auch bei Dauerdruck oder Pause.
const BOOST_TIME=3,COOL_TIME=7;
function useBoost(){
 if(!game.armed||game.boost>0||game.cool>0||!ton.aufheulen)return;
 game.armed=false;game.boost=BOOST_TIME;
 if(!game.free){
  const max=game.heat>=3;
  game.heat=Math.min(3,game.heat+1);
  game.spawnAt=Math.min(game.spawnAt,game.elapsed+1);
  if(game.race)game.race.waiting.spawn=Math.min(1,game.race.waiting.spawn);
  game.hunt=0;
  note(max?tr("Turbo · Volle Fahndung","Boost · Max wanted level","Turbo · Ricerca massima"):tr("Turbo · Fahndung +1","Boost · Wanted +1","Turbo · Ricerca +1"),1.8);
 }else note(tr('Turbo · Freie Fahrt','Boost · Free ride','Turbo · Giro libero'),1.4);
 boostUI()
}
function boostTick(dt){
 if(game.boost>0){
  game.boost-=dt;
  if(game.boost<1e-8){game.boost=0;game.cool=COOL_TIME}
 }else if(game.cool>0){
  game.cool=Math.max(0,game.cool-dt);if(game.cool<1e-8)game.cool=0
 }
}
function boostUI(){
 const k=$('aufheulen'),on=game.boost>0,cooling=game.cool>0;
 const name=tr('Motor aufheulen','Rev the engine','Sgasa');
 const state=on?tr('Turbo','Boost','Turbo')+' +20%':cooling?Math.ceil(game.cool)+' s':'';
 if(state!==game.boostLabel||game.boostFree!==game.free){
  game.boostLabel=state;game.boostFree=game.free;
  k.classList.toggle('boost',on);k.classList.toggle('cooling',cooling);
  k.setAttribute('data-state',state);
  const title=name+' (H) · '+(state||tr('Turbo beim Gasgeben','Boost under throttle','Turbo accelerando')+(game.free?'':tr(' · Fahndung +1',' · Wanted +1',' · Ricerca +1')));
  k.title=title;k.setAttribute('aria-label',title)
 }
 if(on||cooling)k.style.setProperty('--charge',Math.round(100*(on?game.boost/BOOST_TIME:1-game.cool/COOL_TIME))+'%')
}
// Tastatur (Desktop) bleibt klassisch: Pfeil hoch/W Gas, runter/S Bremse bzw. rückwärts, links/rechts lenken, Leertaste Bremse.
function physik(dt) {
  const k = eingabe.tasten,previousTurn=R.stickDiff; R.stickDiff = null;
  const fx0 = Math.cos(R.kurs), fy0 = Math.sin(R.kurs);
  const initialSpeed=R.vx*fx0+R.vy*fy0;
  let vf = initialSpeed, vl = -R.vx * fy0 + R.vy * fx0;
  strasseAktualisieren();
  R.slope+=(climb(R.x,R.y,R.kurs)-R.slope)*(1-Math.exp(-4*dt));
  const perk=game.race?null:game.perk;
  const m = Math.min(1, Math.hypot(eingabe.stickX, eingabe.stickY));
  const tastatur = k.size > 0;
  const forward=tastatur?k.has('up')&&!k.has('brake')&&!k.has('down'):eingabe.stickAn&&m>.25&&eingabe.stickX*fx0+eingabe.stickY*fy0>.14;
  if(forward&&vf>=-.3&&R.aufStrasse)useBoost();
  const top=game.boost>0&&R.aufStrasse;
  const vmax=(top?1.2:1)*(R.aufStrasse?hillLimit(perk===5&&R.slope>0?R.slope*.58:R.slope,game.extra):7)*(perk===0?1.14:perk===1?.83:perk===4?.9:1);
  const accel=(top?1.55:1)*(1+game.extra*.1)*(perk===0?1.32:perk===2?.8:perk===5?1.22:1);
  const brakeFactor=perk===0?.73:perk===1?1.35:1;   // V4: ~59 km/h auf Straßen (V3: 13,5 m/s ≈ 49 km/h), ~25 km/h abseits
  const grenze = Math.min(LENK_SCHRITT,lenkGrenze(vf)*(1+game.grip*.13)*(perk===1?1.19:perk===5||perk===3&&game.free?.85:1));
  let deltaSoll = 0;
  const stickActive=!tastatur&&eingabe.stickAn&&m>.18;
  if (stickActive) {
    let diff=wrap(Math.atan2(eingabe.stickY,eingabe.stickX)-R.kurs);
    // Keep the side of a U-turn when thumb jitter crosses the ±180° seam.
    if(Math.abs(diff)>Math.PI-.14&&Math.abs(previousTurn)>Math.PI-.32)
      diff=Math.sign(previousTurn)*Math.abs(diff);
    const angle=Math.abs(diff),throttle=(m-.18)/.82;
    deltaSoll=clamp(diff*1.8,-grenze,grenze);
    // Stay in the tight steering range until the scooter points into the exit.
    // The cubic curve removes the throttle jumps at the old angle thresholds.
    const exit=clamp((1.66-angle)/1.26,0,1);
    const vZiel=Math.min(throttle*vmax*(1-.45*Math.min(1,angle/1.9)),1.5+(Math.max(24,vmax)-1.5)*exit**3);
    R.wendet=angle>.9;R.stickDiff=diff;
    const pull=(vf<4?7:vf<13.5?4.6:3.2)*accel;
    const brake=(9+game.grip*2+5*clamp((angle-.47)/.58,0,1))*brakeFactor;
    vf+=clamp(vZiel-vf,-brake*dt,pull*dt);
    R.lenk=clamp(diff*2,-1,1);
  } else if (tastatur) {
    R.wendet = false;
    const gas = k.has('up') ? 1 : 0, bremse = k.has('down') || k.has('brake') ? 1 : 0;
    const lenkSoll = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    R.lenk += (lenkSoll - R.lenk) * Math.min(1, dt * 10);
    if (gas > 0 && vf >= -0.3) vf += gas * (vf < 4 ? 6.5 : vf < 13.5 ? 4.2 : 3.0)*accel * (vf < vmax ? 1 : -0.6) * dt;
    if (k.has('brake')) vf-=Math.sign(vf)*Math.min(Math.abs(vf),(13+game.grip*2)*brakeFactor*dt);
    else if (bremse > 0) { if (vf > 0.3) vf -= (13+game.grip*2)*brakeFactor * dt; else if (vf > -3) vf -= 2.5 * dt; }
    if (!k.has('brake') && gas > 0 && vf < -0.3) vf += 10 * dt;
    deltaSoll = grenze * R.lenk;
  } else { // Loslassen richtet das Vorderrad auf und bremst bei hohem Tempo stärker.
    R.wendet = false;
    R.lenk *= Math.max(0, 1 - dt * 8);
    deltaSoll=R.delta*Math.exp(-dt*11);
    const drag=4.5+Math.min(5,Math.abs(vf)*.52);
    vf-=Math.sign(vf)*Math.min(Math.abs(vf),drag*brakeFactor*dt);
  }
  if (game.assist && vf>3 && R.aufStrasse) {
   // Leichte Zentrierung nur bei fast parallelem Kurs, keine automatische Abbiegewahl
   if((stickActive && Math.abs(R.stickDiff)<.26) || (k.has('up')&&!k.has('left')&&!k.has('right'))){
    const aim=roadAim(); if(aim!=null)deltaSoll=clamp(deltaSoll*.45+aim*.62,-grenze,grenze);
   }
   if(stickActive && Math.abs(R.stickDiff)>.54 && vf>7)vf-=dt*4;
  }
  R.delta += Math.max(-LENK_RATE * dt, Math.min(LENK_RATE * dt, deltaSoll - R.delta));
  R.delta = Math.max(-LENK_SCHRITT, Math.min(LENK_SCHRITT, R.delta));
  // Hangabtrieb und Ausrollen, identisch am Stick und an der Tastatur.
  R.brakeGlow=initialSpeed>.6&&initialSpeed-vf>3.5*dt ? .1 : Math.max(0,(R.brakeGlow||0)-dt);
  R.braking=vf>0&&R.brakeGlow>0;
  // Unter Last bleibt am Hang mehr Drehmoment. Freilauf, Bremsen
  // und Gefälle behalten den bisherigen Hangabtrieb.
  const roll=R.slope>0&&forward&&R.aufStrasse?4.6:R.slope<0&&!stickActive&&!k.has('up')?5:9.2;
  vf-=roll*R.slope*Math.min(1,Math.abs(vf))*dt;
  if(vf>vmax)vf-=Math.min(vf-vmax,(2.3+Math.max(0,R.slope)*4.6)*dt);
  vf -= vf * (R.aufStrasse ? 0.12 : 0.9) * dt + Math.sign(vf) * Math.min(Math.abs(vf), (R.aufStrasse ? 0.35 : 1.2) * dt);
  R.kurs += vf * Math.tan(R.delta) / RADSTAND * dt;  // Einspurmodell: Drehung um das Hinterrad
  vl -= vl * Math.min(1, 9 * dt);                  // Seitenhaftung, leichtes Driften
  const nx = Math.cos(R.kurs), ny = Math.sin(R.kurs);
  R.vx = nx * vf - ny * vl; R.vy = ny * vf + nx * vl;
  R.vorX = R.x; R.vorY = R.y; R.x += R.vx * dt; R.y += R.vy * dt;
  kollision(dt); R.v = R.vx * Math.cos(R.kurs) + R.vy * Math.sin(R.kurs);
  if(!game.hit||game.grace>0||game.free)muenzenTick(dt);
  tickGame(dt);
}
function inPassage(x, y) { for (const t of passagen) for (let k = 0; k < t.p.length - 2; k += 2) if (abstandSeg(x, y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0] < t.b / 2 + .8) return true; return false; }
// V2 (R1): Wand-Gleiten. Nur der Anteil in die Wand wird entfernt (kaum Abprall), der Anteil entlang der Wand bleibt fast ganz erhalten;
// der Roller dreht sich dabei sanft in die Wandrichtung. Kollisionsumriss = OSM-Umriss vereinfacht (0,5 m), Radius 0,6 m [A].
function kollision(dt = 1 / 60) {
  let getroffen = false, wandNx = 0, wandNy = 0; hindNx = 0; hindNy = 0;
  R.x = Math.max(2, Math.min(W - 2, R.x)); R.y = Math.max(2, Math.min(H - 2, R.y));
  // V6.1 Korr. 16:16 (Gassenwende Vicolo Vivani): Kehrtwende in einer engen Gasse. Mit dem längeren Kollisionskörper reicht der Wendekreis in einer
  // etwa 3 m schmalen Gasse nicht mehr; ein Fahrer schiebt dann mit den Füßen und dreht den Roller auf der Stelle (Reichweite des Körpers 1,25 m < 1,5 m).
  // Nur bei gewollter Kehrtwende (Stick > 1,2 rad vom Kurs), Schritttempo und Wandkontakt in den letzten 0,35 s; im Freien (ohne Kontakt) wirkt es nicht.
  // Die Drehung geschieht VOR der Hauskollision dieses Schritts, damit der gedrehte Körper wie jede andere Lage aus dem Haus geschoben bzw. zurückgenommen wird.
  if (R.wendet && R.stickDiff != null && Math.abs(R.stickDiff) > 1.2 && R.kontaktAlter < .35 && Math.hypot(R.vx, R.vy) < 1.8) R.kurs += Math.sign(R.stickDiff) * Math.min(Math.abs(R.stickDiff), 2.4 * dt);
  // V6.1 Korr. 13:49: kein Abschalten der Hauskollision mehr im Umkreis b/2+0,8 m um Durchgänge; die Röhre ist aus dem Kollisionsumriss ausgeschnitten
  for (let iter = 0; iter < 4; iter++) {
    // V6.1 Korr. 13:49: Hauskollision mit drei Kreisen entlang der Rollergrafik (Mitte 0,6 m wie bisher; Vorderteil +0,75 m/0,5 m bis zur Nase 1,25 m;
    // Heck -0,55 m/0,5 m bis zum Hinterrad -1,05 m). Vorher nur der Mittelkreis: die Nase ragte bis 0,64 m über den Dachrand.
    let beste = null; const c0 = Math.cos(R.kurs), s0 = Math.sin(R.kurs);
    for (const [ku, kr] of ROLLER_KREISE) { const cx = R.x + c0 * ku, cy = R.y + s0 * ku; let bk = null;
      for (const i of ausGitter(gitterGeb, cx - 2, cy - 2, cx + 2, cy + 2)) {
        const b = geb[i]; if (cx < b.bb[0] - 2 || cx > b.bb[2] + 2 || cy < b.bb[1] - 2 || cy > b.bb[3] + 2) continue;
        for (const p of b.kr) { const innen = punktInPoly(cx, cy, p);
        for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; const [d, qx, qy] = abstandSeg(cx, cy, p[k], p[k + 1], p[j], p[j + 1]);
          if ((innen || d < kr) && (!bk || (innen && !bk.innen) || (innen === bk.innen && d < bk.d))) bk = { d, qx, qy, innen, cx, cy, kr }; } }
      }
      if (bk) { bk.tief = bk.innen ? bk.d + kr : kr - bk.d; if (!beste || bk.tief > beste.tief) beste = bk; } }
    if (!beste) break;
    getroffen = true;
    let nx = beste.cx - beste.qx, ny = beste.cy - beste.qy; let l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
    if (beste.innen) { nx = -nx; ny = -ny; }
    frontalImpact('wall',nx,ny);
    const tief = beste.tief;
    R.x += nx * (tief + 0.005); R.y += ny * (tief + 0.005);
    const vn = R.vx * nx + R.vy * ny; if (vn < 0) { R.vx -= vn * 1.05 * nx; R.vy -= vn * 1.05 * ny; R.vx *= .995; R.vy *= .995; }
    wandNx += nx; wandNy += ny;
    if (iter === 3 && R.vorX !== undefined) { // V6.1 Korr. 13:49: in einer engen Kerbe nach 4 Durchläufen noch im Haus -> Schritt zurücknehmen (nie aufs Dach)
      const c1 = Math.cos(R.kurs), s1 = Math.sin(R.kurs); let rest = false;
      for (const [ku, kr] of ROLLER_KREISE) { const cx = R.x + c1 * ku, cy = R.y + s1 * ku; for (const i of ausGitter(gitterGeb, cx - 1, cy - 1, cx + 1, cy + 1)) { for (const p of geb[i].kr) { if (punktInPoly(cx, cy, p)) { rest = true; break; } let m = 1e9; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; m = Math.min(m, abstandSeg(cx, cy, p[k], p[k + 1], p[j], p[j + 1])[0]); } if (m < kr - .1) { rest = true; break; } } if (rest) break; } if (rest) break; }
      if (rest) { R.x = R.vorX; R.y = R.vorY; R.vx *= .2; R.vy *= .2; }
    }
  }
  for(const a of autos){
    const dx=R.x-a.x,dy=R.y-a.y;
    if(Math.abs(dx)>3||Math.abs(dy)>3)continue;
    let nx,ny,depth;
    if(a.typ==='roller'){
      const d=Math.hypot(dx,dy);
      if(d>=1)continue;
      nx=d?dx/d:-Math.sin(a.kurs);ny=d?dy/d:Math.cos(a.kurs);depth=1-d
    }else{
      const [qx,qy,inside]=rechteckPunkt({x:a.x,y:a.y,k:a.kurs},R.x,R.y,1.95,.85);
      const d=Math.hypot(R.x-qx,R.y-qy);
      if(!inside&&d>=ROLLER_R)continue;
      if(inside||d<1e-6){
        // A vehicle can turn across the rider at a junction. Exit by the nearest edge.
        const c=Math.cos(a.kurs),s=Math.sin(a.kurs),u=dx*c+dy*s,v=dy*c-dx*s;
        const front=1.95-Math.abs(u),side=.85-Math.abs(v);
        if(front<side){nx=u<0?-c:c;ny=u<0?-s:s}
        else {nx=v<0?s:-s;ny=v<0?-c:c}
        depth=ROLLER_R+Math.min(front,side)
      }else{
        nx=(R.x-qx)/d;ny=(R.y-qy)/d;depth=ROLLER_R-d
      }
    }
    R.x+=nx*(depth+.005);R.y+=ny*(depth+.005);
    // Keep motion along the bodywork. If following, lose only the closing speed.
    // Head-on contacts rebound by at most 0.9 m/s, even against oncoming traffic.
    const vn=R.vx*nx+R.vy*ny;
    const otherNormal=(a.v||0)*(Math.cos(a.kurs)*nx+Math.sin(a.kurs)*ny);
    frontalImpact(a.typ==='roller'?'scooter':'car',nx,ny,otherNormal);
    const traffic=Math.min(0,otherNormal);
    const closing=traffic-vn;
    if(closing>0){
      const impulse=closing+clamp((closing-2.7)*.09,0,.9);
      R.vx+=impulse*nx;R.vy+=impulse*ny
    }
    hindNx+=nx;hindNy+=ny;getroffen=true
  }
  // The rival runs on a separate course, outside the regular traffic array.
  // Leave room to overtake where the two lanes merge before the finish.
  if(game.race&&!game.hit){
    const a=game.race.other,d=dist(a,R);
    if(d>1e-6&&d<1){
      const nx=(R.x-a.x)/d,ny=(R.y-a.y)/d;
      frontalImpact('scooter',nx,ny,game.race.speed*(Math.cos(a.kurs)*nx+Math.sin(a.kurs)*ny))
    }
  }
  if (hindernisKollision()) getroffen = true;
  // V6.1 Korr. 13:49: Anlegen auch an Personen, Parker, KI-Autos und Rand (vorher nur an Häusern; frontal an einer Person/einem Parker blieb der Roller kleben)
  wandNx += hindNx; wandNy += hindNy;
  if (getroffen && !R.wendet && !(R.klemm > .35)) { // Kurs sanft an die Wand anlegen (V6.1 Korr.: nicht während des Freikommens aus einer Ecke) (gleiten statt stehen bleiben); V3: nicht während einer gewollten Wende
    const v = Math.hypot(R.vx, R.vy);
    if (v > .8) { const vk = Math.atan2(R.vy, R.vx); const d = wrap(vk - R.kurs); if (Math.abs(d) < 1.75) R.kurs += d * Math.min(1, dt * 10); }
    else { const l = Math.hypot(wandNx, wandNy) || 1; const wegKurs = Math.atan2(wandNy / l, wandNx / l); const tan1 = wegKurs + Math.PI / 2, tan2 = wegKurs - Math.PI / 2; const ziel = Math.abs(wrap(tan1 - R.kurs)) < Math.abs(wrap(tan2 - R.kurs)) ? tan1 : tan2; const d = wrap(ziel - R.kurs); if (Math.abs(wrap(wegKurs - R.kurs)) > Math.PI / 2) R.kurs += d * Math.min(1, dt * 6); }
  }
  // V6.1 Korr. 13:49: Freikommen aus einer Ecke (Auto + Hauswand, Person + Wand): steht der Roller mit Gas > 0,35 s an einem Hindernis fest
  // (< 0,5 m/s, Kontakt in den letzten 0,3 s), dreht er sich wie ein Fahrer, der mit den Füßen nachhilft, aus der Ecke heraus (Richtung der Stoßnormalen, 3 rad/s),
  // bis er nicht mehr in das Hindernis zeigt. Ohne Festhängen wirkt das nicht (Fahrgefühl sonst unverändert).
  { const gasAn = eingabe.tasten.has('up') || (eingabe.stickAn && Math.hypot(eingabe.stickX, eingabe.stickY) > .3);
    R.kontaktAlter = getroffen ? 0 : (R.kontaktAlter ?? 9) + dt; if (getroffen) { const l0 = Math.hypot(wandNx, wandNy) || 1; R.klemmNx = (R.klemmNx || 0) * .9 + wandNx / l0; R.klemmNy = (R.klemmNy || 0) * .9 + wandNy / l0; } else if (R.kontaktAlter > .3) { R.klemmNx = R.klemmNy = 0; } // Normalen über die letzten Stöße mitteln (in einer Ecke wechseln Wand und Auto ab)
    // V6.1 Korr. 13:49 (Rest Parker Seed 163): Festhängen auch an der TATSÄCHLICHEN Lage messen – in einer Ecke pendelt der Roller nach den
    // Stößen mit über 0,5 m/s hin und her, kommt aber nicht vom Fleck. Anker: bleibt er mit Gas und Kontakt 0,35 s innerhalb 0,3 m, hängt er fest.
    if (R.kontaktAlter < .3 && gasAn) { const A = R.klemmA; if (!A || Math.hypot(R.x - A[0], R.y - A[1]) > .3) { R.klemmA = [R.x, R.y]; R.klemmAt = 0; } else R.klemmAt += dt; } else { R.klemmA = null; R.klemmAt = 0; }
    if (R.kontaktAlter < .3 && gasAn && (Math.hypot(R.vx, R.vy) < .5 || R.klemmAt > .35)) R.klemm = Math.max((R.klemm || 0) + dt, R.klemmAt); else R.klemm = 0;
    if (R.klemm > .35) { const l = Math.hypot(R.klemmNx, R.klemmNy); if (l > 1e-6) { const d = wrap(Math.atan2(R.klemmNy, R.klemmNx) - R.kurs); if (Math.abs(d) > 1.2) R.kurs += Math.sign(d) * Math.min(Math.abs(d), 3.0 * dt); } } }
  if (getroffen) R.kontaktZeit = performance.now();
  if (getroffen) { if (!R.inKontakt && performance.now() - (R.letzterStoss || 0) > 400) { R.letzterStoss = performance.now(); spiel.kollisionen++; wackeln = Math.min(.6, Math.hypot(R.vx, R.vy) / 14); } R.inKontakt = true; } else R.inKontakt = false;
}
let strasseTick = 0;
function strasseAktualisieren() {
  if (strasseTick++ % 6) return;
  let best = 1e9, name = '', auf = false;
  for (const i of ausGitter(gitterStr, R.x - 8, R.y - 8, R.x + 8, R.y + 8)) { const t = str[i];
    for (let k = 0; k < t.p.length - 2; k += 2) { const d = abstandSeg(R.x, R.y, t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3])[0]; if (d < t.b / 2 + 1.2) auf = true; if (d < best && t.name) { R.belag=surface(t);best = d; name = t.name; } } }
  for (const f of fl) if (f.t === 'platz' && R.x > f.bb[0] && R.x < f.bb[2] && R.y > f.bb[1] && R.y < f.bb[3] && punktInPoly(R.x, R.y, f.p)) { auf = true; if (f.name) { name = f.name; best = 0; } }
  if (!auf) for (const i of ausGitter(gitterGeb, R.x - 6, R.y - 6, R.x + 6, R.y + 6)) { const b = geb[i].bb; if (R.x > b[0] - 6 && R.x < b[2] + 6 && R.y > b[1] - 6 && R.y < b[3] + 6) { auf = true; break; } } // Gassen/Höfe im Ort zählen als befahrbar
  R.aufStrasse = auf; R.strasse = inMunicipio(R)?tr("Unter dem Municipio","Under the Municipio","Sotto il Municipio"):coveredAt(R)?tr("Durchfahrt · ","Passage · ","Passaggio · ")+(coveredAt(R).name||name||tr("Torbogen","Archway","Arco")):best < 12 ? name : '';
}

// ---------- KI-Autos (einfach, auf dem OSM-Straßengraph) ----------
const autos = []; let nachbarn = [];
const AUTOFARBEN = ['#c8463c', '#3a6fb5', '#e0c24a', '#e8e4da', '#3e8a5a', '#6b6f78', '#2b2b2f', '#d4793a'];
// V5 (t941u + Auswahlkarte 01:00 „auch fahrende Autos und Roller“): Fahrzeuge nur auf Kanten im Kern mit freier Breite >= 4,8 m
// (keine Gassen; werkzeuge/baue_v5.py), auf dem Corso dichter [A]. Spur rechts, Abstand halten, Stopp vor Spieler/Vorderfahrzeug/Hindernis,
// Wenden in Sackgassen und am Spielfeldrand (Kanten außerhalb fehlen im Netz), Wenden nach 8 s Blockade (nicht wegen des Spielers).
const VERKEHR = { corso: 18, sonst: 23, rollerAnteil: .38 };
function autosStart() {
  const G = D.graph; nachbarn = G.knoten.map(() => []); autos.length = 0;
  const blocked=new Set(parker.filter(o=>o.gasse).map(o=>o.kante));
  const ok = (i) => blocked.has(i)?0:(V5.verkehr.length ? V5.verkehr[i] : (G.kanten[i].w >= 5 ? 1 : 0));
  G.kanten.forEach((e, i) => { let len = 0; for (let k = 0; k < e.p.length - 2; k += 2) len += Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]); e.len = len; e.ok = ok(i); if (e.ok && len > 0.5) { nachbarn[e.a].push(i); nachbarn[e.b].push(i); } });
  if (spiel.ohneVerkehr) return;
  const corso = G.kanten.map((e, i) => i).filter((i) => G.kanten[i].ok === 2 && G.kanten[i].len > 8);
  const rest = G.kanten.map((e, i) => i).filter((i) => G.kanten[i].ok === 1 && G.kanten[i].len > 15);
  const neu = (ki, corsoFz) => { const roller = zufall() < VERKEHR.rollerAnteil; const e = G.kanten[ki];
    autos.push({ e: ki, rueck: zufall() < .5, t: zufall() * e.len, v: 0, vmax: roller ? 7 + zufall() * 3 : (corsoFz ? 5 + zufall() * 2 : 6 + zufall() * 3), typ: roller ? 'roller' : 'auto', farbe: AUTOFARBEN[Math.floor(zufall() * AUTOFARBEN.length)], x: 0, y: 0, kurs: 0, blockSeit: 0, corso: corsoFz }); };
  // Length-weighted starts: a long avenue should not receive as little
  // traffic as a single short junction edge of the Corso.
  function spawn(group,num,main){
    const span=group.reduce((v,i)=>v+G.kanten[i].len,0);if(!span)return;
    const bin=span/num;
    for(let n=0;n<num;n++){
     let at=bin*(n+.12+.76*zufall());
     for(const i of group){
      const e=G.kanten[i];
      if(at<=e.len){
       neu(i,main);const a=autos.at(-1);a.t=a.rueck?e.len-at:at;break
      }
      at-=e.len
     }
    }
  }
  spawn(corso,VERKEHR.corso,true);
  const local=i=>i===548||i===549;
  spawn(rest.filter(local),2,false);
  spawn(rest.filter(i=>!local(i)),VERKEHR.sonst,false);
  for (const a of autos) { autoPos(a); a.kurs = a.kursZiel; }
  for(let i=autos.length-1;i>=0;i--)if(Math.hypot(autos[i].x-D.start[0],autos[i].y-D.start[1])<14||inParkerFlache(autos[i].x,autos[i].y,1.1))autos.splice(i,1);
  // keine zwei Fahrzeuge übereinander beim Start
  for (let i = autos.length - 1; i >= 0; i--) for (let j = 0; j < i; j++) if (Math.hypot(autos[i].x - autos[j].x, autos[i].y - autos[j].y) < 6) { autos.splice(i, 1); break; }
  autos.forEach((a,rank)=>{
   a.rank=rank;a.crossings=0;
   // The short-lived neighbour cache contains references to other cars.
   // Keep those links out of the serializable spiel.autos diagnostics.
   Object.defineProperties(a,{near:{writable:true},parking:{writable:true},parkNear:{writable:true}});
   a.half=a.typ==='roller'?1.02:1.955;a.side=a.typ==='roller'?.44:.855
  });
}
function autoLane(a,edge){
 // +Y shows south. Travelling east, the right lane is *below* the centre line.
 // Narrow the lane near the stationary crew on both sides. Enough space
 // remains for opposing cars. Restore the normal offset beyond the junction.
 if((a.e===548||a.e===549)&&Number.isFinite(a.x)){
  const d=Math.hypot(a.x-D.start[0],a.y-D.start[1]);
  if(d<9)return 1.01+.36*clamp((d-4)*.2,0,1)
 }
 return edge.ok===2?(a.passing>0?1.13:.30):Math.min(1.38,edge.w/4)*(a.typ==='roller'?1.15:1)
}
function autoPos(a,dt=0) {
 const e=D.graph.kanten[a.e],p=e.p;
 let s=a.rueck?e.len-a.t:a.t;
 for(let k=0;k<p.length-2;k+=2){
  const u=p[k+2]-p[k],v=p[k+3]-p[k+1],l=Math.sqrt(u*u+v*v);
  if(s>l&&k<p.length-4){s-=l;continue}
  const f=l?clamp(s/l,0,1):0,course=a.rueck?Math.atan2(-v,-u):Math.atan2(v,u);
  if(!dt){
   a.vs=autoLane(a,e);a.kurs=course;a.passing=a.blink=a.turn=0;a.braking=false;
  }
  let aim=course;
  if(a.pivot){
   // Semicircle about a fixed point on the centre line, including the lateral transfer.
   aim=a.pivot.start-a.pivot.angle
  }else if(dt){
   const ahead=a.rueck?s:l-s, j=a.rueck?k-2:k+2;
   let to;
   if(j>=0&&j<p.length-2){
    const x=p[j+2]-p[j],y=p[j+3]-p[j+1];
    to=a.rueck?Math.atan2(-y,-x):Math.atan2(y,x);
   }else if(a.route&&!a.route.reverse)to=a.route.heading;
   if(to!=null&&ahead<2.2)aim+=wrap(to-course)*.5*(1-ahead/2.2);
   a.vs+=clamp(autoLane(a,e)-a.vs,-dt*1.35,dt*1.35)
  }
  a.kursZiel=aim;
  a.kurs=dt?wrap(a.kurs+clamp(wrap(aim-a.kurs),-dt*2.7,dt*2.7)):course;
  a.c=Math.cos(a.kurs);a.s=Math.sin(a.kurs);
  a.x=p[k]+f*u-a.s*a.vs;a.y=p[k+1]+f*v+a.c*a.vs;
  return
 }
}
// Pick the next street before reaching the junction. Traffic randomness is local,
// so the frame rate and the number of cars have no effect on future deliveries.
function autoRoute(a,e){
 const node=a.rueck?e.a:e.b,edges=D.graph.kanten;
 const key=(spiel.seed%65537)*89+a.rank*319+(a.crossings++)*107;
 let options=nachbarn[node].filter(i=>i!==a.e);
 if(a.corso&&hash(key)<.85){
  const main=options.filter(i=>edges[i].ok===2);if(main.length)options=main
 }
 const id=options.length?options[Math.min(options.length-1,Math.floor(hash(key+187)*options.length))]:a.e;
 const r=edges[id],rev=r.b===node&&r.a!==node,p=r.p,k=rev?p.length-2:0,j=rev?k-2:k+2;
 const heading=Math.atan2(p[j+1]-p[k+1],p[j]-p[k]);
 const delta=id===a.e?-Math.PI:wrap(heading-a.kurs);
 return {id,rev,heading,reverse:id===a.e,turn:Math.abs(delta)>.46?Math.sign(delta):0,angle:Math.abs(delta)}
}
function autoHits(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;if(Math.abs(dx)>4.4||Math.abs(dy)>4.4)return false;
 const c=b.c??Math.cos(b.k),s=b.s??Math.sin(b.k),half=b.half??1.95,side=b.side??.85;
 const u=Math.abs(a.c*c+a.s*s),v=Math.abs(a.c*s-a.s*c);
 return Math.abs(a.c*dx+a.s*dy)<a.half+u*half+v*side &&
        Math.abs(a.c*dy-a.s*dx)<a.side+u*side+v*half &&
        Math.abs(c*dx+s*dy)<half+u*a.half+v*a.side &&
        Math.abs(c*dy-s*dx)<side+u*a.side+v*a.half
}
function autosBewegen(dt) {
 const G=D.graph;
 for(const a of autos){
  // At most a few metres change during this short, staggered cache interval.
  if(!a.near||a.fleet!==autos.length||a.parking!==parker||(a.seeNext-=dt)<=0){
   const initial=!a.near;
   a.seeNext=initial?.03+a.rank%8*.017:.14;a.fleet=autos.length;a.parking=parker;
   const near=a.near??=[];near.length=0;
   for(const b of autos)if(a!==b&&Math.abs(a.x-b.x)<25&&Math.abs(a.y-b.y)<25)near.push(b);
   a.parkNear=ausGitter(gitterPark,a.x-15,a.y-15,a.x+15,a.y+15)
  }
  const e=G.kanten[a.e],left=e.len-a.t,c=a.c,s=a.s,roller=a.typ==='roller';
  if(!a.route&&left<14&&!a.pivot)a.route=autoRoute(a,e);
  const route=a.route;
  if(a.blink>0)a.blink-=dt;
  if(a.pivot)a.turn=-1;
  else if(route&&left<11)a.turn=route.turn;
  else if(a.blink<=0)a.turn=0;
  let target=a.vmax;
  if(route&&route.angle>.46){
   const bend=route.reverse?1.5:Math.max(3,6.6-1.8*route.angle);
   target=Math.min(target,Math.sqrt(bend*bend+9*Math.max(0,left-2.25)))
  }
  let waiting=false;
  // Speed relative to the available stopping distance, including space for a scooter.
  function yieldAt(gap,speed=0){
   if(gap<.15&&speed<.1)waiting=true;
   target=Math.min(target,Math.max(0,speed+1.6*gap),Math.sqrt(speed*speed+13*Math.max(0,gap)))
  }
  const px=R.x-a.x,py=R.y-a.y,front=px*c+py*s;
  const player=front>0&&front<11&&Math.abs(py*c-px*s)<a.side+1.07;
  if(player)yieldAt(front-a.half-2.35);
  if(!game.race && Math.abs(a.x-D.start[0])<15 && Math.abs(a.y-D.start[1])<15){
   const dx=D.start[0]-a.x,dy=D.start[1]-a.y,l=dx*c+dy*s;
   if(l>0&&l<14&&Math.abs(dy*c-dx*s)<3.15&&Math.hypot(R.x-D.start[0],R.y-D.start[1])<2.1)
     yieldAt(l-a.half-3.4)
  }
  for(const cop of game.cops){
   const dx=cop.x-a.x,dy=cop.y-a.y,u=dx*c+dy*s;
   if(u>0&&u<11&&Math.abs(dy*c-dx*s)<a.side+.83)yieldAt(u-a.half-1.42)
  }
  a.passing=Math.max(0,a.passing-dt);
  for(const b of a.near){
   const dx=b.x-a.x,dy=b.y-a.y,u=dx*c+dy*s,v=dy*c-dx*s;
   const parallel=c*b.c+s*b.s;
   // At bends and junctions two cars cannot sweep through the same point.
   // Keep the approach clear until the first vehicle has crossed the node.
   if(left<12&&!route?.reverse&&a.e!==b.e&&u>-.5&&parallel<.82){
    const node=a.rueck?e.a:e.b,ne=G.kanten[b.e],before=(b.rueck?ne.a:ne.b)===node;
    const after=(b.rueck?ne.b:ne.a)===node;
    if(before&&ne.len-b.t<12||after&&b.t<4.2){
     const distB=ne.len-b.t;
     if(after||distB<left-.1||Math.abs(left-distB)<=.1&&a.rank>b.rank)yieldAt(left-4.9);
     if(e.ok===2||ne.ok===2)a.passing=.67;
    }
   }
   if(parallel<-.70&&u>-.5&&u<18&&Math.abs(v)<4.4){
    a.passing=.62;
    if(e.ok===2&&u>0&&u<6&&Math.abs(v)<a.side+b.side+.09)yieldAt(u-a.half-b.half-.35)
   }else if(parallel>.70&&u>0&&u<15&&Math.abs(v)<a.side+b.side+.22){
    yieldAt(u-a.half-b.half-.94,b.v*parallel)
   }else if(Math.abs(parallel)<=.70&&Math.abs(v)<12){
    // Crossing paths. The earlier arrival passes first. For similar arrivals
    // give way to the vehicle on the right, instead of both braking together.
    const other=-v/(c*b.s-s*b.c),ours=u+other*parallel;
    if(ours>0&&ours<13&&other>-b.half-1&&other<12){
     const dtCross=ours/Math.max(2,a.v)-other/Math.max(2,b.v);
     if(other<b.half+.8||dtCross>.52||Math.abs(dtCross)<=.52&&v>0)yieldAt(ours-a.half-b.side-.85)
    }
   }
  }
  if(a.passing>0&&e.ok===2)target=Math.min(target,3.8);
  const look=a.half+Math.max(2,Math.min(6.6,.6*a.v)),x=a.x+look*c,y=a.y+look*s;
  for(const i of a.parkNear){
   const o=parker[i];if(Math.abs(o.x-x)>3.2||Math.abs(o.y-y)>3.2)continue;
   const [qx,qy,inside]=rechteckPunkt(o,x,y,1.95,.85);
   if(inside||(qx-x)**2+(qy-y)**2<(a.side+.07)**2){target=0;waiting=true}
  }
  if(a.blockSeit>1.3&&!a.reverseFor&&a.t>.52&&!player&&Math.hypot(px,py)>5){
   // A congested blind bend can put two vehicles nose-to-nose. The one
   // with clearance behind it backs up before attempting a new turn.
   const behind=a.near.some(b=>{
    const dx=b.x-a.x,dy=b.y-a.y;
    return dx*c+dy*s<0&&dx*c+dy*s>-6&&Math.abs(dy*c-dx*s)<a.side+b.side+.25
   });
   if(!behind&&a.near.some(b=>dist(a,b)<5&&b.v<.5&&!b.reverseFor)){
    a.reverseFor=Math.min(2.9,a.t-.18);a.blockSeit=0;
   }
  }
  if(!a.reverseFor&&!a.pivot&&(route?.reverse&&left<=Math.min(3.1,e.len*.69)||a.blockSeit>8&&!player)){
   a.pivot={start:a.kurs,angle:0};a.route=null;a.turn=-1;a.blockSeit=0;
   spiel.verkehrWenden=(spiel.verkehrWenden||0)+1
  }
  const oldX=a.x,oldY=a.y,oldK=a.kurs,oldT=a.t,oldVs=a.vs,oldRev=a.rueck,oldE=a.e;
  const prevAngle=a.pivot?.angle;
  a.braking=waiting||target<a.v-.45;
  a.v+=clamp(target-a.v,-dt*8.6,dt*(roller?4.8:3.6));
  if(a.reverseFor){
   a.v=0;a.braking=true;
   const back=Math.min(a.reverseFor,dt*1.65);
   a.t-=back;a.reverseFor-=back
  }else if(a.pivot){
   a.v=0;
   if(!player)a.pivot.angle=Math.min(Math.PI,a.pivot.angle+dt*1.83)
  }else{
   a.t+=a.v*dt;
   if(a.t>=e.len&&route&&!route.reverse){
    a.e=route.id;a.rueck=route.rev;a.t-=e.len;
   }
  }
  autoPos(a,dt);
  // A hard clearance check covers the last centimetres, even during turns.
  let blocked=false;
  for(const b of a.near)if(autoHits(a,b)){blocked=true;break}
  if(!blocked)for(const id of a.parkNear)if(autoHits(a,parker[id])){blocked=true;break}
  if(!blocked&&Math.abs(px)<4&&Math.abs(py)<4){
   const u=R.x-a.x,v=R.y-a.y;
   if(u*u+v*v<px*px+py*py&&Math.abs(u*a.c+v*a.s)<a.half+.7&&Math.abs(v*a.c-u*a.s)<a.side+.7)blocked=true
  }
  if(blocked){
   a.x=oldX;a.y=oldY;a.kurs=oldK;a.t=oldT;a.vs=oldVs;a.rueck=oldRev;a.e=oldE;
   a.c=c;a.s=s;a.braking=true;a.v=0;
   if(a.pivot)a.pivot.angle=prevAngle
  }else if(a.pivot&&a.pivot.angle===Math.PI){
   a.rueck=!a.rueck;a.t=e.len-a.t;a.pivot=null;a.turn=0
  }else if(oldE!==a.e){
   a.route=null;a.blink=.53
  }
  a.blockSeit=!a.reverseFor&&!player&&(blocked||waiting&&a.v<.2)?a.blockSeit+dt:0
 }
}

// ---------- Zeichnen ----------
let kam = { x: 0, y: 0, z: 3 }, wackeln = 0;
function groesse() {
  dpr = Math.min(window.devicePixelRatio || 1, OPT ? 1.7 : 2); vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const basis = Math.min(vw, vh) / KAMERA_SICHT_M;
  const neu = Math.min(27, Math.max(17, Math.round(basis * dpr * 1.84)));
  if (neu !== kachelSkala) { kachelSkala = neu; kacheln.clear(); }
}
// 15 % näher über die gesamte Kurve. Der Fokus nutzt denselben Standwert.
const ZOOM=Object.freeze({stand:2.07,vmax:1.61});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function zoomBasis(){return Math.min(vw,vh)/KAMERA_SICHT_M}
function pursuit(dt){
 let nearest=null,d=Infinity;
 if(game.autoFocus&&!game.race&&!game.free&&game.shield<=0&&game.grace<=0)
 for(const c of game.cops){const r=dist(c,R);if((c.lost||0)<1.1&&r<d){nearest=c;d=r}}
 const chase=d<(game.pursuit?24:16);
 if(chase!==!!game.pursuit){
  game.pursuit=chase;document.body.classList.toggle('pursuit',chase);$('chase').hidden=!chase
 }
 game.intensity=((game.intensity||0)+(+chase-(game.intensity||0))*(1-Math.exp(-dt*(chase?4:2.5))));
 return chase?nearest:null
}
function frameCamera(dt){
 const v=Math.hypot(R.vx,R.vy),z0=zoomBasis(),t=Math.min(1,v/VMAX_STRASSE);
 const tail=pursuit(dt),f=game.intensity;
 const factor=ZOOM.stand+(ZOOM.vmax-ZOOM.stand)*t*t*(3-2*t)*(1-f);
 const next=clamp(spiel.zoomHalt??factor,ZOOM.vmax,ZOOM.stand);
 const old=clamp(kam.z/z0,ZOOM.vmax,ZOOM.stand);
 spiel.zoomFaktor=clamp(old+(next-old)*(1-Math.exp(-dt*(2.5+f*2))),ZOOM.vmax,ZOOM.stand);
 kam.z=spiel.zoomFaktor*z0;
 // Im Nahkampf den Ausschnitt etwas zur nächsten Streife verlagern. Lenkung bleibt nordorientiert.
 const w=vw/kam.z,h=vh/kam.z,lead=.72*(1-f);
 const u=R.vx*lead+(tail?(tail.x-R.x)*.24*f:0);
 const v0=R.vy*lead+(tail?(tail.y-R.y)*.24*f:0)+(document.body.classList.contains('touch')?.047*h:0);
 const k=1-Math.exp(-dt*5.2);
 kam.x=R.x+clamp((kam.x-R.x)*(1-k)+clamp(u,-w*.22,w*.22)*k,-w*.23,w*.23);
 kam.y=R.y+clamp((kam.y-R.y)*(1-k)+clamp(v0,-h*.15,h*.19)*k,-h*.16,h*.20);
}
function chaseFX(ox,oy){
 if(game.intensity<.04||reduced)return;
 const x=(R.x-ox)*kam.z,y=(R.y-oy)*kam.z;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 const force=clamp(Math.abs(R.v)/13,0,1);
 ctx.globalAlpha=game.intensity*(.28+force*.72);
 for(let i=0;i<48;i++){
  const h=hash(i+624),side=i%4,z=hash(i+60);
  const a=side<2?side*vw:vw*h,b=side<2?vh*h:(side-2)*vh;
  const p=(z+spiel.zeit*1.6)%1;
  ctx.globalAlpha=game.intensity*(.09+.33*force)*(1-p);
  ctx.strokeStyle=i%6?'#fff5ce':i%12?'#ff8141':'#64caff';ctx.lineWidth=1+3*z;
  const r=(.04+.21*z)*(1-p);
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+(x-a)*r,b+(y-b)*r);ctx.stroke()
 }
 ctx.restore()
}
function cityEdge(g,x,y,w,s,planY){
 if(kern.length){
  const poly=new Path2D();let near=false;
  for(let i=0;i<kern.length;i+=2){
   const u=(kern[i]-x)*s,v=(planY(kern[i],kern[i+1])-y)*s;
   if(i===0)poly.moveTo(u,v);else poly.lineTo(u,v);
   if(u>-30*s&&u<(w+30)*s&&v>-30*s&&v<(w+30)*s)near=true
  }
  poly.closePath();
  const shade=new Path2D(poly);shade.rect(0,0,w*s,w*s);g.fillStyle='rgba(40,28,16,.30)';g.fill(shade,'evenodd');
  if(near){
   g.save();
   if(x<1795&&x+w>1742){
    g.beginPath();g.rect(0,0,w*s,w*s);
    g.moveTo((1743-x)*s,(planY(1743,677.5)-y)*s);
    for(const [a,b] of [[1788,677.5],[1788,712.5],[1743,712.5]])g.lineTo((a-x)*s,(planY(a,b)-y)*s);
    g.closePath();g.clip('evenodd')
   }
   g.strokeStyle='#1f1c1e88';g.lineWidth=.9*s;g.stroke(poly);
   g.setLineDash([1.6*s,1.2*s]);g.strokeStyle='#f2e6c4';g.lineWidth=.45*s;g.stroke(poly);g.restore()
  }
 }
 if(x<1795&&x+w>1734&&y<planY(1767,716)&&y+w>planY(1767,672))panorama(g,s,x,y,planY);
 for(const q of V5.rand_sperren||[]){
  if(q[0]<x-8||q[0]>x+w+8)continue;
  const py=planY(q[0],q[1]);if(py>y-8&&py<y+w+8)zeichneSperre(g,q,s,x,y+q[1]-py)
 }
 g.save();g.globalAlpha=.075;g.fillStyle=pattern(g,'grain',s);g.fillRect(0,0,s*w,s*w);g.restore()
}
function drawOverhead(dt){
 if(!hillside)hillside=window.SR3D({D,streets,ctx,buf,quota,climb,clamp,hash,game,R,kam,spiel,roofs,pattern,roofTexture,flatRoof,roofDetails,
  navarroSquare:sanGiorgio.square,trees:baeume,drawTree:zeichneBaum,coveredAt,passagen,belfry,inside:punktInPoly,gateData:V5,roofScene:zeichneDachszene,roofAt,cityEdge,roads:str,driveable:FAHR_KLASSEN,roadWidth:fahrbahnHalbe,occupiedAt:aufDach});
 const {ox,oy,z,under}=hillside.render(dt,vw,vh,dpr),{project,planY,terraceY}=hillside;
 if(!spiel.bereit)return;
 const x1=ox+vw/kam.z,y1=oy+vh/kam.z,ry=planY(R.x,R.y),playerOrigin=oy+R.y-ry;
 const visible=(x,y,r=3)=>x>ox-r&&x<x1+r&&y>oy-r&&y<y1+r;
 function at(q,draw){
  if(q.x<ox-4||q.x>x1+4)return;
  const py=planY(q.x,q.y);
  if(py<oy-4||py>y1+4||dist(q,R)>3.6&&coveredAt(q))return;
  ctx.save();
  if(draw===zeichneParker||draw===zeichneAuto)hillside.clipTraffic(q.x,py);
  ctx.translate(0,py-q.y);draw(q);ctx.restore()
 }
 const portalY=planY(sanGiorgio.x,sanGiorgio.y);
 if(visible(sanGiorgio.x,portalY,6))drawSanGiorgio(portalY);
 for(const q of VITA.spots){
  const y=planY(q[0],q[1]);if(visible(q[0],y))aperitivo(q[0],y,q[2],q[3]/1.48,q[4],false)
 }
 for(const q of VITA.roofs){
  const y=terraceY(q[0],q[1],q[4],q[5]);if(visible(q[0],y,5))aperitivo(q[0],y,q[2],q[3],q[4]%12,true)
 }
 for(const q of places){
  const p=q.front;if(!p)continue;
  const py=planY(p.x,p.y,p.signH??2.4);
  if(visible(p.x,py)){ctx.save();ctx.translate(0,py-p.y);awning(q);ctx.restore()}
 }
 lightPass(ox,oy,z,planY);
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.font='700 12px system-ui';ctx.textAlign='center';
 for(const w of wz){
  const {x,y}=project(...w.c,12);
  if(x< -30||x>vw+30||y<30||y>vh-54||Math.hypot(x-(R.x-ox)*kam.z,y-(ry-oy)*kam.z)<52)continue;
  const b=ctx.measureText(w.n).width+14;
  ctx.fillStyle='#191928cd';ctx.beginPath();ctx.roundRect(x-b/2,y-10,b,20,7);ctx.fill();ctx.fillStyle='#ffedcd';ctx.fillText(w.n,x,y+4)
 }
 for(const o of D.orte||[]){
  const {x,y}=project(...o.c);
  if(x> -60&&x<vw+60&&y> -60&&y<vh+60)zeichneOrt(o,x,y)
 }
 ctx.restore();
 drawRoadGuide(planY);
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);arches(ctx,kam.z,ox,oy,planY,Math.max(vw,vh));ctx.restore();
 for(const m of muenzen)if(m.da)at(m,zeichneMuenze);
 for(const p of parker)at(p,zeichneParker);
 for(const m of menschen)at(m,zeichneMensch);
 for(const a of autos)at(a,zeichneAuto);
 drawArcade(planY);drawCrew(planY);
 ctx.save();ctx.translate(0,ry-R.y);
 if(under)ctx.globalAlpha=.86;
 zeichneRoller();ctx.restore();
 lastSigns=[];chaseFX(ox,playerOrigin);shopSigns(ox,playerOrigin,project);crewLabel(ox,playerOrigin,project);drawPointer(ox,playerOrigin)
}
function zeichne(dt) {
  frameCamera(dt);
  if(perspective&&(!spiel.bereit||game.screen==='run'||(game.screen==='panel'&&hillside))){
   ctx.save();
   try{drawOverhead(dt);return
   }catch(error){spiel.fehler.push(String(error));console.error(error);perspective=false;hillside=null;failed3D=true}
   finally{ctx.restore()}
  }
  const sx=0,sy=0;
  const z = kam.z * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1f1c1e'; ctx.fillRect(0, 0, cv.width, cv.height);
  const ox = kam.x - cv.width / 2 / z + sx / kam.z, oy = kam.y - cv.height / 2 / z + sy / kam.z;
  const km = kachelM(); const tx0 = Math.floor(ox / km), ty0 = Math.floor(oy / km), tx1 = Math.floor((ox + cv.width / z) / km), ty1 = Math.floor((oy + cv.height / z) / km);
  let neuGezeichnet = 0; ctx.imageSmoothingEnabled = true;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    let c = kachel(tx, ty);
    if (!c && neuGezeichnet < (spiel.frames < 4 ? 12 : 2)) { c = kachelSofort(tx, ty); neuGezeichnet++; }
    const dx = (tx * km - ox) * z, dy = (ty * km - oy) * z, gr = km * z;
    if (c) ctx.drawImage(c, dx, dy, gr + .45, gr + .45); else { ctx.fillStyle = FARBE.feld; ctx.fillRect(dx, dy, gr + 1, gr + 1); }
  }
  if(OPT&&!neuGezeichnet&&spiel.frames%4===0)warm(ox,oy,cv.width/z,cv.height/z,km);
  // Wahrzeichen-Namen (Bildschirmschrift)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center';
  for (const w of wz) { const X = (w.c[0] - ox) * kam.z, Y = (w.c[1] - oy) * kam.z; if (X < -60 || X > vw + 60 || Y < -20 || Y > vh + 20) continue;
    const t = w.n; const b = ctx.measureText(t).width + 12;
    ctx.fillStyle = 'rgba(31,28,30,.72)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X - b / 2, Y - 9, b, 18, 9) : ctx.rect(X - b / 2, Y - 9, b, 18); ctx.fill(); ctx.fillStyle = '#f6e7bf'; ctx.fillText(t, X, Y + 4); }
  // V4: Orte aus der bestätigten Ortsliste (fiktiv dargestellt, ohne Firmenname): Roller-Werkstatt
  for (const o of (D.orte || [])) { const X = (o.c[0] - ox) * kam.z, Y = (o.c[1] - oy) * kam.z; if (X < -60 || X > vw + 60 || Y < -60 || Y > vh + 20) continue; zeichneOrt(o, X, Y); }
  // Fahrzeuge über den Namensschildern, damit der Roller nie verdeckt wird
  ctx.setTransform(z, 0, 0, z, -ox * z, -oy * z);
  drawVita(ox,oy,ox+cv.width/z,oy+cv.height/z);lightPass(ox,oy,z);drawRoadGuide();drawGrades(ox,oy);for (const m of muenzen) if (m.da && m.x > ox - 3 && m.x < ox + cv.width / z + 3 && m.y > oy - 3 && m.y < oy + cv.height / z + 3) zeichneMuenze(m);
  for (const i of ausGitter(gitterPark, ox - 3, oy - 3, ox + cv.width / z + 3, oy + cv.height / z + 3)) withStreetClip(parker[i],zeichneParker);
  for (const m of menschen) if (m.x > ox - 3 && m.x < ox + cv.width / z + 3 && m.y > oy - 3 && m.y < oy + cv.height / z + 3) zeichneMensch(m);
  for (const a of autos) if (Math.abs(a.x - kam.x) < cv.width / z && Math.abs(a.y - kam.y) < cv.height / z) withStreetClip(a,zeichneAuto);
  drawArcade();drawCrew();zeichneRoller();coverPassages(ox,oy,z,km);chaseFX(ox,oy);shopSigns(ox,oy);crewLabel(ox,oy);drawPointer(ox,oy);
}
// The classic map uses unprojected roof outlines. Clip even the offset
// contact shadows and mirrors, including traffic paused behind a parked car.
function withStreetClip(car,draw){
 const {x,y}=car,r=3.4;
 ctx.save();
 for(const id of ausGitter(gitterGeb,x-r,y-r,x+r,y+r)){
  const q=geb[id],b=q.bb;
  if(b[0]>x+r||b[1]>y+r||b[2]<x-r||b[3]<y-r)continue;
  ctx.beginPath();ctx.rect(x-r,y-r,2*r,2*r);pfad(ctx,q.p,1,0,0);ctx.closePath();ctx.clip('evenodd')
 }
 draw(car);ctx.restore()
}
function zeichneAuto(a) {
  ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.kurs);
  if(a.typ==='roller'){
   S1.cast(ctx,a.kurs,2.01,.71,.51);
   S1.roadBike(ctx,spiel.zeit||0,false,false,a)
  }else carBody(a);
  ctx.restore()
}
// Coin progress sits on the existing rider halo. A continuous arc shows the
// remaining shield or immunity instead of adding a second status panel.
function drawHalo(){
 if(game.race)return;
 const shield=game.shield>0,immune=!shield&&game.grace>0;
 const together=game.club&&dist(R,game.club)<2;
 const r=together?1.52:Math.max(2.04,21/kam.z),gap=.09,angle=Math.PI*2;
 ctx.save();ctx.rotate(-R.kurs-Math.PI/2);ctx.lineCap='round';
 function arc(a,b,w,col){
  if(b-a<.0001)return;
  ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.arc(0,0,r,a,b);ctx.stroke()
 }
 if(shield||immune){
  arc(0,angle,.29,'#142030c9');
  const f=clamp(shield?game.shield/8:game.grace/5,0,1);
  arc(0,angle*f,.166,shield?'#5cffe7':'#fff8dd');
  if(shield)arc(0,angle*f,.054,'#eefffc')
 }else if(!game.free){
  for(let i=0;i<3;i++){
   const a=i*angle/3+gap,b=(i+1)*angle/3-gap;
   arc(a,b,.209,'#142030b0');arc(a,b,i<game.combo?.136:.082,i<game.combo?'#ffcd32':'#fff3d4c2')
  }
 }else arc(0,angle,.089,'#fff6d8a6');
 ctx.restore()
}
function zeichneRoller() {
  ctx.save();
  ctx.translate(R.x,R.y);ctx.rotate(R.kurs);
  if(ton.aufheulen){
    // Auspuff rechts am Heck. Die Kamera und die Kollisionsform bleiben ruhig.
    const z=performance.now()*.0028,stretch=1.55+Math.min(2,Math.abs(R.v)*.15);
    ctx.save();ctx.translate(-.83,.31);
    for(let i=0;i<6;i++){
      const phase=(z+i/6)%1,d=.08+phase*.39;
      const x=-phase*stretch,y=.18*phase+Math.sin((i+phase)*3)*phase*.22;
      ctx.globalAlpha=.78*(1-phase)**1.5;
      ctx.fillStyle='#48404a';ctx.beginPath();ctx.ellipse(x,y+.045,d*1.6,d,0,0,7);ctx.fill();
      ctx.fillStyle='#e5edf1';ctx.beginPath();ctx.ellipse(x+.028,y-.025,d*1.55,d*.89,0,0,7);ctx.fill()
    }
    ctx.restore()
  }
  drawHalo();
  const mR=Math.max(1,10.5/kam.z);ctx.scale(ROLLER_GRAFIK*mR*(1+.1*game.intensity), ROLLER_GRAFIK*mR*(1+.1*game.intensity));
  const bank=Math.atan(R.v*R.v*Math.tan(R.delta)/(RADSTAND*9.81))*.8;
  S1.cast(ctx,R.kurs,1.99,.735,.64);
  S1.draw(ctx,window.motorinoPaint,R.delta,0,bank,R.braking);ctx.restore();
}

// ---------- Eingabe ----------
const TASTEN = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake' };
window.addEventListener('keydown', (e) => { if(game.screen!=='run')return; const t = TASTEN[e.code]; if (t) { eingabe.tasten.add(t); e.preventDefault(); }  });
window.addEventListener('keyup', (e) => { const t = TASTEN[e.code]; if (t) eingabe.tasten.delete(t); });
window.addEventListener('blur', () => { eingabe.tasten.clear(); eingabe.stickAn = false; eingabe.stickX = eingabe.stickY = 0; });
function touchAn() { document.body.classList.add('touch'); }
if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) touchAn();
window.addEventListener('touchstart', touchAn, { passive: true, once: true });
// Schwebender Stick: Daumen irgendwo im Stickfeld aufsetzen, dort erscheint der Stick
function bindStick(zone,basis,kn){
  let id=null,mx=0,my=0,radius=1;
  function move(e){
    if(e.pointerId!==id)return;
    const x=e.clientX-mx,y=e.clientY-my,length=Math.hypot(x,y);
    const scale=1/Math.max(radius,length);
    eingabe.stickX=x*scale;eingabe.stickY=y*scale;eingabe.stickAn=true;
    kn.style.transform=`translate(${eingabe.stickX*radius}px,${eingabe.stickY*radius}px)`;
    if(length>12)document.body.classList.add('gefahren')
  }
  zone.addEventListener('pointerdown',e=>{
    if(id!==null||game.screen!=='run')return;
    e.preventDefault();id=e.pointerId;
    try{zone.setPointerCapture(id)}catch{}
    // Clamp only the drawing. A touch near any screen edge starts at zero throttle.
    const rect=zone.getBoundingClientRect(),r=basis.getBoundingClientRect().width/2;
    mx=e.clientX;my=e.clientY;radius=Math.max(1,r*.8);
    basis.style.left=clamp(mx-rect.left-r,0,Math.max(0,rect.width-2*r))+'px';
    basis.style.top=clamp(my-rect.top-r,0,Math.max(0,rect.height-2*r))+'px';
    basis.style.bottom=basis.style.right='auto';basis.classList.add('an');move(e)
  });
  function end(e){
    if(e.pointerId!==id)return;
    id=null;kn.style.transform='';eingabe.stickX=eingabe.stickY=0;eingabe.stickAn=false;R.stickDiff=null;
    basis.classList.remove('an');basis.style.left=basis.style.top=basis.style.bottom=basis.style.right=''
  }
  zone.addEventListener('pointermove',move);
  zone.addEventListener('stopstick',()=>end({pointerId:id}));
  for(const name of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(name,end)
}
bindStick($('stickzone'),$('stickbasis'),$('stickknopf'));

['gesturestart', 'contextmenu'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));


// ---------- Rollersound (Korrektur 6.1): 50-ccm-Zweitakt-Roller, selbst synthetisiert (keine Tondatei, keine fremde Aufnahme) ----------
// Entscheidung [T t971u, 28.11.2026 12:31, laut Alfreds Weitergabe]: Variante A ist der Standardton des eigenen Rollers, B bleibt für getunte Roller
// wählbar (?ton=b), Variante C und der V6-Ton sind entfernt. Der Klangkern steht in js/roller_sound.js (diskrete Zündimpulse mit Zeit-Jitter,
// Resonatorbank für Auspuff/Topf, Aussetzer und Knallen im Schiebebetrieb; läuft als AudioWorklet, Ersatz ScriptProcessor).
// Drehzahlquellen (Werkstatt-Handbücher, nicht der Klang): Vespa ET2 50 / LX50 2T, Leerlauf 1.800 ± 100/min.
const ton = spiel.ton = { status: 'aus', drehzahl: 0, frequenz: 0, aufheulen: false, an: true, variante: /[?&]ton=b(&|$)/i.test(optionsQuery) ? 'B' : 'A', art: '', fehler: '' };
let AC = null, tonMotor = null, tonLaedt = false;
function tonStarten() {
  if(!ton.an)return; if (AC && (AC.state === 'suspended'||AC.state === 'interrupted')) AC.resume().catch(()=>{});
  if (AC || tonLaedt || !ton.an) return;
  const K = window.AudioContext || window.webkitAudioContext; if (!K || !window.RollerSound) { ton.status = 'nicht unterstützt'; return; }
  tonLaedt = true; AC = new K(); AC.onstatechange = () => { ton.status = AC.state; }; ton.status = AC.state;
  window.RollerSound.erstelle(AC, { variante: ton.variante, lautstaerke: ton.an ? .68 : 0 }).then((m) => { tonMotor = m; ton.art = m.art; ton.fehler = m.fehler || ''; tonAktualisieren(0); if(game.screen!=='run')m.lautstaerke(0); })
    .catch((e) => { ton.fehler = String(e); ton.status = 'Fehler'; }).finally(() => { tonLaedt = false; });
}
let tonAnAlt = true;
function tonAktualisieren(dt) {
  if (!AC || !tonMotor) return;
  const v = Math.abs(R.v), gasStick = eingabe.stickAn ? Math.min(1, Math.hypot(eingabe.stickX, eingabe.stickY)) : 0, gasTaste = eingabe.tasten.has('up') ? 1 : 0;
  const gas = Math.max(gasStick, gasTaste);
  tonMotor.setze({ gas, tempo: clamp(v / VMAX_STRASSE+gas*R.slope*1.14,0,1), aufheulen: ton.aufheulen });
  if (tonAnAlt !== ton.an) { tonAnAlt = ton.an; tonMotor.lautstaerke(ton.an ? .68 : 0); }
  ton.drehzahl = tonMotor.drehzahl; ton.frequenz = tonMotor.drehzahl / 60;
}

// Der Impuls läuft auch dann vollständig, wenn ein Tippen zwischen zwei
// Bildern erfolgt. Audio sofort bedienen, unabhängig von der Bildrate.
function bindRev(k,keys=window){
 let pointer=null,keyboard=false,until=0,timer=null;
 function apply(on){
  if(ton.aufheulen===on)return;
  ton.aufheulen=on;
  game.armed=on&&!game.boost&&!game.cool;
  k.classList.toggle('an',on);
  if(on)tonStarten();
  tonAktualisieren(0)
 }
 function release(){
  clearTimeout(timer);
  if(pointer!==null||keyboard)return;
  const left=until-performance.now();
  if(left>0)timer=setTimeout(release,Math.ceil(left));
  else apply(false)
 }
 function fire(){
  until=performance.now()+480;
  clearTimeout(timer);apply(true)
 }
 function cancel(){pointer=null;keyboard=false;until=0;release()}
 k.addEventListener('pointerdown',e=>{
  if(game.screen!=='run'||pointer!==null||e.button>0)return;
  e.preventDefault();pointer=e.pointerId;
  try{k.setPointerCapture(pointer)}catch(_){}
  fire()
 });
 function lift(e){
  if(e.pointerId!==pointer)return;
  pointer=null;
  if(e.type==='pointercancel')until=0;
  release()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])k.addEventListener(name,lift);
 keys.addEventListener('pointerup',lift);
 keys.addEventListener('pointercancel',lift);
 // Tastatur- und assistive Aktivierung des fokussierten Buttons.
 k.addEventListener('click',e=>{if(e.detail===0&&game.screen==='run'){fire();release()}});
 keys.addEventListener('keydown',e=>{
  if(game.screen!=='run'||e.code!=='KeyH'||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();keyboard=true;fire()
 });
 keys.addEventListener('keyup',e=>{if(e.code==='KeyH'){keyboard=false;release()}});
 keys.addEventListener('blur',cancel);
 return cancel
}
const cancelRev=bindRev($('aufheulen'));

// ---------- Schleife ----------
let fpsLetzt = 0; const fpsFenster = [];
// Eingebaute Messung (?fps=1): Abstände zwischen Bildern der letzten ~10 s (600 Bilder), p50/p95 und Ruckler > 50 ms. Thorsten kann damit auf dem eigenen Handy messen.
spiel.frameStats = () => { const a = fpsFenster.slice().sort((u, v) => u - v), n = a.length, q = (p) => n ? +a[Math.min(n - 1, Math.floor(p * n))].toFixed(1) : 0; return { n, p50: q(.5), p95: q(.95), p99: q(.99), max: n ? +a[n - 1].toFixed(1) : 0, ueber50: a.filter((v) => v > 50).length }; };
spiel.frameReset = () => { fpsFenster.length = 0; fpsLetzt = 0; };
let zuletzt = 0, akku = 0, fpsZeit = 0, fpsZaehl = 0, hudZeit = 0;
const profil = spiel.profil = { an: false, rahmen: [], kachelMs: 0, kachelN: 0, physikMs: 0, autosMs: 0, zeichneMs: 0, tonMs: 0, n: 0 };
spiel.profilStart = () => { profil.an = true; profil.rahmen = []; profil.kachelMs = 0; profil.kachelN = 0; profil.physikMs = 0; profil.autosMs = 0; profil.zeichneMs = 0; profil.tonMs = 0; profil.n = 0; };
spiel.profilStand = () => ({ kachelMs: +profil.kachelMs.toFixed(1), kachelN: profil.kachelN, physikMs: +profil.physikMs.toFixed(1), autosMs: +profil.autosMs.toFixed(1), zeichneMs: +profil.zeichneMs.toFixed(1), tonMs: +profil.tonMs.toFixed(1), n: profil.n, rahmen: profil.rahmen.slice() });
spiel.zoomHalt = null;
spiel.setzeZoom = (f) => { spiel.zoomHalt = clamp(f,ZOOM.vmax,ZOOM.stand); kam.z = zoomBasis() * spiel.zoomHalt; };
spiel.zoomFrei = () => { spiel.zoomHalt = null; };
spiel.zoomInfo = () => ({ stand: ZOOM.stand, vmax: ZOOM.vmax, basis: zoomBasis(), z: kam.z, faktor: kam.z / zoomBasis(), vw, vh, dpr, opt: OPT, kachelSkala });
function schleife(t) {
  const dt = Math.min(.1, (t - zuletzt) / 1000 || 0); zuletzt = t;
  if(game.screen!=='run' && spiel.bereit){requestAnimationFrame(schleife);return} const tA = profil.an ? performance.now() : 0;
  akku += dt; const SCHRITT = 1 / 60; let n = 0; while (game.screen==='run' && akku >= SCHRITT && n < 6) { const tP = profil.an ? performance.now() : 0; physik(SCHRITT); if (profil.an) profil.physikMs += performance.now() - tP; const tV = profil.an ? performance.now() : 0; autosBewegen(SCHRITT); if (profil.an) profil.autosMs += performance.now() - tV; akku -= SCHRITT; n++; } if(n===6 || game.screen!=='run')akku=0;
  const tZ = profil.an ? performance.now() : 0; zeichne(dt); if (profil.an) profil.zeichneMs += performance.now() - tZ;
  const tT = profil.an ? performance.now() : 0; tonAktualisieren(dt);mixSound(); if (profil.an) profil.tonMs += performance.now() - tT;
  if (profil.an) { const rahmen = performance.now() - tA; profil.rahmen.push(+rahmen.toFixed(2)); profil.n++; }
  spiel.frames++; fpsZaehl++; fpsZeit += dt;
  { const roh = t - (fpsLetzt || t); fpsLetzt = t; if (roh > 0 && roh < 2000) { fpsFenster.push(roh); if (fpsFenster.length > 600) fpsFenster.shift(); } }
  if (fpsZeit >= 1) { spiel.fps = Math.round(fpsZaehl / fpsZeit); fpsZaehl = 0; fpsZeit = 0; if (spiel.zeigFps) { const st = spiel.frameStats(); $('fps').innerHTML = spiel.fps + ' fps<br>p50 ' + st.p50 + ' ms<br>p95 ' + st.p95 + ' ms<br>&gt;50 ms: ' + st.ueber50 + ' von ' + st.n; } }
  hudZeit += dt; if (hudZeit > .1) { hudZeit = 0; $('kmh').textContent = Math.round(Math.abs(R.v) * 3.6); if ($('euro') && $('euro').textContent !== String(spiel.geld)) geldSetzen(spiel.geld); if (spiel.zeigPos) { const [la, lo] = w2ll(R.x, R.y); $('pos').textContent = 'x ' + R.x.toFixed(1) + '  y ' + R.y.toFixed(1) + '  ·  ' + la.toFixed(6) + ', ' + lo.toFixed(6) + '  ·  ' + Math.round(((R.kurs * 180 / Math.PI) % 360 + 360) % 360) + '°'; } const s = R.strasse; if ($('roadName').textContent !== s) $('roadName').textContent = s; zeichneMini();updateUI(); }
  if (!spiel.bereit) { spiel.bereit = true; spiel.ladeMs = Math.round(performance.now()); $('laden').textContent=tr("Spiel starten","Start game","Inizia partita");$('play').disabled=$('free').disabled=false; }
  requestAnimationFrame(schleife);
}
// Test-Schnittstelle (nur lesen bzw. Position setzen; keine Netzwerkfunktion)
spiel.stick = (x, y) => { eingabe.stickX = x; eingabe.stickY = y; eingabe.stickAn = x !== 0 || y !== 0; }; // nur für den Selbsttest (Autopilot)
spiel.setzePose = (x, y, kurs) => { hillside?.reset();Object.assign(R, { x, y, kurs: kurs ?? R.kurs, vx: 0, vy: 0 }); kam.x = x; kam.y = y; };
const leser = document.createElement('canvas'); leser.width = leser.height = 1; const leserCtx = leser.getContext('2d', { willReadFrequently: true });
spiel.kachelHash = (tx, ty) => { const c = kachelSofort(tx, ty), d = c.getContext('2d').getImageData(0, 0, KACHEL_PX, KACHEL_PX).data; let x = 2166136261; for (let i = 0; i < d.length; i++) { x ^= d[i]; x = Math.imul(x, 16777619) >>> 0; } return x; }; // Testhaken: Prüfsumme einer Kachel
spiel.kachelPNG = (tx, ty) => kachelSofort(tx, ty).toDataURL('image/png');
spiel.pixelWelt = (x, y) => { const km = kachelM(); const tx = Math.floor(x / km), ty = Math.floor(y / km); const c = kachelSofort(tx, ty); const px = Math.floor((x - tx * km) * kachelSkala), py = Math.floor((y - ty * km) * kachelSkala); leserCtx.clearRect(0, 0, 1, 1); leserCtx.drawImage(c, px, py, 1, 1, 0, 0, 1, 1); return Array.from(leserCtx.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
spiel.bildschirmPos = () => { if(perspective&&hillside){const u=hillside.project(R.x,R.y);return [u.x,u.y,vw,vh]} const z = kam.z; return [(R.x - kam.x) * z + vw / 2, (R.y - kam.y) * z + vh / 2, vw, vh]; };
spiel.daten = () => D;
spiel.v5 = () => V5; spiel.neustart = (sd) => neustart(sd); spiel.imKern = (x, y) => imKern(x, y);
spiel.autos = autos;
// ---------- V6.1: Testschnittstelle Befahrbarkeit (nur lesen; ändert kein Spielverhalten) ----------
// Dieselben Bedingungen wie kollision() und hindernisKollision(); probeEcht() ruft die echte kollision() auf und stellt den Zustand wieder her.
function probeGeb(x, y, kurs) {
  if (kurs != null) { const c = Math.cos(kurs), sn = Math.sin(kurs); for (const [ku, kr] of ROLLER_KREISE) { const g = probeGebKreis(x + c * ku, y + sn * ku, kr); if (g) return g; } return 0; }
  return probeGebKreis(x, y, ROLLER_R);
}
function probeGebKreis(x, y, rad) {
  for (const i of ausGitter(gitterGeb, x - 2, y - 2, x + 2, y + 2)) { const b = geb[i]; if (x < b.bb[0] - 2 || x > b.bb[2] + 2 || y < b.bb[1] - 2 || y > b.bb[3] + 2) continue;
    for (const p of b.kr) { if (punktInPoly(x, y, p)) return b.i || 1;
    for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; if (abstandSeg(x, y, p[k], p[k + 1], p[j], p[j + 1])[0] < rad) return b.i || 1; } } }
  return 0;
}
function probeParker(x, y) {
  for (const i of ausGitter(gitterPark, x - 3, y - 3, x + 3, y + 3)) { const o = parker[i]; const [qx, qy, innen] = rechteckPunkt(o, x, y, 1.95, .85); if (innen || Math.hypot(x - qx, y - qy) < ROLLER_R) return o.fest ? 'fest' : o.gasse ? 'gasse' : 'zufall'; }
  return '';
}
function probeStatik(x, y, kurs) {
  const r = { rand: kern.length && !punktInPoly(x, y, kern) ? 1 : 0, geb: probeGeb(x, y, kurs), mensch: 0, baum: '', szene: 0, deko: 0 };
  for (const [ax, ay, bx, by] of menschKoll) if (abstandSeg(x, y, ax, ay, bx, by)[0] < ROLLER_R + .7) { r.mensch = 1; break; }
  for (const i of ausGitter(gitterBaum, x - 8, y - 8, x + 8, y + 8)) { const b = baeume[i]; if (Math.hypot(x - b[0], y - b[1]) < b[2]) { r.baum = b[3]; break; } }
  for (const d of V5.dachszenen) if (Math.hypot(x - d.c[0], y - d.c[1]) < (d.j === undefined ? 2.2 * d.g / 3 * 1.35 : 1.1 * d.g)) { r.szene = 1; break; }
  for (const w of wz) { if (w.kuppel && Math.hypot(x - w.kuppel[0], y - w.kuppel[1]) < w.kuppel[2]) r.deko = 1; if (w.turm && Math.max(Math.abs(x - w.turm[0]), Math.abs(y - w.turm[1])) < w.turm[2] / 2) r.deko = 1; }
  return r;
}
function probeEcht(x, y, kurs) {
  const sv = { x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, inKontakt: R.inKontakt, kz: R.kontaktZeit, ls: R.letzterStoss, kol: spiel.kollisionen, w: wackeln, wendet: R.wendet };
  const vx0 = R.vorX, vy0 = R.vorY; R.vorX = undefined; R.x = x; R.y = y; R.vx = R.vy = 0; if (kurs != null) R.kurs = kurs; R.wendet = true; kollision(1 / 60); const d = Math.hypot(R.x - x, R.y - y); R.vorX = vx0; R.vorY = vy0;
  R.x = sv.x; R.y = sv.y; R.vx = sv.vx; R.vy = sv.vy; R.kurs = sv.kurs; R.inKontakt = sv.inKontakt; R.kontaktZeit = sv.kz; R.letzterStoss = sv.ls; spiel.kollisionen = sv.kol; wackeln = sv.w; R.wendet = sv.wendet;
  return d;
}
// V6.1 Korr. 13:49: Endlage nach echter kollision() (für den Gebäude-Vollscan) und Passagenzone (nur lesen)
function probeEchtPos(x, y, kurs) { const sv = { x: R.x, y: R.y, vx: R.vx, vy: R.vy, kurs: R.kurs, inKontakt: R.inKontakt, kz: R.kontaktZeit, ls: R.letzterStoss, kol: spiel.kollisionen, w: wackeln, wendet: R.wendet };
  const vx0 = R.vorX, vy0 = R.vorY; R.vorX = undefined; R.x = x; R.y = y; R.vx = R.vy = 0; if (kurs != null) R.kurs = kurs; R.wendet = true; kollision(1 / 60); const r = [R.x, R.y]; R.vorX = vx0; R.vorY = vy0;
  R.x = sv.x; R.y = sv.y; R.vx = sv.vx; R.vy = sv.vy; R.kurs = sv.kurs; R.inKontakt = sv.inKontakt; R.kontaktZeit = sv.kz; R.letzterStoss = sv.ls; spiel.kollisionen = sv.kol; wackeln = sv.w; R.wendet = sv.wendet; return r; }
spiel.probeEchtPos = probeEchtPos;
// V6.1 Korr. 17:55: Testschritt nur für den Verkehr (echte autosBewegen(), synchron, n x 1/60 s); ändert kein Spielverhalten
spiel.verkehrSchritte = (n) => { for (let i = 0; i < n; i++) autosBewegen(1 / 60); };
// Testschritt: echte physik() n-mal mit festen Tasten ('up','left','right','down'), synchron; Eingabe wird danach wiederhergestellt
spiel.simSchritte = (n, tasten) => { const alt = [...eingabe.tasten], sa = eingabe.stickAn; eingabe.stickAn = false; eingabe.tasten.clear(); for (const t of tasten || []) eingabe.tasten.add(t);
  for (let i = 0; i < n; i++) physik(1 / 60); eingabe.tasten.clear(); for (const t of alt) eingabe.tasten.add(t); eingabe.stickAn = sa; }; spiel.inPassage = (x, y) => inPassage(x, y);
spiel.inGebRoh = (x, y) => { for (const i of ausGitter(gitterGeb, x, y, x, y)) if (punktInPoly(x, y, geb[i].p)) return geb[i].i; return 0; }; spiel.farbe = () => FARBE;
spiel.probeStatik = probeStatik; spiel.probeParker = probeParker; spiel.probeEcht = probeEcht; spiel.baumAnzahl = () => baeume.length;

spiel.kamera = kam;
spiel.inGebaeude = (x, y) => { for (const i of ausGitter(gitterGeb, x, y, x, y)) if (punktInPoly(x, y, geb[i].p) && !inPassage(x, y)) return geb[i].i; return 0; };
async function start() {
  try {
    spiel.zeigFps = /[?&](fps|debug)/.test(optionsQuery); spiel.randVariante = (window.SAMBUCA_V61 || {}).rand_variante || '-'; if (spiel.randVariante === 'K') $('titel').textContent += ' · Rand K';
    D = window.SAMBUCA_DATEN; if (!D) { const r = await fetch('daten/sambuca.json'); D = await r.json(); }
    vorbereiten(); groesse();
    const qs = new URLSearchParams(optionsQuery); spiel.ohneVerkehr = qs.get('verkehr') === '0';
    neustart(qs.has('seed') ? +qs.get('seed') : undefined); miniVorbereiten();
    // V6.1 Korr. 13:49: lokaler Testparameter ?pos=x,y (Weltmeter) oder ?pos=lat,lon (WGS84), optional ,kurs (Grad, 0 = Osten, 90 = Süden).
    // Zahlen < 90/180 nahe am Kartenursprung gelten als lat,lon. Liegt der Punkt in einem Haus, schiebt die echte Kollision den Roller heraus.
    spiel.zeigPos = spiel.zeigFps;
    if (qs.has('pos')) { const t = qs.get('pos').split(',').map(Number); if (t.length >= 2 && t.every(Number.isFinite)) {
      let [x, y] = t; const ll = Math.abs(t[0] - D.meta.lat0) < 1 && Math.abs(t[1] - D.meta.lon0) < 1; if (ll) [x, y] = ll2w(t[0], t[1]);
      const k = t.length >= 3 ? t[2] * Math.PI / 180 : R.kurs; Object.assign(R, { x, y, kurs: k, vx: 0, vy: 0 }); kollision(1 / 60); R.vx = R.vy = 0; spiel.posQuelle = ll ? 'latlon' : 'meter'; } else spiel.fehler.push('pos: erwartet x,y oder lat,lon'); }
    if(spiel.zeigPos) $('pos').style.display='block';if(qs.has('touch'))touchAn()
    kam.x = R.x; kam.y = R.y; kam.z = zoomBasis()*ZOOM.stand;
    window.addEventListener('resize', groesse);
    spiel.datenMs = Math.round(performance.now() - T0);
    requestAnimationFrame((t) => { zuletzt = t; schleife(t); });
  } catch (e) { spiel.fehler.push(String(e)); $('laden').textContent = tr("Fehler beim Laden: ","Loading failed: ","Errore di caricamento: ") + e; throw e; }
}
// Prozedurale Materialien. Bekannte Beläge vor Straßenklasse, Corso auf ausdrückliche Angabe.
const mats={},trees={},ink='#112735',gold='#ffd050';
function surface(t){
 if(t.material)return t.material;
 if(t.n===corsoN)return 'asphalt';
 if(t.surface && t.surface!=='paved')return ['ground','compacted','unpaved'].includes(t.surface)?'dirt':t.surface;
 if(['secondary','tertiary','unclassified'].includes(t.c)||t.name==='Strada Comunale Delfino')return 'asphalt';
 if(t.c==='track')return 'dirt';
 return t.c==='residential'?'paving_stones':'walk'
}
function buf(w,h=w){let e=document.createElement('canvas');e.width=w;e.height=h;return e.getContext('2d')}
function pattern(g,mat,s){
 let id=mat+s;if(mats[id])return mats[id];
 const c=buf(256),N=256;
 let seed=9103,random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let col={grass:'#9fa350',asphalt:'#363940',cobblestone:'#948470',paving_stones:'#857f74',walk:'#c4ad90',concrete:'#a39d93',grain:'#858272',dirt:'#bd975c'}[mat];
 c.fillStyle=col;c.fillRect(0,0,N,N);
 if(['paving_stones','walk','cobblestone','sett'].includes(mat)){
  // The atlas and the flat map use the same stone courses. A whole
  // number of bonds, even row count and shared end stones hide the seams.
  const walk=mat==='walk',small=mat==='cobblestone'||mat==='sett';
  const cols=Math.max(5,Math.round(N/(s*(walk?.76:small?.31:.57))));
  const rows=2*Math.max(4,Math.round(.5*N/(s*(walk?.51:small?.24:.355))));
  const w=N/cols,h=N/rows,f=s/20;
  const colors=walk?['#b69f81','#c1ab8a','#c8b595','#bba17f','#caba9e','#c3aa89']:small?
   ['#857560','#a38d72','#b09a7c','#998e79','#86796c','#968777']:
   ['#827564','#867d74','#998a74','#8b8178','#7c736b','#958573'];
  c.fillStyle=walk?'#725d4b':'#40393a';c.fillRect(0,0,N,N);
  for(let j=0;j<rows;j++)for(let a=0;a<cols;a++){
   const k=(j*cols+a)*241+197;
   const X=a*w-(j%2)*w*.5,y=j*h,L=(.34+.44*hash(k))*f;
   const p=.25*f,z=h-(.38+.12*hash(k+2))*f;
   const chip=hash(k+3)<.13;
   for(let x=X;x<N;x+=N){
    const R=x+w-(.25+.06*hash(k+8))*f;
    c.beginPath();c.moveTo(x+L,y+p);c.lineTo(R-L,y+.32*f);
    c.lineTo(R,y+L*1.35);c.lineTo(R,y+z-L);c.lineTo(R-L,y+z);
    if(chip){c.lineTo(x+w*.6,y+z);c.lineTo(x+w*.47,y+z-1.42*f);c.lineTo(x+w*.38,y+z)}
    c.lineTo(x+.72*f,y+z);c.lineTo(x+.3*f,y+z-.54*f);c.lineTo(x+.31*f,y+L);
    c.closePath();c.fillStyle=colors[Math.floor(hash(k+12)*colors.length)];c.fill();
    c.fillStyle='#ffefc673';c.fillRect(x+L,y+.35*f,w-1.8*L,.58*f);
    c.fillStyle='#f9e3be43';c.fillRect(x+.42*f,y+L,.55*f,h-2*L);
    c.fillStyle='#251e2391';c.fillRect(R-.6*f,y+L,.55*f,h-2*L);
    c.fillStyle='#2c222750';c.fillRect(x+L,y+z-.66*f,w-2*L,.58*f);
    if(hash(k+6)<.28){
     c.strokeStyle='#48332e80';c.lineWidth=.4*f;c.beginPath();c.moveTo(x+w*.42,y+z);
     c.lineTo(x+w*.51,y+z*.67);c.lineTo(x+w*.45,y+z*.55);c.lineTo(x+w*.63,y+z*.19);c.stroke()
    }
    for(let i=0;i<5;i++){
     c.fillStyle=i%2?'#fff5ce4c':'#2e1f285e';
     c.fillRect(x+f+hash(k+19+i)*(w-2*f),y+f+hash(k+29+i)*(h-2*f),f*(.31+hash(k+41+i)),f*.48)
    }
   }
  }
 }
 if(mat==='asphalt'||mat==='concrete'){
  // Fine aggregate, local repairs and hairline fractures. The edge of each
  // patch is broken, without radial brush marks or painted guidance signs.
  for(let j=0;j<28;j++){
   const x=random()*N,y=random()*N,r=6+random()*19;
   c.fillStyle=j%3?'#131a2326':'#b09a821c';c.beginPath();
   for(let k=0;k<12;k++){
    const a=2*Math.PI*k/12,l=r*(.69+.38*random());
    c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l*.69)
   }
   c.closePath();c.fill()
  }
  for(let i=0;i<2500;i++){
   c.fillStyle=i%3?'#19172655':'#f8eaca4d';c.fillRect(random()*N,random()*N,.4+random()*.83,.4+random()*.76)
  }
  for(let j=0;j<5;j++){
   let x=25+random()*192,y=21+random()*149;
   c.beginPath();c.moveTo(x,y);
   for(let i=0;i<12;i++){
    x+=random()*10-4;y+=random()*6;c.lineTo(x,y);
    if(i===6){c.lineTo(x+4,y-.6);c.lineTo(x+7,y-4);c.moveTo(x,y)}
   }
   c.strokeStyle='#ad9e842b';c.lineWidth=2.2;c.stroke();
   c.strokeStyle='#0a0d16bd';c.lineWidth=1.03;c.stroke()
  }
 }
 if(mat==='grass'){
 for(let j=0;j<4500;j++){
 let x=random()*N,y=random()*N;
 c.fillStyle=['#fdcf6e99','#5d662799','#55672955','#fbe59b70'][j%4];
 c.fillRect(x,y,random()*2,random()*4)}
 }
 let img=c.getImageData(0,0,N,N),f=img.data;
 for(let i=0;i<N*N;i++){
 let x=i%N,y=i/N|0,b=Math.sin(x*.02454)*Math.cos(y*.04908)+.7*Math.sin((x+y*2)*.07363)+Math.cos((x-3*y)*.02454);
 let n=(random()+random()-1)*(mat==='grain'?124:mat==='grass'?33:mat==='asphalt'?25:15)+b*(mat==='grass'?11:4);
 for(let j=0;j<3;j++)f[i*4+j]+=n}
 c.putImageData(img,0,0);return mats[id]=g.createPattern(c.canvas,'repeat')
}
// 7.6 · Gemeinsame Höhenbasis für Gelände, Traufen und Schlagschatten.
// Der Grundriss bleibt ortsfest. Die Höhe der Traufe ist für jedes Haus konstant,
// die sichtbare Fassade ist dagegen am tieferen Ende der Gasse länger.
let reliefLight=null, roofGrid, roofs;
// Counts include the ground floor. Eaves use survey matches where available. Storey counts are inferred.
// This local classification never changes building outlines, driveable widths or the DEM.
// Named overrides use existing OSM blocks and the stable subdivision number.
// Roof categories and street elevations are visual interpretations. See VERSION-7.12.md.
// Each entry is [roof surface, storeys including the ground floor, eave height, paint, facade, ridge].
const streetStudies={
 114429715:{0:[2,2,7.85,2,'libasci']},
 114429807:{0:[1,3,10.05,3,'gramscibalcony',-.40],1:[1,3,10.05,3,'gramscibalcony',-.40]},
 114429633:{0:[2,3,10.72,7,'albergo'],1:[1,3,10.34,9,'gramscibalcony',-.40]},
 1077935631:{5:[2,2,8.94,3,'graffeo'],9:[2,2,8.94,3,'graffeo']},
 1077935636:{6:[2,3,10.86,3,'navarro'],7:[2,3,10.8,5,'navarro'],13:[2,3,10.85,3,'retro']},
 1077935633:{0:[2,2,7.98,3,'loggia'],4:[2,3,11.31,7,'tufo'],11:[2,3,11.31,7,'tufo'],16:[0,3,11.50,4,'tufo'],19:[2,3,11.6,4,'tufo'],23:[0,2,8.02,4,'retro'],10:[2,2,8.3,1,'retro']},
 1078004653:{73:[2,2,8.94,3,'archi'],71:[0,2,9.20,3,'archi'],61:[0,3,10.06,2,'tufo']}
};
function localRoof(q,id){
 if(q.sitr)return;
 const record=streetStudies[id]?.[q.j];
 if(id===114429874){q.t=2;q.f=0;return}
 if(!record)return;
 q.t=record[0];q.f=q.t===2?0:q.f;
 if(record[5]!==undefined){
  q.r=record[5];q.rahmen=dachRahmen({p:q.p,a:q.r},q.bb)
 }
}
function houseProfile(q,b,cx,cy,area){
 const id=b.i,k=q.j||0,seed=id%100003*91+k*167;
 const u=hash(seed+52),v=hash(seed+337);
 if(id===114429874)return {kind:'poste',levels:1,meters:5.25,paint:3,seed};
 const local=streetStudies[id]?.[k];
 if(local)return {kind:local[4],levels:local[1],meters:local[2],paint:local[3],seed};
 if(q===b){
  if(id===238427483)return {kind:'arpa',levels:2,meters:11.2,paint:0};
  if(id===1077965933)return {kind:'panitteri',levels:2,meters:10.7,paint:4};
  return {kind:'monument',levels:2,meters:12.4,paint:4}
 }
 if(id===1076567015)return {kind:'ciaccio',levels:3,meters:13.05,paint:4};
 let main=false,avenue=false,smallLane=false,old=false,front=false;
 for(const i of ausGitter(gitterStr,cx-23,cy-23,cx+23,cy+23)){
  const s=str[i];if(s.d)continue;
  const radius=Math.min(9,Math.sqrt(area)*.65)+s.b*.5;
  for(let j=2;j<s.p.length;j+=2){
   const d=abstandSeg(cx,cy,s.p[j-2],s.p[j-1],s.p[j],s.p[j+1])[0];
   if(d>radius+(s.n===corsoN?12:5))continue;
   if(s.n===corsoN)main=true;
   else if(BELEBT_N.has(s.n))avenue=true;
   else if(s.name==='Vicolo Oddo')old=true;
   else if(s.name.startsWith('Vicolo Saracen'))smallLane=true;
   if(d<radius+2.6)front=true;
   break
  }
 }
 const kind=main?'corso':avenue?'avenue':b.z==='s'||smallLane?'lane':b.z==='n'?'modern':'old';
 const small=area<17,thin=area<29,block=hash(id%123457+204);
 // Where the Corso widens there are taller apartment houses, while short side
 // wings, yards and houses near the Saracen lanes retain their lower profiles.
 let levels;
 if(small&&!main)levels=u<.54?1:2;
 else if(main)levels=u<.12?2:u<(cy>1130?.55:.73)?3:4;
 else if(avenue||kind==='modern')levels=(u*.67+block*.33)<.21?2:u<.55?3:4;
 else if(old)levels=3;
 else if(kind==='lane')levels=u<(smallLane?.42:.59)?2:u<.97||thin?3:4;
 else if(!front&&thin)levels=u<.2?1:u<.75?2:3;
 else levels=u<(front?.21:.35)?2:u<(front?.81:.91)?3:4;
 const meters=levels*(kind==='corso'?3.26:kind==='lane'?2.9:3.04)+(main?.78:.4)+.48*(v-.5);
 const paint=Math.min(9,Math.floor(hash(seed+600)*10));
 return {kind,levels,meters,paint,seed}
}
function prepareRelief(){
 roofGrid=neuesGitter();roofs=[];reliefLight=null;
 for(const b of geb){
  let ord=0;
  for(const q of b.d.length?b.d:[b]){
   const p=q.p;let sum=0,cx=0,cy=0,lo=Infinity,hi=-Infinity;
   for(let i=0;i<p.length;i+=2){
    let j=(i+2)%p.length,x=p[i],y=p[i+1],a=p[j],v=p[j+1];
    let h=quota(x,y);lo=Math.min(lo,h);hi=Math.max(hi,h);
    const w=x*v-y*a;sum+=w;cx+=w*(x+a);cy+=w*(y+v)
   }
   cx=Math.abs(sum)>.001?cx/(3*sum):(q.bb[0]+q.bb[2])*.5;
   cy=Math.abs(sum)>.001?cy/(3*sum):(q.bb[1]+q.bb[3])*.5;
   localRoof(q,b.i);
   // One datum for the three sections of the same low post-office building.
   const base=b.i===114429874?quota(1585,499):clamp(quota(cx,cy),lo,hi);
   const profile=houseProfile(q,b,cx,cy,Math.abs(sum)*.5);
   if(q.surveyCm){
    // Heights are relative to local ground. Preserve independently checked shopfronts.
    profile.meters=q.surveyCm*.01;
    const floor=profile.kind==='corso'?3.19:profile.kind==='lane'?2.88:3.04;
    profile.levels=clamp(Math.round((profile.meters-.34)/floor),1,6)
   }
   if(q.sitr){
    profile.meters=q.metres;profile.levels=q.levels;profile.totalLevels=q.totalLevels||q.levels;
   }
   q.home=profile;
   const house=profile.meters;
   q.baseZ=q.absolute?q.absolute-house:base;q.eave=Math.max(q.absolute||base+house,hi+2.7);q.winding=sum<0?-1:1;
   // The airphoto lookup uses the stable pre-sort parcel index. 
   q.copertura=survey.tetti[b.mapIndex][q.j??0];
   q.visualId=b.renewed?10000+b.mapIndex*1000+q.j:b.formerOffset+ord++;q.roofIndex=roofs.length;q.trim=null;q.blockId=b.i;
   insGitter(roofGrid,q.bb,roofs.length,.4);roofs.push(q)
  }
  if(b.sharedRoof){
   // One documented envelope over several artificial sections. The shared
   // exterior retains the original road and collision boundary exactly.
   const d=b.d,ref=d.reduce((best,q)=>q.surveyCm>best.surveyCm?q:best,d[0]);
   const base=d.reduce((a,q)=>a+q.baseZ,0)/d.length;
   const roof=d.reduce((a,q)=>a+q.eave,0)/d.length;
   let high=-Infinity;
   for(let j=0;j<b.p.length;j+=2)high=Math.max(high,quota(b.p[j],b.p[j+1]));
   const eave=Math.max(high+2.7,roof),home={...ref.home,meters:eave-base};
   // Winding can be reversed when the exterior replaces a clipped parcel.
   let twice=0;
   for(let j=0;j<b.p.length;j+=2){
    const l=(j+2)%b.p.length;twice+=b.p[j]*b.p[l+1]-b.p[j+1]*b.p[l]
   }
   const unified={...ref,home,p:b.p,bb:b.bb,baseZ:base,eave,winding:twice<0?-1:1,rahmen:dachRahmen({p:b.p,a:ref.r},b.bb)};
   for(const q of d){q.eave=eave;q.home={...home,meters:eave-q.baseZ};q.envelope=unified}
   unified.primary=ref.roofIndex;
   b.envelope=unified
  }
  b.d.sort((a,c)=>a.eave-c.eave||a.j-c.j)
 }
}
function roofAt(x,y,except){
 const ar=roofGrid.z.get(Math.floor(x/ZELLE)*100000+Math.floor(y/ZELLE));
 if(ar)for(let k of ar){
  const q=roofs[k],b=q.bb;
  if(q!==except&&(!except||q.envelope!==except)&&b[0]<=x&&x<=b[2]&&b[1]<=y&&y<=b[3]&&punktInPoly(x,y,q.p))return q
 }
}
// Die Kanten teilen sich an jedem Wechsel des Nachbardaches. Einmal je sichtbarer Parzelle.
function roofRuns(q){
 if(q.trim)return q.trim;
 const out=q.trim=[],p=q.p;
 for(let i=0;i<p.length;i+=2){
  let j=(i+2)%p.length,x=p[i],y=p[i+1],dx=p[j]-x,dy=p[j+1]-y,len=Math.hypot(dx,dy);
  if(len<.15)continue;
  const u=dx/len,v=dy/len,nx=v*q.winding,ny=-u*q.winding;
  const n=Math.ceil(len/.82);let start=0,near;
  for(let k=0;k<=n;k++){
   let l=(k+.5)*len/n;
   const other=k===n?null:roofAt(x+u*l+.16*nx,y+v*l+.16*ny,q);
   if(k===0)near=other;
   if(other===near)continue;
   const A=len*start/n,B=len*k/n,a=x+u*A,b=y+v*A,c=x+u*B,d=y+v*B;
   if(!near||q.eave>near.eave+.25){
    let h0=q.eave-(near?near.eave:quota(a,b)),h1=q.eave-(near?near.eave:quota(c,d));
    out.push({a,b,c,d,h0,h1,near,u,v,home:q.home,len:B-A,facing:nx*.66+ny*.87,seed:q.blockId+i*7+k})
   }
   start=k;near=other
  }
 }
 return out
}
function terrainLight(g,ox,oy,s){
 if(!reliefLight){
  const f=buf(232,167),img=f.createImageData(232,167);
  for(let j=0;j<167;j++)for(let i=0;i<232;i++){
   const x=i*10,y=j*10,h=quota(x,y);
   const l=quota(x-10,y),r=quota(x+10,y),a=quota(x,y-10),b=quota(x,y+10);
   const exposure=clamp((r-l+b-a)*.155+(4*h-l-r-a-b)*.105,-1,1);
   const k=4*(j*232+i),rgb=exposure>0?[255,210,122]:[25,32,63];
   img.data[k]=rgb[0];img.data[k+1]=rgb[1];img.data[k+2]=rgb[2];img.data[k+3]=Math.round(Math.abs(exposure)*(exposure>0?51:81))
  }
  f.putImageData(img,0,0);reliefLight=f.canvas
 }
 const w=KACHEL_PX/(s*10);
 g.drawImage(reliefLight,ox/10+.5,oy/10+.5,w,w,0,0,KACHEL_PX,KACHEL_PX)
}
function shadeStrip(g,e,r0,r1){
 const {a,b,c,d}=e;
 g.moveTo(a,b);g.lineTo(c,d);g.lineTo(c+.71*r1,d+r1);g.lineTo(a+.71*r0,b+r0);g.closePath()
}
function drawRelief(g,ox,oy,s,onRoof){
 const end=KACHEL_PX/s,x1=ox+end,y1=oy+end;
 const ids=ausGitter(roofGrid,ox-10,oy-10,x1+1,y1+1),edges=[];
 for(const id of ids){
  const q=roofs[id],b=q.bb;
  if(b[0]>x1+1||b[1]>y1+1||b[2]<ox-10||b[3]<oy-10)continue;
  for(let e of roofRuns(q)){
   if(Boolean(e.near)!==onRoof||Math.min(e.a,e.c)>x1+1||Math.min(e.b,e.d)>y1+1||Math.max(e.a,e.c)<ox-10||Math.max(e.b,e.d)<oy-10)continue;
   edges.push(e)
  }
 }
 g.save();g.scale(s,s);g.translate(-ox,-oy);
 g.lineCap='butt';g.lineJoin='round';
 if(!onRoof){
  // Schattenspitze über dem Terrain schneiden. Die tiefer liegende Seite erhält den längeren Schatten.
  g.beginPath();
  for(let e of edges)if(e.facing>.01){
   const shadow=(x,y,h)=>clamp(h*.54/(1+.66*climb(x,y,.953)),.3,9.5);
   shadeStrip(g,e,shadow(e.a,e.b,e.h0),shadow(e.c,e.d,e.h1))
  }
  g.fillStyle='rgba(20,18,40,.44)';g.fill()
 }else edges.sort((a,b)=>a.near.eave-b.near.eave);
 for(const e of edges){
  const {a,b,c,d,h0,h1,u,v,len,near,facing,seed}=e;
  if(near){
   // An der Brandwand nur die tiefer liegende Dachfläche abdunkeln.
   g.save();g.beginPath();pfad(g,near.p,1,0,0);g.closePath();g.clip();
   if(facing>.01){
    g.beginPath();shadeStrip(g,e,h0*.56,h1*.56);g.fillStyle='rgba(21,15,37,.47)';g.fill();
    g.beginPath();shadeStrip(g,e,h0*.35,h1*.35);g.fillStyle='rgba(26,18,29,.26)';g.fill()
   }
  }
  if(facing>.035){
   const A=clamp(h0*.182,.05,near?2.45:2.08),B=clamp(h1*.182,.05,near?2.45:2.08);
   const rows=near?clamp(Math.round((h0+h1)/6.6),1,4):e.home.levels;
   g.beginPath();shadeStrip(g,e,A,B);
   g.fillStyle=['#bc805d','#e3b17f','#d3b798','#d5986c','#e3c296'][Math.floor(hash(seed)*4.999)];g.fill();
   g.fillStyle=u*v>0?'#38213b70':'#39213a45';g.fill();g.strokeStyle='#251c25';g.lineWidth=.065;g.stroke();
   if(facing>.24&&len>.8){
    const slots=Math.max(1,Math.floor(len/2.42)),w=len/slots;
    for(let n=0;n<rows;n++){
     let f=n/rows;
     g.beginPath();g.moveTo(a+.71*A*f,b+A*f);g.lineTo(c+.71*B*f,d+B*f);
     g.strokeStyle='#40283bae';g.lineWidth=.09;g.stroke();
     for(let k=0;k<slots;k++){
      const t=(k+.5)/slots,J=(A+(B-A)*t)/rows,X=a+(c-a)*t,Y=b+(d-b)*t;
      g.save();g.transform(u,v,.71*J,J,X+.71*J*n,Y+J*n);
      if(!near&&w>1.55&&J>.32){
       const kind=e.home.kind,open=n!==rows-1;
       const balcony=open&&kind!=='monument'&&(kind==='modern'||kind==='avenue'||hash(seed+41*k+n)>(kind==='lane'?.54:kind==='corso'?.19:.36));
       if(!open&&(k===0||hash(seed+33*k)>.51)){
        const garage=kind==='modern'||kind==='avenue';
        const rad=garage?.91:.71;
        g.fillStyle='#dfbf94';g.fillRect(-rad,.09,2*rad,.91);
        g.fillStyle='#282330';g.fillRect(-rad+.06,.14,2*rad-.12,.86);
        g.fillStyle=garage?'#77807e':'#553e2d';g.fillRect(-rad+.14,.26,2*rad-.28,.74);
        g.fillStyle='#211c24';g.fillRect(-.04,.26,.08,.74);
        if(garage)for(let f=.3;f<1;f+=.16)g.fillRect(-rad+.14,f,2*rad-.28,.036);
        g.restore();continue
       }
       g.fillStyle='#422b2b';g.fillRect(-.51,.1,1.02,.76);
       g.fillStyle='#142331';g.fillRect(-.4,.15,.8,.67);
       g.fillStyle=hash(seed+11)>.42?'#306157':'#843a30';g.fillRect(-.72,.14,.29,.66);g.fillRect(.43,.14,.29,.66);
       g.fillStyle='#a5bcbc';g.fillRect(-.31,.2,.11,.44);
       g.fillStyle='#ffdaac';g.fillRect(-.59,.78,1.18,.09);
       if(balcony){
        g.fillStyle='#dfbf94';g.fillRect(-.94,.83,1.88,.27);g.fillStyle='#1f1923';g.fillRect(-.86,.57,1.72,.08);g.fillRect(-.85,.89,1.7,.09);
        for(let l=-.83;l<.85;l+=.28)g.fillRect(l,.56,.052,.39)
       }
      }else{
       g.fillStyle='#38223350';g.fillRect(-.04,.08,.062,.76);
       g.fillStyle='#ffdfac6b';g.fillRect(-w*.36,.65,w*.65,.08);
       if(w>1.45&&J>.45&&hash(seed+k*3+n)>.65){g.fillStyle='#2d2431';g.fillRect(-.45,.22,.46,.31)}
      }
      g.restore()
     }
    }
   }
  }
  if(near){
   g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle='#251926aa';g.lineWidth=.21;g.stroke();g.restore();
   g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle='#ffe0ab';g.lineWidth=.078;g.stroke()
  }
 }
 g.restore()
}
function zeichneBaum(g,[x,y,r,t],s,ox,oy){
 const X=(x-ox)*s,Y=(y-oy)*s,v=hash(Math.round(31*x+93*y)),u=hash(Math.round(45*x+37*y));
 if(t==='busch')t=v<.32?'fico':v<.51?'agave':v<.68?'oleander':'lentisco';
 if(t==='osm')t=v<.33?'palma':v<.67?'pinie':v<.85?'zitrus':'feige';
 if(t==='pinie'&&u<.21)t='cipresso';
 if(t==='pignone')t='pinie';
 const S=r*s*(.81+.35*v),index=Math.floor(u*5),key=t+index;
 if(!trees[key]){
  const c=buf(168);c.translate(84,84);
  let seed=index*494+t.charCodeAt(1)*61;const rnd=()=>hash(seed++);
  function leaf(x,y,w,h,f,a=0){c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,a,0,7);c.fill()}
  function twig(x,y,u,v,col,w){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
  const TAU=Math.PI*2;
  if(t==='palma'||t==='agave'){
   const palm=t==='palma';
   leaf(2,2,14,13,'#433625');
   const count=palm?16:21;
   for(let j=0;j<count;j++){
    c.save();const ang=j*2.39+.32*rnd();c.rotate(ang);
    const l=(palm?78:70)*(.85+.15*rnd())*(1-j/count*.51);
    const curve=(rnd()-.55)*.32*l,lit=Math.cos(ang+.89)<0;
    if(palm){
     const x0=1+j*.05,fly=k=>curve*k*k;
     const stalk=(f,col)=>{
      c.lineWidth=f;c.strokeStyle=col;c.beginPath();c.moveTo(x0,0);
      c.quadraticCurveTo(l*.48,0,l,curve);c.stroke()
     };
     stalk(4,'#21281e');
     const shades=['#192e29','#234536','#436336','#6c8139','#9ea848','#d7c76c'];
     for(const side of [1,-1]){
      const light=(j>6?1:0)+(lit?1:0)+(side===-1?1:0);
      for(let k=0;k<18;k++){
       if(rnd()<.09)continue;
       const t=.14+k*.043,z=l*t;
       const w=l*(.08+Math.sin(k/18*3.14)*.13)*(.79+.23*rnd());
       const ax=z+w*.94,ay=fly(t+.12)+side*w*(.72+.35*rnd());
       c.beginPath();c.moveTo(z,fly(t));c.quadraticCurveTo(z+3,ay*.68,ax,ay);c.lineTo(z+4.4,fly(t+.035));c.closePath();
       c.fillStyle=shades[light+Math.floor(rnd()*2)];c.fill();
       if(k%2)twig(z+2,fly(t),ax-1,ay,shades[light+2],.85)
      }
     }
     stalk(1.7,j>10?'#ccbe6b':'#9d9a51')
    }else{
     c.fillStyle='#182f2f';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l/2,18,l,0);c.quadraticCurveTo(l/2,-15,0,0);c.fill();
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.47,15,l,0);c.fillStyle=j%3?'#3a6556':'#51735f';c.fill();
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.45,-13,l,0);c.fillStyle=lit?'#96aa7b':'#729573';c.fill();
     twig(8,0,l,0,'#e1cf84',1.45)
    }
    c.restore()
   }
  }else if(t==='fico'){
   for(let j=0;j<12;j++){
    c.save();c.rotate(j*2.4);let d=rnd()*19;
    for(let i=0;i<3;i++){
     leaf(d+1,2,19,12,'#233d33',-.29);
     leaf(d,0,17,10,i%2?'#53784b':'#709050',-.29);
     leaf(d-1,-4,12,4,'#b5bd6566',-.29);
     for(let k=0;k<8;k++)leaf(d-9+rnd()*18,-5+rnd()*10,1.3,1.3,'#e1cc7d');d+=15
    }
    leaf(d,0,6,4,j%2?'#b53431':'#eb7642');c.restore()
   }
  }else{
   const pal=({olive:['#1b2b2b','#29423a','#50614b','#7b8865','#a5ab83','#d6d1ab'],pinie:['#102225','#12372e','#234733','#4d6736','#788a3d','#bbb55b'],feige:['#182b29','#314d2c','#576731','#808a39','#a7aa49','#d7c869'],zitrus:['#122b29','#193b30','#315033','#557335','#8b9b42','#c5bc5b'],cipresso:['#101f24','#15302c','#234335','#355237','#697536','#899a51']})[t]||['#252d24','#344329','#515a2d','#777533','#a49742','#d5ba62'];
   if(t==='cipresso')c.scale(.54,.65);
   const count=t==='pinie'?12:t==='olive'?17:18;
   const lobes=[];
   c.lineCap='round';
   for(let i=0;i<count;i++){
    const a=2.4*i+rnd()*.23,d=Math.sqrt(1-i/count)*(36+18*rnd()),x=d*Math.cos(a),y=d*Math.sin(a),l=(t==='pinie'?24:t==='olive'?15:20)*(.75+rnd()*.45);
    lobes.push([x,y,l]);twig(3,3,x,y,'#2d251e',6);twig(1,1,x-1,y-2,'#705737',2.4);
    leaf(x+3,y+3,l+4,l+3,pal[0],a)
   }
   for(const [x,y,l] of lobes){
    const amb=x+.87*y;
    const base=amb<-12?2:amb>29?0:1;
    leaf(x,y,l,l*.93,pal[base],rnd()*TAU);
    for(let j=0;j<17;j++){
     const a=j*2.4,d=l*Math.sqrt(rnd()),p=x+d*Math.cos(a),q=y+d*Math.sin(a);
     let shade=clamp(base+(p+q<x+y?1:0)+(rnd()<.35?1:0),1,4);
     const z=l*(.2+.22*rnd());
     leaf(p,q,z*1.1,z,pal[shade],a);
     leaf(p+1,q+3,z*.87,z*.63,'#0b181b48',a);
     if(rnd()<.67)leaf(p-2,q-3,z*.76,z*.56,pal[shade+1],a)
    }
    for(let j=0;j<28;j++){
     const a=j*2.4,d=l*Math.sqrt(rnd()),p=x+d*Math.cos(a),q=y+d*Math.sin(a);
     const shade=clamp(base+(p+q<x+y?2:0)+Math.floor(rnd()*3)-.2,0,5)|0;
     leaf(p,q,2.1+3*rnd(),t==='olive'?1.1:1.75,pal[shade],a+1.23)
    }
    if(t==='zitrus'||t==='oleander'){
     for(let i=0;i<2;i++){
      const X=x+rnd()*18-9,Y=y+rnd()*16-8;
      leaf(X+1,Y+2,4.2,4.6,'#271d24a1');leaf(X,Y,3.8,3.8,t==='zitrus'?'#ff8e14':'#ea4578');leaf(X-1.6,Y-1.2,1.5,1.3,'#ffe9a8')
     }
    }
   }
  }
  // Draw only the canopy outline into the pavement shadow.
  const sh=buf(168);sh.drawImage(c.canvas,0,0);sh.globalCompositeOperation='source-in';sh.fillStyle='#171825';sh.fillRect(0,0,168,168);
  trees[key]=[c.canvas,sh.canvas]
 }
 const [tree,shadow]=trees[key],d=t==='cipresso'?2.9:t==='palma'?2.15:r>1.3?1.13:.46;
 g.save();g.translate(X,Y);
 const L=S*1.18;
 g.save();g.translate(s*d*.77,s*d);g.rotate((u-.5)*.51);
 g.globalAlpha=.31;g.drawImage(shadow,-L,-L,2*L,2*L);
 g.restore();
 g.fillStyle='#16141d65';g.beginPath();g.ellipse(s*d*.37,s*d*.54,S*.56,S*.46,.62,0,7);g.fill();
 g.rotate((u-.5)*.51);g.drawImage(tree,-L,-L,2*L,2*L);g.restore()
}
function rect(x,y,w,h,r,c,out,l=.04){
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);ctx.fillStyle=c;ctx.fill();if(out){ctx.strokeStyle=out;ctx.lineWidth=l;ctx.stroke()}
}
function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=c;ctx.fill()}
function carBody(a){
 // Parked vehicles keep their model at a bay. A moving car keeps its model across turns.
 const key=a.geparkt?Math.round(a.x*47+a.y*107):Math.round((a.vmax||0)*131);
 const kind=Math.floor(hash(key)*3)%3;
 S1.cast(ctx,a.kurs,3.88,1.69,kind===2?.75:.54);
 S1.automobile(ctx,a,kind,spiel.zeit||0)
}
function scooterBody(dl,police=false,intercept=false){
 const tr=ctx.getTransform?.(),angle=tr?Math.atan2(tr.b,tr.a):0;
 S1.cast(ctx,angle,2.02,.76,.53);
 S1.roadBike(ctx,spiel.zeit||0,police,intercept,police?null:{farbe:'#ee4427'})
}
// Neigung aus Fahrerperspektive. Die goldene Linie bleibt auf der Straßenachse.
// Feste Messpunkte pro Segment, lokaler Straßengraph statt Blickrichtung auf die Karte.
const hillUp='#ff9954',hillDown='#59ecd6',hillInk='#171928';
let gradePins=[],lastSigns=[],gradePos=null;
function gradeCandidates(player){
 const start=snap(player);
 if(!start||start.d>7)return [];
 const open=new Map(),best=new Map(),out=[];
 function enqueue(p,d){
  if(d<48&&d<(best.get(p)??Infinity)){best.set(p,d);open.set(p,d)}
 }
 function visit(a,b,len,offset,limit=1){
  const n=Math.max(1,Math.ceil(len/7.8)),dx=b.x-a.x,dy=b.y-a.y;
  if(len<.6)return;
  const angle=Math.atan2(dy,dx);
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,l=t*len;
   if(l>limit*len)break;
   const d=offset+l;
   if(d<4.2||d>46)continue;
   const x=a.x+t*dx,y=a.y+t*dy;
   if(Math.hypot(x-player.x,y-player.y)<4.2)continue;
   const slope=Math.round(100*climb(x,y,angle));
   if(Math.abs(slope)<4||coveredAt({x,y})||aufDach(x,y))continue;
   out.push({x,y,d,angle,slope,key:Math.round(x*10)*1e5+Math.round(y*10)})
  }
 }
 const {u,v,l}=start.e,du=dist(start,u),dv=dist(start,v);
 enqueue(u,du);enqueue(v,dv);
 visit(u,v,l,-du,1);visit(v,u,l,-dv,1);
 while(open.size){
  let p,cost=Infinity;
  for(let [q,d] of open)if(d<cost){p=q;cost=d}
  open.delete(p);
  for(let [q,len] of p.links){
   if(p===u&&q===v||p===v&&q===u)continue;
   enqueue(q,cost+len)
  }
 }
 for(const [p,cost] of best)for(const [q,len] of p.links){
  if(p===u&&q===v||p===v&&q===u||len<.6)continue;
  const end=best.get(q)??Infinity;
  if(end>cost-len+.01)visit(p,q,len,cost,Math.min(1,.5+(end-cost)/(2*len)))
 }
 return out
}
function refreshGrades(){
 if(gradePos&&dist(gradePos,R)<.85&&gradePos.graph===segments)return;
 gradePos={x:R.x,y:R.y,graph:segments};
 const prev=new Set(lastSigns.map(p=>p.key));
 gradePins=gradeCandidates(R);
 for(const p of gradePins){
   p.route=false;
   for(let j=0;j<game.guide.length&&j<50;j++){
    const a=game.guide[j];
    if(Math.abs(a.x-p.x)<1.1&&Math.abs(a.y-p.y)<1.1&&dist(a,p)<1.1){p.route=true;break}
   }
   p.priority=Math.abs(p.d-10.5)-(prev.has(p.key)?5:0)-(p.route?5:0);
 }
 gradePins.sort((a,b)=>a.priority-b.priority)
}
// Kleine grafische Rampe, auch ohne Farberkennung eindeutig.
function slopeMark(g,x,y,w,slope,c){
 const dir=Math.sign(slope),rise=dir*Math.min(.61,.33+Math.abs(slope)*.018);
 g.save();g.translate(x,y);g.scale(w,w);
 const lo=.34+rise/2,hi=.34-rise/2;
 g.fillStyle=c;g.beginPath();g.moveTo(0,lo+.09);g.lineTo(1,hi+.09);g.lineTo(1,.83);g.lineTo(0,.83);g.closePath();g.fill();
 g.lineCap='round';g.lineJoin='round';g.strokeStyle='#fff5da';g.lineWidth=.11;
 g.translate(.49,.205);g.rotate(-Math.atan(rise));
 g.beginPath();g.moveTo(-.48,0);g.lineTo(.46,0);g.moveTo(.23,-.19);g.lineTo(.46,0);g.lineTo(.23,.19);g.stroke();g.restore()
}
const gradeText=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)+'%';
function drawGrades(ox,oy){
 if(game.screen!=='run'||!segments.length){lastSigns=[];return}
 refreshGrades();lastSigns=[];
 const rx=(R.x-ox)*kam.z,ry=(R.y-oy)*kam.z,wide=vh<551&&vw>vh;
 const limit=game.pursuit||game.race?2:3;
 const reserved=[{x:rx,y:ry,w:85,h:85},{x:vw/2,y:vh-60,w:141,h:114},
 {x:vw-58,y:95,w:128,h:191},{x:vw*.32,y:75,w:vw*.64,h:154},
 {x:vw-72,y:vh-88,w:146,h:181},{x:50,y:vh-79,w:111,h:131}];
 if(!$('stop').hidden||game.pursuit||game.race||game.toast>0)reserved.push({x:vw/2,y:vh-(wide?110:clamp(.21*vh,137,175)+54),w:270,h:63});
 if(game.club)reserved.push({x:(game.club.x-ox)*kam.z,y:(game.club.y-oy)*kam.z-80,w:136,h:40});
 if(focus)reserved.push({x:(focus.x-ox)*kam.z,y:(focus.y-oy)*kam.z,w:56,h:64});
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(let p of gradePins){
  const X=(p.x-ox)*kam.z,Y=(p.y-oy)*kam.z;
  if(X<5||Y<4||X>vw-5||Y>vh-24)continue;
  const angle=Math.atan2(p.y-R.y,p.x-R.x);
  if(lastSigns.some(o=>Math.abs(wrap(angle-o.bearing))<.64||Math.abs(wrap(p.angle-o.road.angle))<.56||dist(o.road,p)<6.8))continue;
  const u=Math.cos(p.angle),v=Math.sin(p.angle),w=61,h=26;
  let spot;
  for(const f of [1,-1]){
   const x=clamp(X-v*46*f,w/2+5,vw-w/2-5),y=Y+u*40*f-7;
   if(y<h/2+5||y>vh-42||Math.hypot(x-X,y-Y)<30)continue;
   if(reserved.some(k=>Math.abs(x-k.x)<(w+k.w)*.5+5&&Math.abs(y-k.y)<(h+k.h)*.5+4))continue;
   spot={x,y,w,h};break
  }
  if(!spot)continue;
  const {x,y}=spot,color=p.slope>0?hillUp:hillDown;
  reserved.push(spot);lastSigns.push({...spot,key:p.key,bearing:angle,road:p});
  // Die farbigen Markierungen rahmen die Spur ein. Fahrzeuge werden darüber gezeichnet.
  const side=((x-X)*-v+(y-Y)*u)>0?1:-1;
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(X-side*v*10,Y+side*u*10);ctx.lineTo(x,y);
  ctx.strokeStyle=hillInk;ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();
  ctx.save();ctx.translate(X,Y);ctx.rotate(p.angle);ctx.beginPath();
  for(let f of [-1,1])for(let i=0;i<(Math.abs(p.slope)>=9?3:2);i++){
   const z=4-5.8*i;ctx.moveTo(z-2,14*f);ctx.lineTo(z+1,8*f)
  }
  ctx.strokeStyle=hillInk;ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2.8;ctx.stroke();ctx.restore();
  rect(x-w/2,y-h/2+2,w,h,7,'#15132680');
  rect(x-w/2,y-h/2,w,h,7,hillInk,color,1.6);
  slopeMark(ctx,x-25,y-7,17,p.slope,color);
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 13px sans-serif';ctx.fillText(gradeText(p.slope),x+10,y+.8,34);
  if(lastSigns.length>=limit)break
 }
 ctx.restore()
}
let gradeDisplay='';
function gradeHUD(){
 const n=Math.sign(R.v<-.22?-R.slope:R.slope)*Math.round(100*Math.abs(R.slope));
 const level=Math.abs(n)<1,h=Math.round(quota(R.x,R.y));
 const key=n+'@'+h;if(key===gradeDisplay)return;gradeDisplay=key;
 const name=level?tr('Eben','Level','Piano'):n>0?tr('Bergauf','Uphill','Salita'):tr('Bergab','Downhill','Discesa');
 const color=level?'#ffe6ac':n>0?hillUp:hillDown;
 $('quota').textContent=h+' m';
 const cv=$('gradeIcon'),g=cv.getContext('2d');
 cv.setAttribute('aria-label',name+' '+gradeText(n));
 g.setTransform(3,0,0,3,0,0);g.fillStyle=hillInk;g.fillRect(0,0,102,39);
 slopeMark(g,6,9,29,level?0:n,color);
 g.fillStyle=color;g.textAlign='center';g.font='bold 10px sans-serif';g.fillText(name.toUpperCase(),68,13,57);
 g.font='bold 19px sans-serif';g.fillText(gradeText(n),68,33,58)
}

const guideCache=new WeakMap();
function drawRoadGuide(projectY=null){
 if(!focus||game.free&&!game.detour&&!game.race)return;
 ctx.save();ctx.lineJoin=ctx.lineCap='round';
 let path=game.guide;
 if(projectY){
  const clip=[];
  for(let i=0;i<Math.min(66,path.length);i++){
   const q=path[i];let p=guideCache.get(q);
   if(!p){
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    p={x:q.x,y:projectY(q.x,q.y),s:q.s,slope:climb(q.x,q.y,Math.atan2(b.y-a.y,b.x-a.x)),under:!!coveredAt(q)};
    guideCache.set(q,p)
   }
   p.hidden=p.under&&dist(q,R)>3.6;
   clip.push(p)
  }
  path=clip
 }
 ctx.beginPath();for(let j=0;j<Math.min(path.length,63);j++){let q=path[j];if(j===0||q.hidden||path[j-1].hidden)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y)}
 ctx.lineWidth=.48;ctx.strokeStyle='#14303c91';ctx.stroke();
 // Höhenfarbe am Rand der Führung. Die Mitte bleibt durchgehend gold.
 ctx.save();ctx.globalAlpha=.68;ctx.lineWidth=.56;
 for(const dir of [-1,1]){
  ctx.beginPath();
  for(let i=1;i<Math.min(path.length,63);i++){
   const a=path[i-1],b=path[i];
   if(a.hidden||b.hidden)continue;
   if(b.slope===undefined)b.slope=climb(b.x,b.y,Math.atan2(b.y-a.y,b.x-a.x));
   if(b.slope*dir<.04)continue;
   ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
  }
  ctx.strokeStyle=dir>0?hillUp:hillDown;ctx.stroke()
 }
 ctx.restore();ctx.beginPath();for(let j=0;j<Math.min(path.length,63);j++){let q=path[j];if(j===0||q.hidden||path[j-1].hidden)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y)}
 ctx.lineWidth=.215;ctx.strokeStyle='#ffde65';ctx.stroke();

 ctx.restore()
}
function drawArcade(projectY=(_,y)=>y){
 if(focus&&!game.race){
 let {x,y}=focus;y=projectY(x,y);
 dot(x,y,3,'#ffbb1d63');dot(x,y,1.95+Math.sin(spiel.zeit*4)*.3,'#ffee913b');dot(x,y,1.3,ink);dot(x,y,1.09,gold);
 ctx.save();ctx.font='900 1.6px sans-serif';ctx.fillStyle=ink;ctx.textAlign='center';ctx.fillText(focus.type==='garage'?'+':game.pickup?'↑':'✓',x,y+.56);ctx.restore()
 }
 for(let c of game.cops){
  ctx.save();ctx.translate(c.x,projectY(c.x,c.y));ctx.rotate(c.kurs);ctx.scale(1.22,1.22);scooterBody(0,true,c.intercept);ctx.restore()}
 for(let p of game.particles){dot(p.x,projectY(p.x,p.y),.16*p.life,p.c)}
 if(!game.race&&game.shield>0){dot(R.x,projectY(R.x,R.y),2.07,'#4ef5df40')}
}
function drawPointer(ox,oy,bearing=0){
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 const x=(R.x-ox)*kam.z,y=(R.y-oy)*kam.z;
 if(focus&&dist(R,focus)>5){
 const q=game.guide[Math.min(5,game.guide.length-1)]||focus;
 const a=(navAngle??Math.atan2(q.y-R.y,q.x-R.x))-bearing;ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.translate(Math.max(34,2.1*kam.z+14),0);
 ctx.fillStyle=gold;ctx.strokeStyle=ink;ctx.lineWidth=2.4;let z=new Path2D('M10 0L-8-9L-4 0L-8 9Z');ctx.fill(z);ctx.stroke(z);ctx.restore()}
 for(let c of game.cops){let d=dist(c,R);if(d>50||d<5)continue;let a=Math.atan2(c.y-R.y,c.x-R.x)-bearing,r=clamp(2.1*kam.z+26,53,105);
 dot(x+Math.cos(a)*r,y+Math.sin(a)*r,5,ink);dot(x+Math.cos(a)*r,y+Math.sin(a)*r,3.6,game.shield>0?'#62ffe0':c.intercept?'#ff6152':'#519bff')}
 ctx.restore()
}
function drawMini(g,px){
 g.save();g.translate(px/2,px/2);g.scale(dpr,dpr);
 function xy(q){return [(q.x-R.x)*MINI_S,(q.y-R.y)*MINI_S]}
 function tag(q,c,r){
  const [x,y]=xy(q);
  if(Math.abs(x)>58+r||Math.abs(y)>58+r)return;
  g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=c;g.fill()
 }
 if(game.club)tag(game.club,'#fdac39',4);
 for(let q of places)if(dist(q,R)<119)tag(q,q.hue,1.9);
 if(game.race){g.beginPath();for(const q of game.race.road)g.lineTo(...xy(q));g.lineWidth=2;g.strokeStyle='#eee1b9';g.stroke();tag(game.race.other,'#f74166',5)}
 if(focus){g.beginPath();for(let q of game.guide)g.lineTo(...xy(q));g.lineWidth=2.8;g.strokeStyle=gold;g.stroke();tag(focus,gold,5)}
 for(let m of muenzen)if(m.da)tag(m,'#ffe381',1.65);for(let c of game.cops)tag(c,game.shield>0?'#62ffe0':c.intercept?'#ff6152':'#519bff',3.6);
 g.restore()
}
// Später Nachmittag, lange Schatten und Scheinwerfer in der letzten Minute [A].
const fabrics=['#df392c','#358e9d','#eb8a29','#2e6965','#be3734','#375992'];
function aperitivo(x,y,a,s,h,rooftop){
 const t=spiel.zeit*2.7+x,red=fabrics[h%6];
 const n=rooftop?3:h%3===0?4:h%3===1?3:2;
 const angles=rooftop?[Math.PI,1.57,-1.57]:[0,Math.PI,1.57,-1.57];
 ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(s,s);ctx.lineCap='round';
 function stroke(x,y,u,v,c,w){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
 function diner(x,y,angle,i,sitting=true){
  let phase=t+i*1.83,wave=Math.sin(phase*.75),look=.22*Math.sin(phase);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  if(sitting){
   rect(-.34,-.33,.6,.66,.08,'#9b572f',ink,.06);
   stroke(-.35,-.34,-.35,.34,'#613a2a',.135);
   stroke(-.371,-.32,-.371,.32,'#f2b966',.062)
  }
  let skin=['#ffc992','#c98256','#e99861'][i%3];
  zeichneMensch(null,i,wave,look);
  for(let m of [-1,1]){
   let u=.41+.095*Math.sin(phase*m),v=m*(.24+.1*wave);
   stroke(.09,.29*m,u,v,'#64372d',.15);stroke(.1,.29*m,u,v,skin,.105);
   if(sitting&&m>0&&i%2){dot(u,v,.107,'#fbedd1');dot(u,v,.054,'#683224')}
  }
  ctx.restore()
 }
 ctx.save();ctx.translate(rooftop?-.63:0,0);
 dot(.17,.18,.81,'#27161c70');
 // Bake linen, serving ware, napkins, citrus and herbs once per table style.
 const cloths=aperitivo.cache??(aperitivo.cache=[]),style=h%6+(rooftop?6:0);
 if(!cloths[style]){
  const g=buf(100);
  g.translate(50,50);g.scale(68,68);g.lineJoin=g.lineCap='round';
  function dish(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  function square(x,y,w,d,c){g.fillStyle=c;g.fillRect(x,y,w,d)}
  square(-.643,-.643,1.286,1.286,'#472d25');
  square(-.598,-.598,1.196,1.196,'#fff0cd');
  if(h%2===0){
   for(let j=-.58;j<.59;j+=.2){
    square(-.582,j,1.164,.096,red+'8f');square(j,-.582,.096,1.164,red+'8f')
   }
  }else{
   square(-.566,-.566,1.132,1.132,red);
   g.strokeStyle='#ffedde99';g.lineWidth=.014;g.strokeRect(-.51,-.51,1.02,1.02)
  }
  for(let i=0;i<n;i++){
   g.save();g.rotate(angles[i]);
   square(.274,.189,.246,.093,'#f8e5c4');
   square(.287,.205,.226,.029,'#494744');
   dish(.385,.012,.179,'#45241e88');dish(.364,0,.167,'#fff8dd');
   if((i+h)%3===0){
    dish(.353,0,.104,'#ce8341');dish(.353,0,.073,'#4c251c');
    dish(.336,-.027,.023,'#fbe39c');dish(.443,.061,.035,'#ffffff')
   }else{
    dish(.36,0,.113,'#bb5529');dish(.35,-.005,.096,i%2?'#f7b543':'#e76630');
    dish(.378,.034,.039,'#ffe794');dish(.325,-.042,.037,'#47833f')
   }
   dish(.415,-.251,.084,'#362929a3');dish(.406,-.267,.067,'#9bdee4');dish(.383,-.281,.027,'#fffce7');
   g.restore()
  }
  dish(0,0,.153,'#234b36');dish(.051,-.047,.063,'#7da543');dish(-.054,-.032,.065,'#fbbc4d');dish(.05,.074,.061,'#e3472c');
  cloths[style]=g.canvas
 }
 ctx.drawImage(cloths[style],-.74,-.74,1.48,1.48);
 for(let i=0;i<n;i++){
  ctx.save();ctx.rotate(angles[i]);diner(.965,0,Math.PI,h+i);ctx.restore()
 }
 ctx.restore();
 if(rooftop){
  if(h%3!==1){
   rect(.62,-.54,.87,1.08,.12,ink);
   rect(.71,-.46,.69,.92,.05,'#b52e17');
   for(let i=0;i<5;i++){
    dot(.9+(i%2)*.24,-.33+i*.17,.083+Math.sin(4*t+i)*.04,'#ffcf35');
    stroke(.69,-.39+.19*i,1.42,-.39+.19*i,'#55483b',.059)
   }
   for(let i=0;i<2;i++){
    const u=.82+i*.32;
    rect(u,-.32,.19,.61,.09,'#de763d','#713727');
    stroke(u+.056,-.21,u+.056,.21,'#ffc460',.047);
    for(let k=0;k<3;k++)stroke(u+.036,.157*k-.115,u+.158,.157*k-.173,'#72301f',.038)
   }
   diner(1.13,.99,-1.73,h+3,false);
   diner(1.03,-1,1.58+.18*Math.cos(t),h+4,false);
   for(let i=0;i<5;i++){
    let f=(spiel.zeit*.48+h+i*.2)%1;
    ctx.globalAlpha=.53*(1-f);
    dot(1.15+.18*Math.cos(t+4*f)+f*.41,-1.88*f,.1+.36*f,'#fffee6')
   }
   ctx.globalAlpha=1
  }else{
   rect(.46,-1.24,1.17,2.48,.06,'#d68c57',ink);
   for(let i=0;i<3;i++)diner(1+.25*Math.sin(i+t),-.87+i*.86,t*.7+i,h+i,false)
  }
  stroke(-1.45,-1.63,.18,-1.37,ink,.05);stroke(.18,-1.37,1.53,-1.64,ink,.05);
  for(let i=-3;i<=3;i++){
   let x=i*.46,y=-1.28-Math.abs(x)*.16;
   dot(x,y,.21+.06*Math.sin(t+i),'#ffd13769');dot(x,y,.102,i%2?'#ffd524':'#fffbd9')
  }
 }else if(n===2){
  dot(0,.99,.31,'#894425');
  for(let m=0;m<7;m++)dot(.2*Math.cos(m*2),1+.2*Math.sin(m*2),.135,m%2?'#4e8a39':'#325b38');
  dot(0,.93,.12,'#ef4e66')
 }
 ctx.restore()
}
// Portale di San Giorgio, Piazza Navarro. Build once at close-up scale.
// The round plinth faces south-west. Stonework, pottery and iron grille
// are original projected geometry, shared by both north-up views.
function drawSanGiorgio(y){
 const p=sanGiorgio;
 if(!p.art){
  const g=buf(600),c=Math.cos(p.a),s=Math.sin(p.a);
  g.translate(300,300);g.scale(48,48);g.lineJoin='round';
  const P=(u,v,z=0)=>[u*c-v*s,u*s+v*c-z*.39];
  function shape(pts,col,stroke,width=.035){
   g.beginPath();for(let point of pts)g.lineTo(...point);g.closePath();
   if(col){g.fillStyle=col;g.fill()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function disk(x,y,r,col,stroke,w=.04){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill();
   if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
  }
  function block(x,y,z,w,d,h,stone,side,top,outline='#49332999'){
   const A=P(x,y,z),B=P(x+w,y,z),D=P(x,y+d,z),E=P(x+w,y+d,z);
   const a=P(x,y,z+h),b=P(x+w,y,z+h),e=P(x+w,y+d,z+h),f=P(x,y+d,z+h);
   shape([B,E,e,b],side,outline);shape([D,E,e,f],stone,outline);
   shape([a,b,e,f],top,outline)
  }
  // Travertine band, radial paving joints, raised curb and inlaid centre.
  disk(.23,.24,p.r+.12,'#20171151');disk(0,.05,p.r,'#756151','#504238',.068);
  disk(0,-.045,p.r,'#f3e5c7','#694535',.044);
  disk(0,-.047,p.r-.17,'#d4c3a6','#a58466',.046);
  for(let i=0;i<36;i++){
   const a=i*Math.PI/18,b=a+.174,r=3.74;
   const q=(k,t)=>[Math.cos(k)*t,Math.sin(k)*t-.045];
   shape([q(a,3.18),q(b,3.18),q(b,r),q(a,r)],i%2?'#decdb2':'#cfbca0','#927f6870',.016);
   shape([q(a,r),q(a,r+.173),q(a+.009,r+.173)],'#8b775e')
  }
  for(let i=0;i<850;i++){
   const a=hash(317+i)*Math.PI*2,r=Math.sqrt(hash(2453+i))*3.68;
   disk(Math.cos(a)*r,Math.sin(a)*r,.014+hash(3037+i)*.04,i%2?'#24180827':'#fff4d742')
  }
  // Oblique afternoon shadow, with the line of the broad steel surround.
  shape([P(-2.61,-2.16),P(2.61,-2.16),P(5.3,-1.96),P(5.2,-1.29),P(2.02,.08),P(-2.12,-.2)],'#2b222b75');
  const honey='#c9a677',shade='#806042',pale='#f8eac8',rim='#ab8b63';
  block(-2.52,-2.02,0,5.04,.26,7.21,'#86472f','#593329','#b06c48','#42241d');
  for(let j=0;j<20;j++){
   const x=-2.5+.25*j;
   shape([P(x,-1.75,0),P(x+.25,-1.75,0),P(x+.25,-1.75,7.2),P(x,-1.75,7.2)],j%3?'#3f191537':'#f493302d')
  }
  // Reassembled carved arch and dark inner bars set into the steel frame.
  const at=(x,z,d=-1.23)=>P(x,d,z);
  const arc=(a,r,d)=>at(r*Math.cos(a),4.02+r*Math.sin(a),d);
  shape([at(-2.02,1.34),at(2.02,1.34),at(2.02,6.45),at(-2.02,6.45)],honey,rim);
  const arch=[at(1.09,1.31)];
  for(let i=0;i<=24;i++)arch.push(arc(i*Math.PI/24,1.09));
  arch.push(at(-1.09,1.31));shape(arch,'#221f21','#503128',.055);
  for(let j=-7;j<=7;j++){
   const x=.14*j,h=4.11+Math.sqrt(1.19-x*x);
   shape([at(x,1.4),at(x+.032,1.4),at(x+.032,h),at(x,h)],'#94877b')
  }
  for(let i=0;i<11;i++){
   const a=i*Math.PI/11,b=a+.284;
   shape([arc(a,1.12),arc(a,1.57),arc(b,1.57),arc(b,1.12)],i%2?pale:'#dbc19a',shade,.03)
  }
  block(-1.96,-1.82,.05,3.92,.93,1.3,shade,shade,pale);
  for(const sign of [-1,1]){
   const u=sign*1.72;
   block(u-.34,-1.54,1.3,.68,.58,.85,rim,shade,pale);
   block(u-.39,-1.54,2.1,.78,.62,.22,honey,shade,pale);
   block(u-.24,-1.44,2.3,.48,.42,3.67,honey,shade,pale);
   for(const a of [-.14,0,.14])shape([at(u+a,2.33,-1),at(u+a+.055,2.33,-1),at(u+a+.055,5.95,-1),at(u+a,5.95,-1)],pale);
   block(u-.32,-1.5,5.97,.64,.59,.36,honey,shade,pale)
  }
  block(-2.06,-1.8,6.33,4.12,.43,.48,honey,shade,'#d5bb94');
  block(-2.19,-1.88,6.81,4.38,.63,.2,honey,shade,pale);
  for(let j=-3;j<=3;j++)block(j*.55-.249,-1.84,7.01,.50,.48,.035,rim,shade,j%2?'#f2dfbe':'#ecd1a3');
  // Nine shallow steps. Vary the edge trim so each riser remains distinct.
  for(let j=0;j<9;j++){
   const z=.143*(8-j),v=-.91+j*.409;
   block(-1.89,v,.055,3.78,.44,z+.143,rim,shade,j%2?'#e4d3b6':'#dfcdb0');
   block(-1.925,v+.389,z+.155,3.85,.064,.043,honey,shade,pale,'#97744e7d');
   for(let i=0;i<2;i++){
    const u=-.78+1.24*i+.33*(j%2);
    shape([P(u,v,z+.198),P(u+.013,v,z+.198),P(u+.013,v+.39,z+.198),P(u,v+.39,z+.198)],'#b9a588')
   }
  }
  for(const u of [-1.52,1.52])for(const j of [1,7]){
   const [x,y]=P(u,-.67+j*.409,.143*(8-j)+.32);
   disk(x+.1,y+.14,.37,'#22150e77');disk(x,y,.294,'#bd552e','#553527');
   disk(x,y-.05,.24,'#572a18','#e7874a');
   for(let i=0;i<8;i++){
    const a=2.4*i;
    disk(x+Math.sin(a)*.14,y-.051+Math.cos(a)*.13,.089,i%2?'#617545':'#394632');
    if(i>4)disk(x+Math.sin(a)*.146,y-.073+Math.cos(a)*.153,.047,'#f5874b')
   }
  }
  p.art=g.canvas
 }
 ctx.drawImage(p.art,p.x-6.25,y-6.25,12.5,12.5)
}
function drawVita(x,y,X,Y){
 if(sanGiorgio.x>x-6&&sanGiorgio.x<X+6&&sanGiorgio.y>y-6&&sanGiorgio.y<Y+6)drawSanGiorgio(sanGiorgio.y);
 for(let q of VITA.spots)if(q[0]>x-2&&q[0]<X+2&&q[1]>y-2&&q[1]<Y+2)aperitivo(q[0],q[1],q[2],q[3]/1.48,q[4],false);
 for(let q of VITA.roofs)if(q[0]>x-4&&q[0]<X+4&&q[1]>y-4&&q[1]<Y+4)aperitivo(q[0],q[1],q[2],q[3],q[4]%12,true)
}
// Die Ziegel bleiben im lokalen Dachkoordinatensystem über Kachelgrenzen hinweg deckungsgleich.
const coppi=new Map();
// Coppi: konkave Rinne, gewölbter Deckziegel mit verbreitertem Fuß, Mörtel und Lichtgrat.
function roofTexture(g,type,s,variant,atlas=false){
 const k=type===1?4:variant%4,key='tile:'+s+':'+k+':'+Number(atlas);
 if(coppi.has(key))return coppi.get(key);
 // Coppi siciliani. A course has a hollow pan and a tapering convex cap.
 // This 7.6 m repeat contains whole courses, including the staggered end joints.
 const modern=k===4,n=modern?24:22,m=modern?18:17;
 const w=atlas?256:Math.round(s*7.61),h=atlas?256:Math.round(s*7.69);
 const tx=buf(w,h),tile=tx.createImageData(w,h),p=tile.data;
 const palette=[
 ['874d37','995c44','b47a56','764539','ae663f','7f5546','a66550'],
 ['a67451','d59052','ab6c39','865435','9e603f','cc9460','855338'],
 ['b68659','c6905e','996442','c8a576','b6835a','9f7657','ad7b58'],
 ['887159','786352','b9906e','ba8356','926648','ae7547','85664b'],
 ['ab552d','c66939','95452b','c05629','b35e35','b5542d','9d4b28']
 ][k].map(hex=>hex.match(/../g).map(x=>parseInt(x,16)));
 // Small connected patches weather together. Repairs break up the warm
 // mottling with runs of two or three red caps or pale mineral deposits.
 const seed=21953+k*9063,wear=modern?.35:1,lerp=(a,b,t)=>a+(b-a)*t;
 const patch=Array.from({length:25},(_,i)=>hash(seed+i));
 const courses=Array.from({length:n},(_,i)=>{
  const X=i*5/n,I=X|0;
  return Array.from({length:m},(_,j)=>{
   const Y=j*5/m,J=Y|0,id=seed+i*m+j+29;
   const band=row=>lerp(patch[I+5*row],patch[(I+1)%5+5*row],X-I);
   const v=lerp(band(J),band((J+1)%5),Y-J);
   const f=hash(id+1541),t=hash(id+2460);
   const C=palette[Math.min(palette.length-1,Math.floor(hash(id)*palette.length))];
   const repair=v>.7&&f>.22||f<.023;
   const salt=(v<.35&&t<.29||t<.046)&&!repair;
   const wash=salt?[161,150,129]:repair?[181,82,42]:palette[Math.min(palette.length-1,Math.floor(v*palette.length))];
   const a=wear*(salt?.78:repair?.78:.34);
   const tone=1+wear*((v-.54)*.33+(t-.5)*.10);
   return {rgb:C.map((q,r)=>lerp(q,wash[r],a)*tone),shift:(f-.45)*.15*wear,
    bend:(hash(id+934)-.5)*.064*wear,width:(hash(id+4108)-.5)*.063,
    damage:hash(id+907),patina:wear*Math.max(0,.54-v)*2.1,salt,variance:hash(id+542)};
  });
 });
 for(let x=0;x<w;x++){
  const col=x*n/w,i=col|0,u=col-i,rows=courses[i];
  const stagger=hash(i+seed)*(.26+.36*wear),arc=.16*(2*u-1)**2;
  for(let y=0;y<h;y++){
   let row=y*m/h+stagger+arc,j=row|0;
   let A=rows[j%m],B=rows[(j+1)%m];
   if(row<j+A.shift){B=A;A=rows[(--j+m)%m]}
   else if(row>=j+1+B.shift){A=B;B=rows[(++j+1)%m]}
   const v=(row-j-A.shift)/(1+B.shift-A.shift);
   const a=(u-.5-lerp(A.bend,B.bend,v))/(.29+.111*v+A.width),edge=Math.abs(a);
   // Sunlit flanks, grazing highlights, and a cooler, recessed drainage pan.
   let light;
   if(edge<=1){
    const curve=Math.sqrt(1-a*a);
    light=.65+.56*curve-.34*a;
    if(a<-.23&&a>-.62)light+=.105;
    if(edge>.9)light*=1-3.1*(edge-.9);
    const chip=A.damage<.18*wear&&v>.84&&Math.abs(u-.19-.58*A.variance)<(v-.84)*.63;
    if(chip)light*=.43;
    else if(v>.955)light*=.50;
    else if(v>.865)light+=.26;
    if(v<.085)light*=.34+2.35*v;
    else if(v<.23)light*=.54+3.16*(v-.085);
   }else{
    const d=Math.min(u,1-u);
    light=.48+.24*Math.max(0,1-7*d)+(u<.5?.046:-.015);
    if(v>.35&&v<.44)light*=.78;
   }
   const ptr=4*(x+y*w),fleck=hash(seed+6191+(x>>1)*191+(y>>1));
   const grit=(hash(ptr+seed)-.5)*23+(fleck-.5)*16;
   // Mineral blooms and lichen gather below the lip and along the hollow.
   const moss=A.patina*Math.max(0,fleck-.23)*(edge>.82||v<.35?1:.40);
   const lime=A.salt&&fleck>.56?24:0;
   const dust=grit+lime+3,C=A.rgb;
   p[ptr]=C[0]*light+dust-30*moss;
   p[ptr+1]=C[1]*light+dust+2+6*moss;
   p[ptr+2]=C[2]*light+dust+(light<.71?12:6)+6*moss;
   p[ptr+3]=255
  }
 }
 tx.putImageData(tile,0,0);
 const pat=g.createPattern(tx.canvas,'repeat');coppi.set(key,pat);return pat
}
function roofEdge(g,q,s,ox,oy,hid){
 g.save();g.beginPath();pfad(g,q.p,s,ox,oy);g.closePath();g.clip();g.lineJoin='miter';
 const line=(m,c)=>{g.strokeStyle=c;g.lineWidth=m*s;g.stroke()};
 if(q.t===2){
  line(.92,'#291c2266');line(.62,'#342b29');line(.45,'#e1c49b');
  g.setLineDash([.055*s,.68*s]);line(.51,'#443322c9')
 }else{line(.38,'#271820bc');line(.12,'#ffc079ba')}
 g.restore()
}
// Terraces and coppi, modelled from the two roof photographs. Positions are
// decorative. Both renderers use the same roof, footprint and cluster seed.
function roofDetails(q,tank,stone){
 if(q.t===2&&(q.equipment||q.street))return;
 const type=q.t;
 if(type===undefined||q.home.kind==='poste'||q.home.kind==='graffeo'||q.home.kind==='libasci'||SZENEN_DACH.has(q.blockId*1000+q.j))return;
 const k=q.visualId,p=q.p,a=q.r??q.a,r=q.rahmen,c=Math.cos(a),s=Math.sin(a);
 const w=r.x1-r.x0,h=r.y1-r.y0,seed=k*4283;
 if(type===2){
  // The drone passes this paired set of light tanks near the church
  // (clip 3 at 02:54). Precise offset and dimensions are approximate.
  if(q.blockId===1077958533&&q.j===2){
   const tilt=1.12;
   for(const d of [-.61,.61])tank(1659.6-d*Math.sin(tilt),750.8+d*Math.cos(tilt),tilt,1.71,1.04,0);
   return
  }
  if(hash(k+202)>=.36||w<3.1||h<2.9)return;
  // Leave the parapet free. A failed trial falls back toward the terrace centre.
  const length=1.6+hash(seed+33)*.46,depth=.83+hash(seed+34)*.33;
  const variant=hash(seed+70)<.55?0:hash(seed+71)<.7?1:2;
  for(let i=0;i<5;i++){
   const u=(r.x0+r.x1)*.5+(i===4?0:i%3===2?.22:-.23)*(w-.76),
         v=(r.y0+r.y1)*.5+(i===4?0:i%2?.21:-.21)*(h-.65);
   const x=r.cx+c*u-s*v,y=r.cy+s*u+c*v;
   let ok=true;
   for(const du of [0,-length*.5-.27,length*.5+.27])for(const dv of [-depth*.5-.26,0,depth*.5+.26])
    if(!punktInPoly(x+du*c-dv*s,y+du*s+dv*c,p))ok=false;
   if(ok){tank(x,y,a,length,depth,variant);return}
  }
  return
 }
 if(hash(seed+54)>(type===0?.92:.69))return;
 // Groups rest in neighbouring tile channels just above the eaves, instead
 // of being scattered on the ridge, through parapets or across parcel gaps.
 const edges=[];
 for(let i=0;i<p.length;i+=2){
  const j=(i+2)%p.length,dx=p[j]-p[i],dy=p[j+1]-p[i+1],l=Math.hypot(dx,dy);
  if(l<1.05)continue;
  const u=dx/l,v=dy/l,nx=-v*q.winding,ny=u*q.winding;
  if(q.f===1&&(ny*c-nx*s)*q.s>.18)continue;
  const alignment=Math.abs(u*c+v*s);
  if(q.f!==2&&alignment<.43)continue;
  const score=Math.min(l,5)*(q.f===2?.8:.25+.75*alignment)*(.5+hash(seed+i+77));
  edges.push({x:p[i],y:p[i+1],u,v,nx,ny,l,score})
 }
 edges.sort((a,b)=>b.score-a.score);
 let rows=1+(w*h>17&&hash(seed+8)<.61?1:0)+(w*h>62&&hash(seed+10)<.39?1:0);
 for(let i=0;i<edges.length&&rows;i++){
  const {x,y,u,v,nx,ny,l}=edges[i],n=seed+i*50;
  const step=.47+hash(n+14)*.14,count=Math.min(3+Math.floor(hash(n+19)*3),1+Math.floor((l-.9)/step));
  const lead=.45+hash(n+5)*(l-.9-step*(count-1)),off=.35+hash(n+7)*.14;
  let hits=0;
  for(let j=0;j<count;j++){
   if(j>0&&j<count-1&&hash(n+35+j)<.17)continue;
   const d=lead+j*step+(hash(n+j+3)-.5)*.135,m=off+hash(n+j+12)*.22;
   const X=x+d*u+m*nx,Y=y+d*v+m*ny;
   const b=n+j*43,rad=.161+.094*hash(b+17);
   if(!punktInPoly(X,Y,p))continue;
   const theta=a+hash(b+30)*3.14,g=Math.cos(theta)*rad,t=Math.sin(theta)*rad,f=.62+hash(b+13)*.28;
   const ring=[[-.9,-.47],[.16,-.95],[.94,-.35],[.62,.76],[-.65,.85]].map(([u,v])=>[X+u*g-v*f*t,Y+u*t+v*f*g]);
   if(!ring.every(([u,v])=>punktInPoly(u,v,p)))continue;
   stone(X,Y,rad,ring,hash(b+21));hits++
  }
  if(hits)rows--
 }
}
// Galvanised-grey, chalk-white or blue moulded tank. Painted ribs wrap
// around a convex reservoir. A cover and an outlet sit above the shell.
roofDetails.tankPaint=function(g,i){
 const colors=[['#263240','#7f95a4','#d4e4eb','#96abb5','#586974','#1e2936'],['#645e56','#cbc5bb','#fffef1','#ddd8c9','#958a7a','#514942'],['#123255','#3994cf','#9fdafe','#408bca','#295d96','#172749']][i];
 const grad=g.createLinearGradient(0,0,0,128);
 [0,.12,.33,.52,.79,1].forEach((v,j)=>grad.addColorStop(v,colors[j]));
 g.fillStyle=grad;g.fillRect(0,0,128,128);
 const edge=g.createLinearGradient(0,0,128,0);
 for(const [t,col] of [[0,'#1c2432a0'],[.065,'#f3ffff33'],[.18,'#fffefe10'],[.58,'#12395000'],[.88,'#0e203113'],[1,'#0e142492']])edge.addColorStop(t,col);
 g.fillStyle=edge;g.fillRect(0,0,128,128);
 for(let j=0;j<320;j++){
  g.fillStyle=j%3?'#1d1b320d':'#fffcee16';
  g.fillRect(hash(j+42)*126,hash(j+391)*126,1+hash(j+234)*2,2)
 }
 for(const x of [6,25,99,118]){
  g.fillStyle='#1322329c';g.fillRect(x-1,0,6,128);
  g.fillStyle='#d2e6e9a1';g.fillRect(x,0,3.8,128);
  g.fillStyle='#f8fbffb0';g.fillRect(x,20,1.8,60)
 }
 g.fillStyle='#1a23312e';g.fillRect(0,61,128,3);
 g.fillStyle='#ffffff38';g.fillRect(0,59,128,2)
};
function roofFurniture(g,q,s,ox,oy){
 g.save();g.beginPath();pfad(g,q.p,s,ox,oy);g.closePath();g.clip();g.scale(s,s);g.translate(-ox,-oy);
 const polygon=(p,color)=>{g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.closePath();g.fillStyle=color;g.fill()};
 const tank=(x,y,a,l,d,i)=>{
  const key='serbatoio'+i;
  if(!coppi.has(key)){const img=buf(128);roofDetails.tankPaint(img,i);coppi.set(key,img.canvas)}
  const cap=(u,v,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(u,v,r,0,7);g.fill()};
  g.save();g.translate(x+.35,y+.44);g.rotate(a);
  g.fillStyle='#17152680';g.beginPath();g.roundRect(-l/2,-d/2,l,d,.2);g.fill();g.restore();
  g.save();g.translate(x,y);g.rotate(a);
  g.fillStyle='#564e43';g.fillRect(-l*.54,-d*.61,l*1.08,d*1.22);
  g.fillStyle='#b5aa96';g.fillRect(-l*.52,-d*.58,l*1.04,d*1.14);
  g.save();g.beginPath();g.roundRect(-l/2,-d/2,l,d,.25);g.clip();
  g.drawImage(coppi.get(key),-l/2,-d/2,l,d);g.restore();
  g.strokeStyle='#28242b';g.lineWidth=.055;g.stroke();
  g.strokeStyle='#282a31';g.lineWidth=.09;g.beginPath();g.moveTo(l*.43,0);g.lineTo(l*.56,0);g.lineTo(l*.56,d*.58);g.lineTo(l*.26,d*.58);g.stroke();
  g.strokeStyle='#b4c7cc';g.lineWidth=.035;g.stroke();
  cap(.065,.08,.23,'#2c303886');cap(0,0,.225,'#d9e3de');cap(0,0,.181,'#22262e');cap(-.026,-.036,.133,'#52616d');
  g.fillStyle='#94a2ab';g.fillRect(-.105,-.04,.21,.045);g.restore()
 };
 const stone=(x,y,r,p,f)=>{
  polygon(p.map(([u,v])=>[u+.084,v+.11]),'#2b1615bb');
  polygon(p,'#57463d');
  const top=p.map(([u,v])=>[(u-x)*.87+x-.033,(v-y)*.77+y-.055]);
  polygon(top,f<.28?'#918b83':f<.67?'#c3baac':'#dfcdb5');
  for(let j=0;j<5;j++){
   const A=top[j],B=top[(j+1)%5];
   if(B[1]-A[1]<B[0]-A[0])polygon([A,B,[x-.02,y-.065]],'#fff3d97d')
  }
 };
 roofDetails(q,tank,stone);g.restore()
}
function flatProps(g,s,hid,x,y,w,h){
 if(Math.min(w,h)<3.7*s)return;
 let v=hash(hid+752);
 g.save();g.translate(x+w*.63,y+h*.63);g.scale(s,s);
 const b=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 if(v<.28){
  b(-.76,-.22,2.38,1.56,'#1c112582');b(-1.1,-.77,2.32,1.46,'#201e29');b(-1,-.66,2.11,1.24,'#1e404e');
  for(let i=0;i<5;i++)b(i*.41-.96,-.66,.042,1.22,'#91bac6');
  for(let i=0;i<4;i++)b(-1,i*.3-.62,2.06,.04,'#86a6b0');
  b(-1,-.68,2.12,.11,'#e9ebd8')
 }else if(v<.55){
  b(-.2,-.05,1.7,1.48,'#34233285');b(-.63,-.65,1.5,1.5,'#433637');b(-.55,-.56,1.33,1.31,'#ebd1af');
  for(let i=0;i<5;i++)b(-.41,-.43+i*.2,1.06,.12,'#634d41')
 }else if(v<.7){
  b(-1.34,.1,3.01,.85,'#2d24255c');
  for(let i=0;i<5;i++){
   let x=i*.52-1.1;g.fillStyle='#86432c';g.beginPath();g.arc(x,0,.39,0,7);g.fill();
   for(let j=0;j<12;j++){g.fillStyle=['#7b8637','#3a4b22','#5c6e2b','#bf4234'][j%4];g.beginPath();g.arc(x+.23*Math.cos(j*2.39),.28*Math.sin(j*2.39),.13,0,7);g.fill()}
  }
 }
 g.restore()
}
function flatRoof(g,s,id,x,y,w,h,party){
 const n=Math.floor(hash(id+83)*6);
 let key='con:'+s+':'+n;
 if(!coppi.has(key)){
  const a=buf(192),r=(i)=>hash(n*952+i);
  a.fillStyle=['#908376','#b29d87','#807e77','#bba994','#86786b','#a79580'][n];a.fillRect(0,0,192,192);
  const sx=[32,48,192,24,16,96][n],sy=[48,192,192,24,16,48][n];
  for(let j=0;j<192;j+=sy)for(let i=0;i<192;i+=sx){
   a.fillStyle=r(i+j*192)>.5?'#30262b2f':'#fff1c926';a.fillRect(i,j,sx,sy);
   a.fillStyle='#473e3966';a.fillRect(i,j,sx,.9);a.fillRect(i,j,1,sy);
   a.fillStyle='#fffdd837';a.fillRect(i+1,j+1,1,sy)
  }
  for(let i=0;i<640;i++){
   let u=r(i+724)*192,v=r(i+2725)*192;
   a.fillStyle=i%2?'#54433217':'#f9e7bc23';a.beginPath();a.ellipse(u,v,r(i+388)*(i<50?22:3),r(i+368)*(i<50?11:2),r(i)*6,0,7);a.fill()
  }
  for(let i=0;i<n*2+1;i++){
   let x=r(1500+i)*185,y=r(1600+i)*172;a.beginPath();a.moveTo(x,y);
   for(let j=0;j<9;j++){x+=r(i*11+j+150)*11-6;y+=r(i*18+j+25)*6;a.lineTo(x,y)}
   a.lineWidth=1.28;a.strokeStyle='#3d292d91';a.stroke()
  }
  coppi.set(key,g.createPattern(a.canvas,'repeat'))
 }
 g.fillStyle=coppi.get(key);g.fillRect(x,y,w,h);
 g.fillStyle='#2e282d48';g.fillRect(x,y,w,.48*s);g.fillRect(x,y,.41*s,h);
 if(party){g.fillStyle='#fff3c632';g.fillRect(x,y,w,h)}
 if(!party&&hash(id+71)<.38){
  g.fillStyle='#3b354044';g.fillRect(x+w*.16,y+h*.19,Math.min(w*.42,s*1.7),h*.57);
  g.fillStyle='#f6edd235';g.fillRect(x+w*.19,y+h*.21,.12*s,h*.52)
 }
}
// Verwitterung an ausgewählten Parzellen, ohne Aussage über reale Gebäudeschäden.
function weather(g,s,id,x,y,w,h,tiles){
 const r=k=>hash(id*5+k);
 if(r(822)>.069||w<2*s||h<2*s)return;
 g.save();g.translate(x+w*.49,y+h*.58);g.scale(Math.min(w*.26,2.1*s),Math.min(h*.29,2.6*s));
 g.beginPath();for(let j=0;j<25;j++){let t=j*6.283/25,l=.52+.57*r(j+2);g.lineTo(l*Math.cos(t),l*Math.sin(t))}g.closePath();
 g.fillStyle=tiles?'#2f2224':'#564d42';g.fill();g.lineWidth=.1;g.strokeStyle='#7b5d46';g.stroke();
 for(let i=-1;i<=1;i++){g.fillStyle='#946039';g.fillRect(i*.53-.06,-.88,.12,1.81);g.fillStyle='#c39870';g.fillRect(i*.53-.08,-.8,.035,1.7)}
 for(let i=0;i<25;i++){
  let t=i*2.39,l=.7+r(i*12)*.35;
  g.fillStyle=['#525744','#b37355','#dac395','#7a733f','#84634b'][i%5];
  g.fillRect(l*Math.cos(t),l*Math.sin(t),.11+r(i)*.15,.12+r(67+i)*.12)
 }
 g.restore()
}
let pendingTile=false;
function warm(ox,oy,w,h,km){
 if(pendingTile)return;
 const x=ox+.94*R.vx,y=oy+.94*R.vy;
 let next=null,best=Infinity;
 for(let i=Math.floor((x-8)/km);i<=Math.floor((x+w+8)/km);i++){
  for(let j=Math.floor((y-8)/km);j<=Math.floor((y+h+8)/km);j++){
   if(kacheln.has(i+','+j))continue;
   const d=((i+.5)*km-x-w/2)**2+((j+.5)*km-y-h/2)**2;
   if(d<best){best=d;next=[i,j]}
  }
 }
 if(!next)return;
 const go=idle=>{pendingTile=false;if(game.screen==='run'&&km===kachelM()&&(!idle||idle.timeRemaining()>4))kachelSofort(...next)};
 pendingTile=true;if(window.requestIdleCallback)requestIdleCallback(go);else setTimeout(go,1)
}
let lightPool,screenTint;
function lightPass(ox,oy,z,projectY=null){
 const dusk=game.free?0:clamp((game.done-2)*.24,0,1);
 const W=cv.width,H=cv.height;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 if(!screenTint||screenTint.w!==W||screenTint.h!==H||screenTint.d!==dusk){
  const sun=ctx.createLinearGradient(0,0,W*.68,H);
  sun.addColorStop(0,'rgba(255,185,69,'+(.105+dusk*.10)+')');
  sun.addColorStop(.51,'rgba(235,124,39,'+(.024+dusk*.04)+')');
  sun.addColorStop(1,'rgba(47,32,89,'+(.086+dusk*.32)+')');
  screenTint={w:W,h:H,d:dusk,sun}
 }
 ctx.fillStyle=screenTint.sun;ctx.fillRect(0,0,W,H);
 if(dusk>.05){
  ctx.fillStyle='rgba(15,26,63,'+(dusk*.56)+')';ctx.fillRect(0,0,W,H);
  ctx.setTransform(z,0,0,z,-ox*z,-oy*z);
  ctx.globalCompositeOperation='lighter';
  if(!lightPool){
   const g=buf(168),f=g.createRadialGradient(84,84,0,84,84,84);
   f.addColorStop(0,'#ffec9bef');f.addColorStop(.13,'#ffb74fa0');
   f.addColorStop(.46,'#ff983e50');f.addColorStop(.78,'#e4783015');f.addColorStop(1,'#da621000');
   g.fillStyle=f;g.fillRect(0,0,168,168);lightPool=g.canvas
  }
  const py=projectY||((_,y)=>y);
  function glow(x,y,r,amount){
   if(x<ox-r||x>ox+W/z+r||y<oy-r||y>oy+H/z+r)return;
   ctx.globalAlpha=dusk*amount;ctx.drawImage(lightPool,x-r,y-r,r*2,r*2)
  }
  if(projectY)hillside.illuminate(glow);
  for(const q of places)if(q.front&&q.front.x>=ox-5&&q.front.x<=ox+W/z+5){
   const {x,y}=q.front;glow(x,py(x,y,q.front.signH??2.4),3.7,.48)
  }
  for(const q of VITA.roofs)if(q[0]>ox-4&&q[0]<ox+W/z+4)
   glow(q[0],projectY?hillside.terraceY(q[0],q[1],q[4],q[5]):q[1],3.7,.72);
  for(const q of VITA.spots)if(q[0]>ox-4&&q[0]<ox+W/z+4)glow(q[0],py(q[0],q[1]),3.4,.62);
  function beam(a){
   if(a.x<ox-11||a.x>ox+W/z+11)return;
   const h=py(a.x,a.y);
   if(h<oy-11||h>oy+H/z+11)return;
   ctx.save();ctx.translate(a.x,h);ctx.rotate(a.kurs+(a.delta||0));ctx.translate(a.typ==='auto'?1.86:1,0);ctx.globalAlpha=dusk*(a===R?.91:.58);
   const f=ctx.createRadialGradient(0,0,.01,0,0,9);
   f.addColorStop(0,'#fff6b8bf');f.addColorStop(.26,'#ffe1a76b');f.addColorStop(1,'#ffca5700');
   ctx.fillStyle=f;ctx.beginPath();ctx.moveTo(-.12,-.27);ctx.lineTo(9,-3.9);ctx.lineTo(9,3.9);ctx.lineTo(-.12,.27);ctx.fill();ctx.restore()
  }
  for(const a of autos)beam(a);for(const a of game.cops)beam(a);beam(R)
 }
 ctx.restore()
}
// Sonnengebleichte Ziegel, Firstkappen und kleine gemauerte Schornsteine.
function ageRoof(g,s,hid,x,y,w,h,ym){
 const v=hash(hid+24),shadow=g.createLinearGradient(x,y,x+w,y+h);
 shadow.addColorStop(0,'#ffda8e42');shadow.addColorStop(.53,'#e8945c15');shadow.addColorStop(1,'#36172b46');g.fillStyle=shadow;g.fillRect(x,y,w,h);
 if(v>.55&&w>3.6*s&&h>4*s){
  const u=x+w*.33,t=ym-h*.22;
  g.fillStyle='#2c191891';g.fillRect(u+.48*s,t+.65*s,.81*s,.81*s);
  g.fillStyle='#5b4035';g.fillRect(u,t,.8*s,.89*s);
  g.fillStyle='#f8cb8f';g.fillRect(u-.07*s,t-.08*s,.8*s,.72*s);
  g.fillStyle='#4b3533';g.fillRect(u+.1*s,t+.07*s,.48*s,.4*s)
 }
}

// Fahrbare Zellen aus der bestehenden Flutprüfung. Ziele auf die nächste erreichbare Stelle projizieren.
// Wegweiser und Polizeimotorroller teilen sich die gleiche Maske, einschließlich Gassenparkern.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const game={screen:'home',done:0,grip:0,extra:0,assist:true,cops:[],particles:[],guide:[],perk:null,free:false};
let aheadFlow=null,edges=[],queue,flow,policeFlow,places=[],shops=[],focus=null;
function cellPoint(i){const {nx,x0,y0,z}=fahrG;return {x:x0+(i%nx+.5)*z,y:y0+(Math.floor(i/nx)+.5)*z,i}}
function closest(x,y,max=40){
 const {nx,ny,x0,y0,z,ok}=fahrG, X=Math.floor((x-x0)/z),Y=Math.floor((y-y0)/z);
 let best=-1,dd=Infinity;
 function look(a,b){if(a<0||b<0||a>=nx||b>=ny||!ok[b*nx+a])return;let d=(a-X)**2+(b-Y)**2;if(d<dd){best=b*nx+a;dd=d}}
 for(let r=0;r<=max/z && r*r<=dd;r++){
  for(let j=-r;j<=r;j++){look(X+j,Y-r);look(X+j,Y+r);if(Math.abs(j)<r){look(X-r,Y+j);look(X+r,Y+j)}}}
 return best;
}
function flood(goal,f,limit=3900){
 const used=f.used??=new Int32Array(queue.length);
 for(let i=0;i<f.count;i++)f[used[i]]=0;
 f.count=0;if(goal<0)return;used[f.count++]=goal;f[goal]=1;
 const ok=fahrG.ok;
 for(let a=0;a<f.count;a++){
  let i=used[a],n=f[i]+1;if(n>limit)break;
  for(let k=0;k<8;k++){let j=i+edges[k];if(ok[j]&&!f[j]){f[j]=n;used[f.count++]=j}}
 }
}
function nextCell(i,f,prev=0){
 if(f[i]<=1)return i;
 let best=i,d=-99;
 for(let k=0;k<8;k++){let step=edges[k],j=i+step;if(f[j]!==f[i]-1)continue;
 let v=step===prev?5:k<4?2:1;
 // Straßenmitte bevorzugen
 for(let l=0;l<4;l++)if(f[j+edges[l]*2])v+=1.2;
 if(game.cops.length>1)for(let car of game.cops)if(car.i===j&&f[i]>6)v-=8;
 if(v>d){d=v;best=j}}
 return best;
}
function makePoint(name,x,y,type){let i=closest(x,y);if(i<0)return null;return placeOnAxis({...cellPoint(i),name,type,baseX:x,baseY:y})}
// Öffentliche Ortsliste, TOWN. Namen laut übergebener Ortsliste. Spielangebote und Rollen sind ausgedacht.
const venues=[
 // Name, x, y, Typ, Mitnahme, Effekt
 ["Caffetteria Navarro",1519.4,844.5,'Bar','Espresso',0],
 ["Caffè dell'Arpa",1408.3,980.2,'Bar','Caffè doppio',0],
 ["Cafè de l'Avenida",1519.5,532.9,'Bar','Mandorla',5],
 ["Re Umberto",1175,1200.2,'Bar','Limonata',1],
 ["Silva dei Cappuccini",1183.4,667.9,'Bar','Espresso',0],
 ["Ideal Bar",938.2,980.8,'Bar','Aranciata',2],
 ["Bar Palma",1126.4,656.8,'Bar','Caffè freddo',5],
 ["Bar Peccati di Gola",946.9,725.2,'Bar','Granita',4],
 ["Pizzeria Desiderio",1187.7,1192.2,'Pizzeria','Pizza',2],
 ["L'Enoteca del Re",1197.4,1182.2,'Ristorante','Arancini',4],
 ["LA' Enobanco",1316.5,980.2,'Ristorante','Pasta al forno',3],
 ["Sol e Sale – Cantina Social",1322.7,1006.8,'Osteria','Caponata',1],
 ["Lu Saracinu",1621,729.3,'Ristorante','Arancini',2],
 ["Street Food G. Serafino",904.4,1180,'Street Food','Arancini',3],
 ["Rusty Pollo",1094.1,787.1,'Rosticceria','Pollo',4],
 ["Caffè Beccadelli",1310.3,1072.3,'Café','Espresso',0],
 ["Bar Corso",1275.9,1104.5,'Bar','Caffè freddo',5],
 ["Pasticceria Enrico Pendola",1378.3,1094.5,'Pasticceria','Cassata',4],
 ["Pasticceria Gulotta & Giudice",972.9,1390.6,'Pasticceria','Brioche',3],
 ["Gelateria Dolce Risveglio",988.8,1424.6,'Gelateria','Granita',1],
 ["G. Perniciaro – Granite",1711.9,719.1,'Pasticceria','Cannoli',5],
 ["Il Boss G. Perniciaro",1057.1,1238.8,'Pasticceria','Cassata',2],
 ["Panificio Libasci",1542.4,524,'Panificio','Pane nero',4],
 ["Panificio Butera",894.7,1120,'Panificio','Pane',1],
 ["Panificio San Giorgio",1375.4,624.9,'Panificio','Sfincione',2],
 ["L'Antico Forno",1322.3,630.5,'Panificio','Pane',3],
 ["Stop & Shop",1641.3,522.9,'Alimentari',tr("Orangen","Oranges","Arance"),1],
 ["Despar",870,1390.8,'Alimentari',tr("Oliven","Olives","Olive"),5],
 ["Frutta e Verdura del Borgo",893.6,1142.2,'Alimentari',tr("Zitronen","Lemons","Limoni"),2],
 ["L'Oasi della Frutta",1226.5,1153.3,'Alimentari',tr("Orangen","Oranges","Arance"),5],
 ["Un Mare di Sapori",918.5,913.6,'Pescheria','Sarde',4],
 ["Delizie del Borgo",1079.3,750.7,'Alimentari',tr("Pistazien","Pistachios","Pistacchi"),3],
 ["Antiche Tradizioni",1285.6,618.4,'Macelleria','Salame',2],
 ["Macelleria Stabile",997.9,1396.8,'Macelleria','Salsiccia',4],
 ["Uliveti del Sole",1096.8,687.2,tr("Ölladen","Oil shop","Oleoteca"),tr("Olivenöl","Olive oil","Olio d’oliva"),1],
 ["Baronessa del Belice",932.6,864.8,tr("Obsthandel","Fruit supplier","Ortofrutta"),tr("Kaktusfeigen","Prickly pears","Fichi d’India"),3],
 ["Farmacia Miceli",1216.8,1128.9,tr("Apotheke","Pharmacy","Farmacia"),tr("Pflaster","Plasters","Cerotti"),4],
 ["Farmacia Ferrara",1304.2,1077.9,tr("Apotheke","Pharmacy","Farmacia"),tr("Verband","Bandage","Benda"),4],
 ["Farmacia Palminteri",1391.5,966.9,tr("Apotheke","Pharmacy","Farmacia"),tr("Pflaster","Plasters","Cerotti"),4],
 ["Coiffeur Tonino",1269.7,957.4,'Barbiere',tr("Kamm","Comb","Pettine"),5],
 ["New Hair Style",919.7,1235.5,'Barbiere',tr("Kamm","Comb","Pettine"),1],
 ["MXP Max Pendola Moda",1139.1,679.4,'Boutique',tr("Seidenschal","Silk scarf","Foulard di seta"),2],
 ["Il Cerchio",1402.3,700.3,'Boutique',tr("Jacke","Jacket","Giacca"),5],
 ["UNIQUE Abbigliamento",958.5,1382.5,'Boutique',tr("Handschuhe","Gloves","Guanti"),1],
 ["Ferramenta Gagliano",1079.1,695,tr("Werkzeugladen","Hardware","Ferramenta"),tr("Zange","Pliers","Pinze"),3],
 ["La.Col.Fer. Ferramenta",928.2,944.7,tr("Werkzeugladen","Hardware","Ferramenta"),tr("Werkzeug","Tools","Attrezzi"),1],
 ["Casa delle Arti – L. Maniscalco",1498.3,868.3,tr("Galerie","Gallery","Galleria"),tr("Kunstdruck","Art print","Stampa d’arte"),3],
 ["Nomad Art Collective",1564.5,970.2,tr("Galerie","Gallery","Galleria"),tr("Leinwand","Canvas","Tela"),2],
 ["Ceramiche Artistiche Safina",1717.4,708.6,tr("Keramik","Pottery","Ceramica"),tr("Keramikteller","Ceramic plate","Piatto in ceramica"),5],
 ["Esso",970.6,1372,tr("Tankstelle","Petrol station","Distributore"),tr("Motoröl","Engine oil","Olio motore"),0],
 // IDs 51–58 are reserved for garages, the post office and meeting points.
 // Centrogomme faces the Piazza Regione Siciliana junction on Viale Gramsci.
 ["Centrogomme di Torretta Giuseppe",1016.3,693.4,tr("Reifenservice","Tyre shop","Gommista"),tr("Reifenventile","Tyre valves","Valvole per pneumatici"),1,59],
 ["L'Autosalone",1298.2,633.6,tr("Autohaus","Car dealer","Autosalone"),tr("Autoschlüssel","Car keys","Chiavi dell’auto"),5,60]
];
const effects=[
 ['Sprint',tr("14 % mehr Tempo und 32 % mehr Antritt","14% more speed and 32% more acceleration","14% di velocità e 32% di accelerazione in più"),tr("27 % weniger Bremskraft","27% less braking power","27% di frenata in meno")],
 [tr("Kurvenhalt","Grip","Aderenza"),tr("Engere Kurven und 35 % mehr Bremskraft","Tighter turns and 35% more braking power","Curve più strette e 35% di frenata in più"),tr("17 % weniger Tempo","17% less speed","17% di velocità in meno")],
 [tr("Trinkgeld","Tip","Mancia"),tr("50 % mehr Geld für die nächste Lieferung","50% more cash for the next delivery","50% di guadagno in più alla prossima consegna"),tr("20 % weniger Antritt","20% less acceleration","20% di accelerazione in meno")],
 [tr("Doppelkasse","Double cash","Incasso doppio"),tr("Doppelter Wert jeder Münze","Every coin is worth double","Ogni moneta vale il doppio"),tr("Eine zusätzliche Streife","One extra patrol","Una pattuglia in più")],
 [tr("Erholung","Recovery","Recupero"),tr("Ein Leben zurück, höchstens fünf","Regain one life, up to five","Recuperi una vita, fino a cinque"),tr("10 % weniger Tempo","10% less speed","10% di velocità in meno")],
 [tr("Bergzug","Hill climb","Salita"),tr("22 % mehr Antritt, weniger Tempoverlust am Berg","22% more acceleration, less speed lost uphill","22% di accelerazione in più, perdi meno velocità in salita"),tr("15 % weniger Lenkeinschlag","15% less steering range","15% di sterzata in meno")]
];
function createVenues(){
 const results=[];
 venues.forEach(([name,x,y,kind,cargo,effect,storeId],index)=>{
  // ID 8 war ein doppelter Eintrag für Bar Corso. Bild- und Missions-IDs bleiben erhalten.
  const id=storeId??(index<8?index:index+1);
  let spot=makePoint(name,x,y,'job');
  if(!spot||dist(spot,{x,y})>26||snap(spot).d>3.5)return;
  const cat=id<9||id===16||id===17?0:id<23?1:2;
  const hue=id===59?'#70c7fd':id===60?'#ff9b8b':['#58e2ca','#ff9274','#c7adff'][cat];
  results.push({...spot,kind,cargo,cat,id,effect,hue})
 });
 return results
}
function deal(q){
 let n=q.effect;
 // Im freien Modus gelten nur fahrbare Effekte und echte Münzwerte.
 if(game.free)n=n===2?5:n===4?1:n;
 const [name,plus,minus]=effects[n];
 return {n,name,plus,minus:game.free&&n===3?tr("15 % weniger Lenkeinschlag","15% less steering range","15% di sterzata in meno"):minus}
}
function payout(n){return game.perk===2?Math.round(n*1.5):n}
function shopRoute(q){
 game.detour={...q,type:'stop'};game.stopTime=0;
 navigateTo(game.detour);cont();note(tr("Vor ","Stop at ","Fermati davanti a ")+q.name+tr(" anhalten"," "," "),2.4)
}
function stopAt(q){
 if(!q||dist(R,q)>7||Math.abs(R.v)>1.65)return;
 const chosen=game.detour?.type==='stop'&&q.id===game.detour.id;
 const exit=()=>{
  if(chosen){game.detour=null;navigateTo(game.target)}
  game.stopTime=0;if(!game.free&&!game.target&&!game.detour)contracts();else cont()
 };
 R.v=R.vx=R.vy=0;
 const {n,name,plus,minus}=deal(q);
 const used=game.perk!==null&&!game.free,full=n===4&&game.lives>=5;
 const detail=used?tr("Dein aktueller Effekt gilt noch bis zur Abgabe.","Your current effect lasts until delivery.","L’effetto attuale dura fino alla consegna."):full?tr("Du hast schon fünf Leben.","You already have five lives.","Hai già cinque vite."):game.free?tr("In der freien Fahrt kannst du den Effekt beim nächsten Stopp wechseln.","On a free ride you can switch effects at the next stop.","Nel giro libero puoi cambiare effetto alla prossima sosta."):tr("Gilt bis zur nächsten Lieferung. Ein Stopp pro Lieferung ist kostenlos.","Lasts until the next delivery. One free stop per delivery.","Dura fino alla prossima consegna. Una sosta gratuita per consegna.");
 modal(q.name,tr("<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustration von ","<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustration of ","<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustrazione di ")+q.name+'"></canvas><div class="deal" style="--shop:'+q.hue+'"><small>'+q.kind+' · '+q.cargo+'</small><h3>'+name+'</h3><div>+ '+plus+'</div><div>− '+minus+'</div></div><p><small>'+detail+'</small></p>',exit);
 ladenPoster($('lokalkunst'),q);
 if(!used&&!full)button(tr("Annehmen","Accept","Accetta"),()=>{
   game.perk=n;if(n===4)game.lives++;
   exit();jingle('pickup');if(game.screen==='run')note(name+tr(" aktiv"," active"," attivo"),2)
 },'primary');
 if(game.free&&game.perk!==null)button(tr("Effekt ablegen","Remove effect","Rimuovi effetto"),()=>{game.perk=null;exit()},'choice');
 button(tr("Weiterfahren","Resume","Riprendi"),exit,'light')
}
function browseVenues(filter=-1,done=false,meters=distancesFrom(R,places)){
 const leave=done?()=>contracts(true):city;
 function depart(){
   if(done){Object.assign(game,{target:null,job:null,pickup:false,detour:null,risk:false});navigateTo(null)}
 }
 modal(tr("Lokale & Läden","Food & shops","Locali e negozi"),tr("<p class=\"hint\">Nach Fahrstrecke sortiert. Am gewählten Ziel hältst du automatisch.</p><div id=\"shopcats\"></div><div id=\"shopslist\"></div>","<p class=\"hint\">Sorted by route length. You stop automatically at your destination.</p><div id=\"shopcats\"></div><div id=\"shopslist\"></div>","<p class=\"hint\">In ordine di distanza su strada. Ti fermerai automaticamente a destinazione.</p><div id=\"shopcats\"></div><div id=\"shopslist\"></div>"),leave);
 const tabs=$('shopcats'),list=$('shopslist');
 [tr("Alle","All","Tutti"),tr("Bars & Cafés","Bars & cafés","Bar e caffè"),tr("Essen","Food","Cibo"),tr("Läden","Shops","Negozi")].forEach((label,i)=>{
   let tab=document.createElement('button');tab.textContent=label;
   tab.setAttribute('aria-pressed',String(filter===i-1));tab.onclick=()=>browseVenues(i-1,done,meters);tabs.append(tab)
 });
 for(let q of places.filter(q=>filter<0||filter===q.cat).sort((a,b)=>meters.get(a)-meters.get(b))){
   const {name,plus,minus}=deal(q),at=dist(q,R)<6.8&&Math.abs(R.v)<1.55;
   let b=document.createElement('button');b.className='choice market';b.style.setProperty('--shop',q.hue);
   b.innerHTML='<span>'+q.name+'<small>'+q.kind+' · '+name+'</small></span><b>'+(at?tr("Einkehren","Visit","Entra"):meters.get(q)+' m')+'</b>';
   b.onclick=()=>{
    if(at){depart();stopAt(q);return}
    const m=meters.get(q);
    const back=()=>browseVenues(filter,done,meters);
    modal(q.name,tr("<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustration von ","<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustration of ","<canvas class=\"lokalkunst\" id=\"lokalkunst\" role=\"img\" aria-label=\"Illustrazione di ")+q.name+'"></canvas><div class="deal" style="--shop:'+q.hue+'"><small>'+q.kind+' · '+q.cargo+'</small><h3>'+name+'</h3><div>+ '+plus+'</div><div>− '+minus+'</div></div><p><small>'+(game.perk!==null&&!game.free?tr("Erst nach der nächsten Lieferung wieder verfügbar.","Available again after your next delivery.","Di nuovo disponibile dopo la prossima consegna."):done?tr("Nach dem Halt wählst du den nächsten Auftrag.","Choose your next delivery after this stop.","Dopo la sosta scegli il prossimo incarico."):game.detour?tr("Dieses Ziel ersetzt deinen Umweg.","This stop replaces your detour.","Questa tappa sostituisce la deviazione."):game.job?tr("Dein Auftrag bleibt erhalten.","You keep your current job.","Mantieni l’incarico in corso."):tr("Du hältst automatisch an.","You stop automatically.","Ti fermerai automaticamente."))+'</small></p>',back);
    ladenPoster($('lokalkunst'),q);
    button(tr("Route starten · ","Start route · ","Avvia percorso · ")+m+' m',()=>{depart();shopRoute(q)},'primary',game.perk!==null&&!game.free);
    button(tr("Zurück","Back","Indietro"),back,'choice')
   };list.append(b)
 }
}
function nearestStop(){
 if(game.detour?.type==='stop'&&dist(R,game.detour)<7)return game.detour;
 let near=6.9,o;
 for(let q of places){let d=dist(q,R);if(d<near&&arrived(q,6.9)){near=d;o=q}}
 return o
}
function shopUI(){
 const active=$('active'),button=$('stop'),perk=game.perk;
 active.textContent=perk==null||game.race?'':effects[perk][0]+tr(" aktiv"," active"," attivo");
 const crew=game.club&&!game.race&&dist(R,game.club)<10;
 const q=crew?game.club:nearestStop();
 button.hidden=!!game.race||!q||Math.abs(R.v)>1.55||(!crew&&perk!=null&&!game.free);
 if(!button.hidden){
  const key=crew?'crew':q.id;
  if(button.stopKey!==key){
   button.stopKey=key;button.classList.toggle('pit',crew);
   button.innerHTML=crew?tr("<i class=\"flagline\"></i><span>Crew-Rennen<small>Giulia oder Totò</small></span>","<i class=\"flagline\"></i><span>Crew race<small>Giulia or Totò</small></span>","<i class=\"flagline\"></i><span>Gara della crew<small>Giulia o Totò</small></span>"):'<span>'+q.name+tr("<small>Eintreten</small></span>","<small>Enter</small></span>","<small>Entra</small></span>");
   button.style.borderColor=crew?'#ffbd42':q.hue
  }
  button.onclick=()=>{if(game.screen!=='run')return;if(crew)raceMenu();else stopAt(q)}
 }
}
function facade(q){
 if(q.name==='Caffetteria Navarro')return {...navarroFront};
 // Fassade auf der dem Haltepunkt zugewandten Seite. Nur die Zeichnung wird versetzt.
 let x=q.baseX,y=q.baseY,winner=Infinity,front=null;
 for(const i of ausGitter(gitterGeb,x-13,y-13,x+13,y+13)){
  const b=geb[i],p=b.p;
  for(let k=0;k<p.length;k+=2){
   const j=(k+2)%p.length,dx=p[j]-p[k],dy=p[j+1]-p[k+1],w=Math.hypot(dx,dy);
   if(w<1.6)continue;
   const [d,u,v]=abstandSeg(x,y,p[k],p[k+1],p[j],p[j+1]);
   const score=d+.96*Math.hypot(q.x-u,q.y-v);
   if(score>=winner||d>12||(u-q.x)*(x-q.x)+(v-q.y)*(y-q.y)<0)continue;
   let a=Math.atan2(dy,dx);
   if((q.y-v)*dx-(q.x-u)*dy<0)a+=Math.PI;
   if(punktInPoly(u-.72*Math.sin(a),v+.72*Math.cos(a),p))continue;
   const f=clamp(((u-p[k])*dx+(v-p[k+1])*dy)/(w*w),Math.min(.5,1.66/w),Math.max(.5,1-1.66/w));
   front={x:p[k]+f*dx,y:p[k+1]+f*dy,w:Math.min(3.9,w-.1),a};winner=score
  }
 }
 if(!front&&Math.hypot(q.x-x,q.y-y)>2.6&&!spiel.inGebRoh(x,y)){
  // Freistehende Markise am Ortslistenpunkt, z. B. auf der Piazza.
  front={x,y,w:2.9,a:Math.atan2(q.y-y,q.x-x)-Math.PI/2}
 }
 // A north-facing projecting sign appears at the leading edge of
 // the projected roof, not in the middle of the tiles.
 if(front&&(q.id===59||q.id===60)){
  const roof=roofAt(front.x+.18*Math.sin(front.a),front.y-.18*Math.cos(front.a));
  if(roof)front.signH=roof.eave-roof.baseZ+1.6
 }
 return front
}
const stallColors=['#067366','#c44224','#6b4093'];
// The two Gramsci shops have projecting hard signs rather than café shades.
// Use the same façade frame and height anchor in both projections.
const autoLabels=new Map();
function autoSign(q){
 const tyres=q.id===59,c=tyres?'#114778':'#8c202a';
 rect(-2.01,-.4,4.07,1.52,.055,'#2118218a');
 rect(-1.97,-.44,3.94,1.17,.055,'#282536','#191b25',.065);
 rect(-1.94,-.4,3.87,1.06,.04,'#f8edd0');
 rect(-1.92,.47,3.84,.17,.01,c);rect(-1.92,-.39,3.84,.07,0,'#fffef1');
 // Lettering is small in world space. Render in typographic units.
 let label=autoLabels.get(q.id);
 if(!label){
  const g=buf(360,72);
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
  g.font='italic 900 48px system-ui';g.fillText(tyres?'CENTROGOMME':"L'AUTOSALONE",180,38,348);
  label=g.canvas;autoLabels.set(q.id,label)
 }
 ctx.save();ctx.translate(0,.06);ctx.rotate(Math.PI);ctx.drawImage(label,-1.82,-.37,3.64,.74);ctx.restore();
 if(tyres){
  for(const x of [-1.5,1.5]){
   dot(x+.06,1.06,.356,'#1a162aa0');
   dot(x,.98,.343,'#15141c');dot(x,.98,.278,'#3e424b');
   dot(x,.98,.228,'#161822');dot(x,.98,.18,'#bac0c0');dot(x,.98,.126,'#242630');
   for(let i=0;i<5;i++){
    const a=2*Math.PI*i/5;dot(x+.116*Math.cos(a),.98+.116*Math.sin(a),.04,'#eee6cc')
   }
   dot(x,.98,.051,'#c7cace')
  }
 }else{
  for(const x of [-1.63,-.58,.58,1.63]){
   rect(x-.11,.63,.22,.12,.02,'#252131');rect(x-.082,.705,.164,.063,.01,'#ffe7a7')
  }
 }
}
function awning(q){
 if(q.name==='Panificio Libasci')return; // Grille and projecting bakery sign are modelled on the facade.
 const p=q.front;if(!p)return;
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.scale(p.w/3.6,1);
 if(q.id===59||q.id===60){autoSign(q);ctx.restore();return}
 rect(-1.78,-.31,3.8,1.59,.08,'#170f1c99');
 rect(-1.82,-.39,3.64,1.35,.055,'#251824','#2b1d1b',.09);
 for(let j=0;j<9;j++){
  const c=j%2?'#ffefcc':stallColors[q.cat],x=-1.79+.397*j;
  rect(x,-.34,.404,1.25,.04,c);dot(x+.2,.88,.2,c);
 }
 rect(-1.8,-.25,3.6,.12,0,'#fff9c785');rect(-1.8,.61,3.6,.12,0,'#28141c63');
 ctx.restore()
}
const glyphData=[
 'M-8-4H4V0Q4 6-2 6Q-8 6-8 0ZM4-3H6Q11-3 8 1Q7 3 4 3M-8 8H5M-4-7V-9M0-7V-9',
 'M-7-8V-2Q-4 3-1-2V-8M-4-8V8M5 8V-8Q1-5 2 0L5 1',
 'M-7-3H7L8 7H-8ZM-3 0V-5Q0-11 3-5V0',
 'M-7 6L1-2Q0-8 6-8L3-5L6-2L9-5Q9 1 4 1L-4 9Z',
 'M8 0A8 8 0 1 1-8 0A8 8 0 1 1 8 0ZM5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0ZM0-5V1L4 3M0 1L-4 3',
 'M-8 5V-1L-5-6H5L8-1V5ZM-8-1H8M-5 1V3M5 1V3M-6 5V8M6 5V8'
];
const signs=[];
function shopSigns(ox,oy,proj){
 const rx=(R.x-ox)*kam.z,ry=(R.y-oy)*kam.z;
 const visible=[];
 for(const q of places){
  const pt=proj&&proj(q.x,q.y,.55),sx=pt?pt.x:(q.x-ox)*kam.z,sy=pt?pt.y:(q.y-oy)*kam.z;
  if(sx< -300||sx>vw+300||sy< -310||sy>vh+310)continue;
  if(!proj)awning(q);
  const a=q.front||{x:q.baseX,y:q.baseY},surface=proj&&proj(a.x,a.y,a.signH??3.2);
  let x=surface?surface.x:(a.x-ox)*kam.z,y=surface?surface.y:(a.y-oy)*kam.z;
  if(q.name==='Caffetteria Navarro')x+=.59*kam.z;
  const priority=q.id===focus?.id,d=dist(q,R);
  if(proj&&(d>42||(!surface.visible&&!pt.visible&&d>8)))continue;
  if(d<9||priority){
   ctx.save();ctx.strokeStyle=q.hue;ctx.lineWidth=.16;ctx.setLineDash([.34,.19]);
   ctx.beginPath();ctx.arc(q.x,proj?hillside.planY(q.x,q.y):q.y,1.52,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  if(x<-10||x>vw+10||y<0||y>vh-35){
   if(sx<0||sx>vw||sy<40||sy>vh-30)continue;
   x=sx;y=sy
  }
  const auto=q.id===59||q.id===60;
  if(auto&&surface?.visible)y-=kam.z*1.14;
  visible.push({x,y,q,priority,d,auto})
 }
 if(!visible.length)return;
 visible.sort((a,b)=>Number(b.priority)-Number(a.priority)||a.d-b.d);
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 const placed=[...lastSigns,{x:rx,y:ry,w:72,h:75},{x:vw-58,y:85,w:126,h:174},{x:vw*.30,y:62,w:vw*.60,h:130}];
 // Keep shop labels clear of the arch, the cafe tables and their awning.
 if(Math.abs(R.x-sanGiorgio.x)<55&&Math.abs(R.y-sanGiorgio.y)<55){
   for(const [a,b,x,y] of [[1522.27,850,8,8.5],[1518.65,834.32,8.6,6.6]]){
    const t=proj&&proj(a,b);
    placed.push({x:t?t.x:(a-ox)*kam.z,y:t?t.y:(b-oy)*kam.z,w:x*kam.z,h:y*kam.z})
   }
 }
 const wide=vh<551&&vw>vh;
 placed.push({x:vw/2,y:vh-61,w:125,h:91},{x:vw-68,y:vh-81,w:137,h:151},{x:50,y:vh-78,w:110,h:100});
 if(!$('stop').hidden)placed.push({x:vw/2,y:vh-(wide?122:clamp(.21*vh,137,175)+56),w:Math.min(vw*(wide?.52:.94),312),h:66});
 ctx.font='800 13px system-ui';ctx.textAlign='left';ctx.lineCap=ctx.lineJoin='round';
 for(const {x,y,q,priority,d,auto} of visible){
  ctx.font='800 13px system-ui';const mid=priority?'#ffcb42':q.hue;
  const label=q.id===59?'Centrogomme Torretta':q.name;
  let w=Math.min(vw*.7,ctx.measureText(label).width+45),h=42,spot;
  const fits=(x,y)=>y>=h/2+6&&y<vh-(vh<480?48:118)&&!placed.some(p=>Math.abs(p.x-x)<(p.w+w)/2+4&&Math.abs(p.y-y)<(p.h+h)/2+3);
  for(let j=0;j<2&&!spot;j++){
   if(j===1){w=h=30}
   const offsets=auto?[[0,62],[0,-35],[-w*.54,-38],[w*.54,-38],[-w*.65,73],[w*.65,73],[0,107],[-w*.75,-90],[w*.75,-90]]:[[0,-37],[0,38],[0,-78],[w*.48,0],[-w*.48,0],[0,79]];
   if(q.name==='Caffetteria Navarro')offsets.push([0,-97],[0,116],[0,138],[0,156],[w*.55,111],[-w*.55,111]);
   for(const [dx,dy] of offsets){
    const u=clamp(x+dx,w/2+5,vw-w/2-5),v=y+dy;
    if(fits(u,v)){spot={x:u,y:v,w,h};break}
   }
  }
  if(!spot)continue;
  placed.push(spot);
  const X=spot.x-w/2,Y=spot.y-h/2,compact=h===30;
  if(Math.hypot(x-rx,y-ry)>29){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(spot.x,spot.y);ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.stroke();
   ctx.lineWidth=1.8;ctx.strokeStyle=mid;ctx.stroke();dot(x,y,5,ink);dot(x,y,3,mid)
  }
  rect(X,Y+3,w,h,8,'#180f22aa');rect(X,Y,w,h,8,'#18192af7',mid,1.7);
  const ii=X+(compact?15:17);
  dot(ii,spot.y,12,mid);ctx.save();ctx.translate(ii,spot.y);
  const glyph=q.id===59?4:q.id===60?5:q.cat;
  signs[glyph]??=new Path2D(glyphData[glyph]);ctx.strokeStyle='#19162a';ctx.lineWidth=1.8;ctx.stroke(signs[glyph]);ctx.restore();
  if(!compact){
   ctx.font='800 10px system-ui';ctx.fillStyle=mid;ctx.fillText(q.kind.toUpperCase(),X+35,Y+15,w-41);
   ctx.font='800 13px system-ui';ctx.fillStyle='#fff5db';ctx.fillText(label,X+35,Y+31,w-41)
  }
 }
 ctx.restore()
}
function network(){
 axes();
 const {nx,basis}=fahrG;
 edges=[1,-1,nx,-nx,nx+1,nx-1,1-nx,-nx-1];
 queue??=new Int32Array(spiel.fahrGitterZellen+5);
 flow??=new Uint16Array(basis.length);policeFlow??=new Uint16Array(basis.length);
 places=createVenues();for(let q of places)q.front=facade(q);
 game.club=Object.assign(makePoint('Delfino Crew',...D.start,'crew'),{x:D.start[0],y:D.start[1]});
 shops=D.orte.filter(o=>(o.t||o.typ)==='werkstatt').map(o=>makePoint(o.schild,...o.c,'garage')).filter(Boolean);
 game.sights=[makePoint('Terrazzo Belvedere',1779.8,683.8,'lookout'),makePoint('Largo San Michele',1451.5,847.7,'view'),makePoint('Piazza Duomo',1631,729,'cafe')].filter(Boolean);
 game.secret=makePoint(tr("Nachtservice","Night service","Servizio notturno"),...D.start,'secret');
 game.delivery=deliveryNetwork();
}
// Fahrweg entlang der unveränderten Straßenachsen, unabhängig vom Kollisionsraster.
let segments=[],junctions,track=[],cursor=0,rerouteAt=0,navAngle=null;
function axes(){
 const G=D.graph,ok=kantenVomStart(new Set(parker.filter(o=>o.gasse).map(o=>o.kante)));
 junctions=G.knoten.map(([x,y])=>({x,y,links:[]}));segments=[];
 G.kanten.forEach(({a,b,p},i)=>{
  if(!ok[i])return;
  let u=junctions[a];
  for(let k=2;k<p.length;k+=2){
   const v=k===p.length-2?junctions[b]:{x:p[k],y:p[k+1],links:[]},l=dist(u,v);
   if(k<p.length-2)junctions.push(v);
   u.links.push([v,l]);v.links.push([u,l]);if(l>.01)segments.push({u,v,l});
   u=v
  }
 })
 // Fußgängertreppe der Ortskarte und Fahrspur über die freie Platzfläche. Kein neuer Straßenabschnitt.
 let u=junctions.find(v=>v.links.length&&Math.hypot(v.x-1740.3,v.y-705.1)<.25);
 if(u)for(const [x,y] of [[1751.1,700.8],[1768.8,693.4],[1779.8,683.8]]){
  const v={x,y,links:[]},l=dist(u,v);
  u.links.push([v,l]);v.links.push([u,l]);junctions.push(v);segments.push({u,v,l});u=v
 }
}
function snap(q){
 let hit=null,best=Infinity;
 for(let e of segments){
  const {u,v}=e;
  if(q.x<Math.min(u.x,v.x)-best||q.x>Math.max(u.x,v.x)+best||q.y<Math.min(u.y,v.y)-best||q.y>Math.max(u.y,v.y)+best)continue;
  const [d,x,y]=abstandSeg(q.x,q.y,u.x,u.y,v.x,v.y);
  if(d<best){best=d;hit={x,y,d,e}}
 }
 return hit
}
// Ein Durchlauf liefert auch die Distanzen für die komplette Liste.
function roadSearch(a,b=null){
 for(let u of junctions){u.d=Infinity;u.prev=null}
 const open=new Set([a.e.u,a.e.v]);
 for(let u of open)u.d=dist(a,u);
 let cost=Infinity,end=null;
 while(open.size){
  let u;for(const v of open)if(!u||v.d<u.d)u=v;
  if(u.d>=cost)break;
  open.delete(u);
  if(b&&(u===b.e.u||u===b.e.v)){
   let d=u.d+dist(u,b);if(d<cost){end=u;cost=d}
  }
  for(const [v,l] of u.links)if(u.d+l<v.d){v.d=u.d+l;v.prev=u;open.add(v)}
 }
 return end
}
function distancesFrom(from,targets){
 const a=snap(from);roadSearch(a);
 const meters=new Map();
 for(const q of targets){
  const b=snap(q),{u,v}=b.e;
  const length=a.e===b.e?dist(a,b):Math.min(u.d+dist(u,b),v.d+dist(v,b));
  meters.set(q,Math.round(length))
 }
 return meters
}
function itinerary(from,to){
 const a=snap(from),b=snap(to);
 if(a.e===b.e)return [a,b];
 const end=roadSearch(a,b);
 let path=[b];for(let v=end;v;v=v.prev)path.push(v);
 path.push(a);return path.reverse()
}
function placeOnAxis(q){
 const p=snap(q),i=closest(p.x,p.y,1);
 if(i>=0&&dist(p,cellPoint(i))<.75&&!inParkerFlache(p.x,p.y,.55))Object.assign(q,{x:p.x,y:p.y,i});
 return q
}
// Preview significant changes in course. Angles are in map coordinates, so the
// icon on the street label and the exit on the map always point the same way.
let bends=[],routeProgress=0;
function findBends(points){
 const out=[];
 for(let i=1;i<points.length-1;i++){
  const p=points[i];let a=i-1,b=i+1;
  while(a>0&&p.s-points[a].s<4.2)a--;
  while(b<points.length-1&&points[b].s-p.s<4.2)b++;
  const prev=points[a],next=points[b];
  if(p.s<1.6||points.at(-1).s-p.s<5.4)continue;
  const entry=Math.atan2(p.y-prev.y,p.x-prev.x),exit=Math.atan2(next.y-p.y,next.x-p.x);
  const angle=Math.abs(wrap(exit-entry));
  if(angle<.67)continue;
  const last=out.at(-1);
  if(last&&p.s-last.s<6.2){
   if(last.angle>=angle-1e-5)continue;
   out.pop()
  }
  out.push({s:p.s,entry,exit,angle})
 }
 return out
}
function turnPreview(){
 const panel=$('bend'),distLabel=$('bendMeters');
 const bend=game.bend;
 panel.hidden=!bend;
 $('strasse').hidden=!bend&&!R.strasse;
 if(!bend)return;
 const m=Math.max(0,Math.round(bend.s-routeProgress));
 const changed=panel.segment!==bend;
 if(changed){
  // A single, north-up exit arrow stays readable even on hairpin turns.
  const x=Math.cos(bend.exit),y=Math.sin(bend.exit);
  const local=(u,v)=>[14+u*x-v*y,14+u*y+v*x];
  const tip=local(10,0);
  $('bendPath').setAttribute('d','M'+local(-10,0)+' L'+tip+' M'+local(2,-7)+' L'+tip+' L'+local(2,7));
  panel.segment=bend
 }
 const label=m>1?m+' m':tr('Jetzt','Now','Ora');
 if(changed||distLabel.textContent!==label){
  distLabel.textContent=label;
  const side=wrap(bend.exit-bend.entry)>0?tr('Rechts','Right','A destra'):tr('Links','Left','A sinistra');
  panel.setAttribute('aria-label',side+' · '+label)
 }
}
function navigateTo(q){
 gradePos=null;lastSigns=[];focus=q;game.guide=[];game.routeTime=0;track=[];cursor=0;navAngle=null;
 routeProgress=0;bends=[];game.bend=null;
 if(!q){game.meters=game.trip=0;return}
 const path=itinerary(R,q);let l=0;
 for(let i=1;i<path.length;i++){
  const u=path[i-1],v=path[i],d=dist(u,v),n=Math.ceil(d/1.5);
  for(let j=0;j<n;j++){
   const t=j/n;track.push({x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t,s:l+t*d})
  }
  l+=d
 }
 track.push({x:path.at(-1).x,y:path.at(-1).y,s:l});
 bends=findBends(track);
 rerouteAt=game.elapsed+.9;route();game.trip=game.meters
}
function route(){
 if(!focus)return;
 // Use a continuous position between samples. The guide itself stays on the
 // surveyed axis even while the rider changes lanes to pass a parked car.
 let best=Infinity,idx=cursor,progress=0;
 if(track.length===1){best=dist(R,track[0]);idx=0}
 for(let j=Math.max(cursor-12,0);j<Math.min(cursor+18,track.length-1);j++){
  const a=track[j],b=track[j+1];
  const [d,x,y]=abstandSeg(R.x,R.y,a.x,a.y,b.x,b.y);
  if(d<best){best=d;idx=j;progress=a.s+Math.hypot(x-a.x,y-a.y)}
 }
 if(best>4.5&&game.elapsed>=rerouteAt){
  rerouteAt=game.elapsed+.75;if(snap(R).d+1.6<best)return navigateTo(focus)
 }
 cursor=idx;routeProgress=progress;
 const t=Math.max(0,idx-1),end=track.at(-1);
 if(game.guide[0]!==track[t])game.guide=track.slice(t);
 const upcoming=bends.find(p=>p.s>=progress-.9);
 const range=game.bend===upcoming?46:42;
 game.bend=upcoming&&upcoming.s-progress<=range&&best<6?upcoming:null;
 game.meters=Math.round(end.s-progress+dist(end,focus)+Math.max(0,best-1));
 const look=clamp(3.9+Math.abs(R.v)*.33,4,9);
 let i=idx;
 while(i<track.length-1&&track[i].s<progress+look)i++;
 const a=track[idx],b=track[i];
 const angle=end.s-progress<1?Math.atan2(focus.y-R.y,focus.x-R.x):best>4?Math.atan2(b.y-R.y,b.x-R.x):Math.atan2(b.y-a.y,b.x-a.x);
 navAngle=navAngle===null?angle:navAngle+wrap(angle-navAngle)*.37
}
// The finer ground samples and the feathered mask share a packed grid.
function viaGround(x,y,original){
 if(x<1370||y<662||x>=1590||y>=834)return original??0;
 x=(x-1370)*.5;y=(y-662)*.5;
 const j=(x|0)+111*(y|0),u=x%1,v=y%1,a=survey.zLocal;
 const A=a[j],B=a[j+1],C=a[j+111],D=a[j+112];
 const w=(((A&255)*(1-u)+(B&255)*u)*(1-v)+((C&255)*(1-u)+(D&255)*u)*v)/255;
 if(original===undefined)return w;
 const z=300+(((A>>8)*(1-u)+(B>>8)*u)*(1-v)+((C>>8)*(1-u)+(D>>8)*u)*v)*.01;
 return original+(z-original)*w
}
quota.mix=viaGround;
function quota(x,y){
 const X=x,Y=y;
 x=clamp(x*.1,0,230.999);y=clamp(y*.1,0,165.999);
 const i=(x|0)+232*(y|0),u=x%1,v=y%1;
 return viaGround(X,Y,.1*((QUOTA[i]*(1-u)+QUOTA[i+1]*u)*(1-v)+(QUOTA[i+232]*(1-u)+QUOTA[i+233]*u)*v))
}
function climb(x,y,a){
 let u=Math.cos(a)*10,v=Math.sin(a)*10;
 return clamp((quota(x+u,y+v)-quota(x-u,y-v))*.05,-.26,.26)
}
function roadAim(){
 let best=99,aim=null;
 for(const i of ausGitter(gitterStr,R.x-5,R.y-5,R.x+5,R.y+5)){
 let t=str[i],p=t.p;if(!FAHR_KLASSEN.has(t.c))continue;
 for(let k=0;k<p.length-2;k+=2){
 const [d,x,y]=abstandSeg(R.x,R.y,...p.slice(k,k+4));
 if(d>t.b*.53)continue;
 let a=Math.atan2(p[k+3]-p[k+1],p[k+2]-p[k]),da=wrap(a-R.kurs);
 if(Math.abs(da)>Math.PI/2)da=wrap(da+Math.PI);
 if(Math.abs(da)>.27||d+Math.abs(da)*6>best)continue;
 best=d+Math.abs(da)*6;aim=da+clamp(((y-R.y)*Math.cos(R.kurs)-(x-R.x)*Math.sin(R.kurs))*.068,-.1,.1);
 }}
 return aim
}
function patrolTraffic(x,y,pad){
 for(const a of autos){
  const u=x-a.x,v=y-a.y;
  if(Math.abs(u)>3.5+pad||Math.abs(v)>3.5+pad)continue;
  if(Math.abs(u*a.c+v*a.s)<a.half+pad&&Math.abs(v*a.c-u*a.s)<a.side+pad)return true
 }
 return false
}
// Test contact on the street itself. The same rule applies to the player's shield.
function patrolContact(c){
 for(let f=.2;f<1;f+=.2){
  const x=c.x+f*(R.x-c.x),y=c.y+f*(R.y-c.y);
  if(spiel.inGebaeude(x,y)||inParkerFlache(x,y,0)||patrolTraffic(x,y,0))return false
 }
 return true
}
function patrolStep(c,field,retreat){
 const i=c.i,ok=fahrG.ok,nx=fahrG.nx;
 if(!field[i]||(!retreat&&field[i]===1))return i;
 let best=i,value=-Infinity;
 const suggested=retreat?i:nextCell(i,field,c.prev);
 for(let k=0;k<8;k++){
  const delta=edges[k],j=i+delta;
  if(!ok[j]||!field[j])continue;
  const gain=(field[i]-field[j])*(retreat?-1:1);
  if(gain<0||(!gain&&(retreat||delta===-c.prev)))continue;
  if(k>=4){
   const row=delta>0?nx:-nx;
   if(!ok[i+row]&&!ok[j-row])continue // Do not slip between two blocked corners.
  }
  const p=cellPoint(j);
  if(patrolTraffic(p.x,p.y,.49))continue;
  let merit=gain*12+(j===suggested?3:0)+(delta===c.prev?1:0);
  for(const other of game.cops){
   if(other===c||Math.abs(other.x-c.x)>4||Math.abs(other.y-c.y)>4)continue;
   const d=(p.x-other.x)**2+(p.y-other.y)**2;
   if((d<2.1||other.i===j)&&d<(c.x-other.x)**2+(c.y-other.y)**2){merit=-Infinity;break}
   if(d<6)merit-=6-d
  }
  if(merit>value){value=merit;best=j}
 }
 return best
}
function patrol(dt){
 const a=game;a.hunt-=dt;
 if(!a.cops.length&&a.elapsed<=a.spawnAt)return;
 if(a.hunt<=0){
  a.hunt=a.cops.length>1?.29:.37;
  const origin=closest(R.x,R.y,24);flood(origin,policeFlow,340);
  const num=Math.min(4,1+a.heat+(a.done>=2?1:0))+(a.perk===3?1:0);
  if(a.grace<1&&a.cops.length<num&&a.elapsed>a.spawnAt&&origin>=0){
   const target=a.cops.length%2===0?-1:1;
   let score=-Infinity,candidate=-1;
   for(const q of fahrG.frei){
    if(Math.abs(q.x-R.x)>90||Math.abs(q.y-R.y)>90||dist(q,R)<35)continue;
    const i=closest(q.x,q.y,2),d=policeFlow[i];
    if(!(d>64&&d<155))continue;
    const angle=Math.atan2(q.y-R.y,q.x-R.x),s=Math.cos(angle-R.kurs)*target*15-Math.abs(d-98)*.24;
    if(s<=score||a.cops.some(c=>dist(c,q)<20)||patrolTraffic(q.x,q.y,2.4))continue;
    score=s;candidate=i
   }
   if(candidate>=0){
    const c=cellPoint(candidate);
    c.kurs=Math.atan2(R.y-c.y,R.x-c.x);c.prev=0;c.lost=0;c.intercept=a.cops.length%2===1;
    a.cops.push(c);a.spawnAt=a.elapsed+4.8;
    note(tr("Streife in der Nähe!","Patrol nearby!","Pattuglia vicina!"),1.5)
   }
  }
  // Estimate the intercept distance in metres. The guide's samples get
  // closer together on bends, so counting samples predicts the wrong point.
  if(a.cops.some(c=>c.intercept)){
   aheadFlow??=new Uint16Array(fahrG.basis.length);
   let ahead=-1;
   if(focus&&track[cursor]&&dist(R,track[cursor])<5){
    const arc=track[cursor].s+clamp(Math.abs(R.v)*1.75,7,28);
    let next=cursor;
    while(next+1<track.length&&track[next].s<arc)next++;
    const p=track[next];
    if((p.x-R.x)*R.vx+(p.y-R.y)*R.vy>24)ahead=closest(p.x,p.y,4)
   }
   if(ahead<0)ahead=closest(R.x+1.8*R.vx,R.y+1.8*R.vy,8);
   flood(ahead>=0&&policeFlow[ahead]&&policeFlow[ahead]<87?ahead:origin,aheadFlow,390)
  }
 }
 for(const c of a.cops){
  const d=dist(R,c);
  if(!policeFlow[c.i]||d>100)c.lost+=dt;else c.lost=0;
  if(a.shield<=0&&a.grace<=0&&d<1.6&&patrolContact(c)){
   lose(tr("Von der Streife erwischt","Caught by a patrol","La pattuglia ti ha preso"));return
  }
  if(a.shield>0&&d<2.1&&patrolContact(c)){
   c.lost=20;earn(6);jingle('win');note(tr("Streife abgehängt · +6 €","Patrol lost · +6 €","Pattuglia seminata · +6 €"));continue
  }
  if(!c.to||dist(c,c.to)<.02){
   const i=c.i,field=c.intercept&&a.shield<=0&&d>9&&aheadFlow?.[i]>1?aheadFlow:policeFlow;
   const j=patrolStep(c,field,a.shield>0);
   if(i===j)continue;
   c.to=cellPoint(j);c.prev=j-i;c.i=j
  }
  const angle=Math.atan2(c.to.y-c.y,c.to.x-c.x);
  const speed=(c.intercept?7.4:6.7)+Math.min(3.9,a.done*.42+a.heat*.8)+clamp((d-16)/20,0,1.3);
  const step=Math.min(dist(c,c.to),dt*speed);
  c.kurs+=wrap(angle-c.kurs)*Math.min(1,dt*12);c.x+=Math.cos(angle)*step;c.y+=Math.sin(angle)*step
 }
 a.cops=a.cops.filter(c=>c.lost<3)
}

// Synthetisches Fahrgeräusch, Dopplereffekt und kurze gezupfte Intervalle.
let mix;
function newMix(){
 if(mix||!AC)return;
 const a=AC,m=a.createGain(),noise=a.createBuffer(1,a.sampleRate*3,a.sampleRate);
 m.connect(a.destination);m.gain.value=.78;
 const p=noise.getChannelData(0);for(let i=0;i<p.length;i++)p[i]=Math.random()*2-1;
 function channel(freq,type,kind){
 const o=kind?a.createOscillator():a.createBufferSource(),f=a.createBiquadFilter(),v=a.createGain(),pan=a.createStereoPanner?.();
 if(kind){o.type=kind;o.frequency.value=590}else{o.buffer=noise;o.loop=true}
 f.type=type;f.frequency.value=freq;v.gain.value=0;o.connect(f);f.connect(v);if(pan){v.connect(pan);pan.connect(m)}else v.connect(m);o.start();return {o,f,v:v.gain,pan}
 }
 mix={m,wind:channel(700,'lowpass'),road:channel(240,'bandpass'),dine:channel(670,'bandpass'),siren:channel(1550,'lowpass','triangle'),prev:0};
}
function mixSound(){
 if(!AC||game.screen!=='run'||!ton.an)return;newMix();
 musicTick();const t=AC.currentTime,v=Math.abs(R.v)/16.5;
 const set=(p,n,k=.08)=>p.setTargetAtTime(n,t,k);
 set(mix.wind.v,.1*v*v);set(mix.wind.f.frequency,420+v*1300);
 const stones=R.belag==='cobblestone'||R.belag==='paving_stones';
 set(mix.road.v,v*(stones?.145:.043)*(.85+.15*Math.sin(t*46)),.03);
 set(mix.road.f.frequency,(stones?290:125)+140*v);
 if(!mix.nextLife||t>mix.nextLife){
  mix.nextLife=t+.12;
  let r=17,pan=0;
  for(let p of VITA.spots){const dx=p[0]-R.x,dy=p[1]-R.y;if(Math.abs(dx)>r||Math.abs(dy)>r)continue;
   let d=Math.hypot(dx,dy);if(d<r){r=d;pan=dx/17}}
  let amount=(1-r/17)**2;
  set(mix.dine.v,amount*(.038+.011*Math.sin(t*7)+.008*Math.cos(t*13)),.13);
  set(mix.dine.f.frequency,544+72*Math.sin(t*4.8)+88*Math.cos(t*3));
  if(mix.dine.pan)set(mix.dine.pan.pan,pan);
  if(amount>.11&&t>(mix.clink||0)){
   mix.clink=t+2.8+Math.random()*4;const a=AC;
   for(let [hz,delay] of [[1690,0],[2630,0],[1750,.115]]){
    let u=t+delay,o=a.createOscillator(),v=a.createGain();o.frequency.value=hz;
    v.gain.setValueAtTime(.034*amount,u);v.gain.exponentialRampToValueAtTime(.0001,u+.26);
    o.connect(v);v.connect(mix.m);o.start(u);o.stop(u+.29)
   }
  }
 }
 let best=82,q;for(let c of game.cops){let d=dist(R,c);if(d<best){best=d;q=c}}
 set(mix.siren.v,q?.074*(1-best/82)**2:0);
 if(q){let sh=clamp((mix.prev-best)*17,-22,22);mix.prev=best;
 set(mix.siren.o.frequency,(t%1.14<.57?650:498)*(1+sh/344),.033);
 if(mix.siren.pan)set(mix.siren.pan.pan,clamp((q.x-R.x)/24,-.88,.88))}
}
function jingle(kind){
 if(!ton.an||!AC)return;newMix();
 let notes=({start:[293.66,440,587.33,698.46,880],win:[440,554.36,659.26,880,1108.72],pickup:[392,587,784],hit:[330,246,147],end:[587,554,440,392,330,293],shield:[587,880,1174]})[kind];
 notes.forEach((f,i)=>{
 for(let [det,k] of [[0,1],[5,.32],[1200,.17]]){
 let t=AC.currentTime+i*.088,o=AC.createOscillator(),v=AC.createGain(),filter=AC.createBiquadFilter();
 o.type='triangle';o.frequency.value=f;o.detune.value=det;filter.frequency.setValueAtTime(3400,t);filter.frequency.exponentialRampToValueAtTime(700,t+.35);
 v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(k*.13,t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+.56);
 o.connect(filter);filter.connect(v);v.connect(mix.m);o.start(t);o.stop(t+.6)
 }})
}
function soundState(){
 const on=ton.an&&game.screen==='run';
 if(on)tonStarten();
 if(AC){if(on)AC.resume().catch(()=>{});else AC.suspend().catch(()=>{})}
 $('audio').innerHTML=icon(ton.an?'audio':'mute');$('audio').setAttribute('aria-pressed',String(ton.an))
}
function soundToggle(){ton.an=!ton.an;soundState();save('sound',ton.an)}
// Eigene 6/8-Figur. Zwei leicht verstimmte, über Rückkopplung gedämpfte Saiten pro Ton.
let phraseTime=0,beat=0,plucks={};
function pluck(hz,time,vol,pan){
 const a=AC,key=hz.toFixed(2);
 if(!plucks[key]){
  let s=a.sampleRate,n=Math.round(s*.83),b=a.createBuffer(1,n,s),data=b.getChannelData(0);
  for(let f of [.997,1.003]){
   let L=Math.floor(s/(hz*f)-.5),k=s/(hz*f)-L-.5,l=new Float32Array(L+1);
   for(let j=0;j<l.length;j++)l[j]=(Math.random()*2-1)*.52;
   let last=0;
   for(let j=0;j<n;j++){
    let ix=j%l.length,raw=l[ix]*k+l[(j+1)%l.length]*(1-k);
    l[ix]=.49*(raw+last);last=raw;
    data[j]+=raw*Math.min(1,j/(.002*s))*Math.exp(-5*j/s)
   }
  }
  plucks[key]=b;
 }
 const o=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner?.();
 o.buffer=plucks[key];g.gain.value=vol;o.connect(g);
 if(p){p.pan.value=pan;g.connect(p);p.connect(mix.m)}else g.connect(mix.m);
 o.start(time)
}
function musicTick(){
 if(!game.music)return;
 if(phraseTime<AC.currentTime)phraseTime=AC.currentTime+.03;
 const chords=[[50,57,65,69],[46,53,62,65],[48,55,64,67],[45,52,61,64],[50,57,65,69],[43,50,58,65],[45,52,61,67],[50,57,65,69]];
 const mel=[77,76,74,69,72,74,77,0,81,79,77,76,74,0,72,73,74,0,77,81,84,82,81,77,76,0,79,77,76,73,74,0];
 while(phraseTime<AC.currentTime+.11){
 const bar=Math.floor(beat/12)%8,j=beat%12,ch=chords[bar],hz=n=>440*2**((n-69)/12);
 if(j%2===0)pluck(hz(ch[[0,2,1,3,1,2][j/2]]),phraseTime,j===0?.19:.115,-.34);
 if(j%3===0){let m=mel[bar*4+j/3];if(m&&Math.floor(beat/96)%2===0){pluck(hz(m),phraseTime,.095,.34);if(j===0)pluck(hz(m),phraseTime+.068,.048,.3)}}
 beat++;phraseTime+=game.cops.length?.105:.128;
 }
}

// Spielrunde und Ökonomie [A]
const load=(k,f)=>{try{return JSON.parse(localStorage.getItem('sr7.'+k))??f}catch{return f}};
function save(k,v){try{localStorage.setItem('sr7.'+k,JSON.stringify(v));return true}catch{return false}}
let replay=false,records=load('records',[]);ton.an=load('sound',true);game.assist=load('assist',true);game.autoFocus=load('autoFocus',true);window.motorinoPaint=clamp(Math.trunc(load('paint',0))||0,0,3);game.music=load('music',true);
const score=()=>game.total+game.done*20;
function note(msg,time=2){$('toast').textContent=msg;game.toast=time}
function earn(n){game.total+=n;geldSetzen(spiel.geld+n)}
function burst(m,c){
 for(let i=0;i<14;i++){let a=Math.random()*6.28,k=Math.random()*5+2;game.particles.push({x:m.x,y:m.y,vx:Math.cos(a)*k,vy:Math.sin(a)*k,life:1,c:i%3?c:'#ffefd4'})}
}
function collectCoin(m){
 game.total+=1;if(game.perk===3)earn(1);burst(m,gold);game.combo++;
 if(game.combo>=3){game.combo=0;game.shield=8;earn(3);note(tr("Schutz aktiv · Fang die Streifen!","Shield up · Catch the patrols!","Scudo attivo · Prendi le pattuglie!"));jingle('shield')}
 else if(!game.free)note((game.perk===3?'+2 €  ·  ':'+1 €  ·  ')+game.combo+tr("/3 für Schutz","/3 for shield","/3 per lo scudo"),1.45)
}
function resetInput(){
 eingabe.tasten.clear();eingabe.stickX=eingabe.stickY=0;eingabe.stickAn=false;cancelRev();
 $('stickzone').dispatchEvent(new Event('stopstick'))
}
function run(){
 resetInput();game.screen='run';tonMotor?.lautstaerke(ton.an?.68:0);$('shade').hidden=true;document.body.classList.remove('home');soundState();updateUI()
}
function launch(free){
 if(game.race)restoreDuel();
 if(!spiel.bereit)return;
 if(replay)neustart(new URLSearchParams(optionsQuery).get('seed')||undefined);
 // Position links are for exploring in free ride. A delivery round
 // and every subsequent round always begin at the Delfino meeting point.
 if(!free||replay||!spiel.posQuelle){rollerStart();spiel.posQuelle=null}
 replay=true;R.vorX=R.x;R.vorY=R.y;R.slope=climb(R.x,R.y,R.kurs);network();storeParking();
 recent=repeatable?[]:load('recent',[]);recentCargo=repeatable?[]:load('recentCargo',[]);
 deck=Math.floor(hash(spiel.seed)*4294967296)>>>0;
 game.pursuit=false;game.intensity=0;document.body.classList.remove('pursuit');$('chase').hidden=true;
 Object.assign(game,{ended:false,boost:0,cool:0,armed:false,perk:null,free,elapsed:0,lives:3,done:0,total:0,combo:0,chain:0,shield:0,grace:0,heat:0,grip:0,variator:0,extra:0,cops:[],particles:[],hit:false,impact:null,spawnAt:7,hunt:0,pickup:false,detour:null,secretUsed:false,shopLock:null,risk:false,target:null,job:null,intro:0});
 ton.variante='A';tonMotor?.variante('A');$('toast').textContent='';
 kam.x=R.x;kam.y=R.y;kam.z=zoomBasis()*ZOOM.stand;strasseTick=0;strasseAktualisieren();$('roadName').textContent=R.strasse;
 if(free)navigateTo(null);
 else{
 game.job=firstJob();game.pickup=true;game.target=game.job.from;navigateTo(game.target);layCoins(12);
 if(game.guide.length>1&&!spiel.posQuelle&&dist(R,game.club)<2){R.kurs=navAngle;R.slope=climb(R.x,R.y,R.kurs)}
 Object.assign(game,{row:null,submit:Scores.begin(VERSION),busy:false,sent:false,error:'',draft:load('player','')});
 }
 hillside?.reset();phraseTime=AC?AC.currentTime+.51:0;beat=0;run();jingle('start');note(free?tr("Freie Fahrt · Karte oben rechts","Free ride · Map at top right","Giro libero · Mappa in alto a destra"):game.job.name+' → '+game.job.to.name,3);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const fly=document.createElement('canvas');fly.width=vw;fly.height=vh;const g=fly.getContext('2d');g.fillStyle=ink;g.fillRect(0,0,vw,vh);
 const z=Math.min(vw/(kernBB[2]-kernBB[0]),vh/(kernBB[3]-kernBB[1]))*.91;
 const x=vw/2-(kernBB[0]+kernBB[2])/2*z,y=vh/2-(kernBB[1]+kernBB[3])/2*z;
 g.drawImage(miniBild,x,y,W*z,H*z);g.fillStyle=gold;g.beginPath();g.arc(x+R.x*z,y+R.y*z,6,0,7);g.fill();
 fly.style.cssText='position:fixed;inset:0;pointer-events:none;transform-origin:'+(x+R.x*z)+'px '+(y+R.y*z)+'px;z-index:10';document.body.appendChild(fly);
 if(fly.animate){let a=fly.animate([{transform:'scale(1)',opacity:1},{transform:'translate('+(vw/2-x-R.x*z)+'px,'+(vh/2-y-R.y*z)+'px) scale(9)',opacity:0}],{duration:880,easing:'ease-in',fill:'forwards'});a.onfinish=()=>fly.remove()}else fly.remove()
 }
}
function layCoins(gap){
 // Erreichbare Plätze in Fahrtrichtung. Eine neue Kette ersetzt nur die zusätzlichen Routenmünzen.
 muenzen.splice(60);let n=0,last=R;
 for(let k=4;k<game.guide.length-2&&n<28;k+=2){
 let q=game.guide[k];if(dist(q,last)<gap)continue;
 let b=3.25,found;
 for(let i=Math.floor((q.x-b)/8),end=Math.floor((q.x+b)/8);i<=end;i++){
  for(let j=Math.floor((q.y-b)/8),top=Math.floor((q.y+b)/8);j<=top;j++){
   const group=fahrG.coinBins.get(i*4096+j);if(!group)continue;
   for(const v of group){
    const d=dist(q,v);if(d<b){found=v;b=d}
   }
  }
 }
 if(found){last=found;if(!muenzen.some(m=>dist(m,found)<6))muenzen.push({...found,da:true,ph:++n,wert:1,tot:0,id:60+n})}
 }
}
function hillLimit(slope,tuning=0){
 const up=Math.max(0,slope-.012);
 return (VMAX_STRASSE+tuning)/(1+up*(1.68+up*3.4))+Math.min(2.4,Math.max(0,-slope)*11)
}
function lifeArt(){
 let left=game.lives,why=game.lastHit;
 return '<div class="loss" role="status"><svg viewBox="0 0 310 117" aria-hidden="true"><defs><linearGradient id="crimson" x2=".3" y2="1"><stop stop-color="#ff9764"/><stop offset=".45" stop-color="#ff4044"/><stop offset="1" stop-color="#a71249"/></linearGradient></defs>'+
 '<path fill="#f95348" d="M92 55L0 22L113 42L67 4L133 33L139 0L163 30L210 9L198 38L297 7L214 54L303 71L206 73L248 108L191 88L168 115L138 96L69 114L96 78L8 92Z" opacity=".38"/>'+
 '<g fill="#ffbc5d"><path d="M11 55L93 59L67 65Z M241 44L309 27L284 39Z M87 21L78 15L86 13Z M212 84L244 95L230 96Z M231 70L252 73L246 68Z"/></g>'+
 '<g stroke="#230f2d" stroke-width="4" stroke-linejoin="round"><g class="half1"><path fill="url(#crimson)" d="M154 26C126-6 89 19 102 53Q110 72 153 104L140 73L154 55L143 46Z"/><path d="M110 41Q110 21 128 25" stroke="#ffe0a6" stroke-linecap="round" fill="none"/></g>'+
 '<g class="half2"><path fill="url(#crimson)" d="M159 26C189-7 224 20 209 53Q200 73 159 103L149 74L163 53L152 44Z"/><path d="M179 22L187 22" stroke="#ffd99d" stroke-linecap="round"/></g></g></svg>'+
 '<strong>'+why+'</strong><div class="hp">'+icon('heart').repeat(left)+'<i>'+icon('heart').repeat(Math.max(0,Math.max(3,left+1)-left))+'</i></div>'+
 '<p>'+(left===1?tr("Noch ein Leben","One life left","Resta una vita"):left?left+tr(" Leben übrig"," lives left"," vite rimaste"):tr("Letztes Leben verloren","Last life lost","Hai perso l’ultima vita"))+'</p></div>'
}
function impactMessage(type){
 if(type==='wall')return tr("Frontal gegen die Wand","Head-on into a wall","Urto frontale contro un muro");
 if(type==='parked')return tr("Geparktes Auto gerammt","Hit a parked car","Urto contro un’auto in sosta");
 if(type==='car')return tr("Unfall mit einem Auto","Car crash","Scontro con un’auto");
 if(type==='scooter')return tr("Unfall mit einem Roller","Scooter crash","Scontro con un motorino");
 return tr("Passant angefahren","Hit a pedestrian","Hai urtato un pedone")
}
// Trace the short retreat rather than snapping across a building or a closed alley.
function restartAfterImpact({nx,ny}){
 const clear=(x,y,kurs)=>{
  if(!imKern(x,y)||onPortal(x,y,ROLLER_R+.01)||probeGeb(x,y,kurs)||inParkerFlache(x,y,ROLLER_R+.01))return false;
  for(const [a,b,c,d] of menschKoll)
   if(Math.abs(x-a)<5&&Math.abs(y-b)<5&&abstandSeg(x,y,a,b,c,d)[0]<ROLLER_R+.7)return false;
  for(const [a,b,,r] of VITA.spots)if(Math.hypot(x-a,y-b)<r+ROLLER_R-.1)return false;
  if(game.race&&Math.hypot(x-game.race.other.x,y-game.race.other.y)<1.05)return false;
  for(const a of autos){
   if(Math.abs(a.x-x)>4||Math.abs(a.y-y)>4)continue;
   if(a.typ==='roller'){if(Math.hypot(x-a.x,y-a.y)<1.05)return false}
   else{
    const [u,v]=rechteckPunkt({x:a.x,y:a.y,k:a.kurs},x,y,1.95,.85);
    if(Math.hypot(x-u,y-v)<ROLLER_R+.05)return false
   }
  }
  return true
 };
 const before=R.kurs,backward=before+Math.PI,outward=Math.atan2(ny,nx);
 let spot=null;
 for(const direction of [backward,outward]){
  for(let n=1;n<=7;n++){
   const x=R.x+Math.cos(direction)*n*.25,y=R.y+Math.sin(direction)*n*.25;
   if(!clear(x,y,before))break;
   if(!spot||n>spot.n)spot={x,y,n}
  }
  if(spot?.n===7)break
 }
 if(spot){R.x=spot.x;R.y=spot.y}
 // If the rider is facing a facade, try the nearest unobstructed tangent.
 const turns=[outward-Math.PI/2,outward+Math.PI/2].sort((a,b)=>Math.abs(wrap(a-before))-Math.abs(wrap(b-before)));
 for(const a of [before,...turns]){
  const dx=Math.cos(a),dy=Math.sin(a);
  if(clear(R.x,R.y,a)&&clear(R.x+dx,R.y+dy,a)&&clear(R.x+2*dx,R.y+2*dy,a)){
   R.kurs=a;break
  }
 }
 Object.assign(R,{vorX:R.x,vorY:R.y,v:0,vx:0,vy:0,delta:0,lenk:0,stickDiff:null,wendet:false,
  klemm:0,klemmA:null,klemmNx:0,klemmNy:0,kontaktAlter:9,inKontakt:false,braking:false,brakeGlow:0,slope:climb(R.x,R.y,R.kurs)});
 game.routeTime=0;strasseTick=0;strasseAktualisieren()
}
function lose(why,impact=null){
 if(game.grace>0||game.free||game.screen!=='run')return;
 if(game.boost>0){game.boost=0;game.cool=COOL_TIME}
 game.lives--;game.grace=5;game.shield=0;game.cops=[];game.spawnAt=game.elapsed+5;game.combo=0;game.heat=Math.max(0,game.heat-1);
 R.v=R.vx=R.vy=0;game.lastHit=why;game.hit=false;$('toast').textContent='';
 if(game.race)game.race.waiting.cops=[];
 if(game.lives&&impact)restartAfterImpact(impact);
 updateUI();jingle('hit');
 if(!game.lives){finish(tr("Keine Leben mehr","Out of lives","Vite esaurite"));return}
 modal(tr("Leben verloren","Life lost","Vita persa"),lifeArt());
 back=cont;button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary')
}
// Der Zielkreis prüft auch das zwischen zwei Schritten überstrichene Stück.
// Bei breiten Straßen zählt die gegenüberliegende Spur, bei engen Gassen trennt die Gebäudewand.
function arrived(q,r=5.35){
 const r2=r*r,dx=R.x-q.x,dy=R.y-q.y;
 if(Math.abs(dx)>r+2.6||Math.abs(dy)>r+2.6)return false;
 const x=R.vorX??R.x,y=R.vorY??R.y;
 const [d,u,v]=(R.x-x)**2+(R.y-y)**2<6.25?abstandSeg(q.x,q.y,x,y,R.x,R.y):[Math.sqrt(dx*dx+dy*dy),R.x,R.y];
 if(d*d>r2)return false;
 if(d<1.6)return true;
 for(let i=1;i<d/.65;i++){
  let a=.65*i/d;
  if(spiel.inGebaeude(u+(q.x-u)*a,v+(q.y-v)*a))return false
 }
 return true
}

function tickGame(dt){
 const a=game;if(a.screen!=='run')return;a.elapsed+=dt;boostTick(dt);
 if(a.toast>0&&(a.toast-=dt)<=0)$('toast').textContent='';
 for(let p of a.particles){p.life-=dt*1.9;p.x+=dt*p.vx;p.y+=dt*p.vy}
 if(a.particles.length)a.particles=a.particles.filter(p=>p.life>0);

 // Crashes take priority over a gate, delivery or patrol in this same step.
 // Five seconds of recovery pass only while riding, including during a duel.
 if(a.hit){
  const impact=a.impact;a.hit=false;a.impact=null;
  lose(impactMessage(impact?.type),impact);
  if(a.screen!=='run')return
 }
 a.grace=Math.max(0,a.grace-dt);
 if(a.race){raceStep(dt);return}
 a.shield-=dt;
 if(!a.free){
  patrol(dt);if(a.screen!=='run')return;
 }
 if(focus&&(a.routeTime-=dt)<=0){route();a.routeTime=.07}
 if(a.shopLock&&dist(R,a.shopLock)>12)a.shopLock=null;
 if(a.detour?.type==='crew'&&arrived(focus,6.5)){
  a.detour=null;navigateTo(game.target);raceMenu();return
 }
 if(a.detour?.type==='stop'){
   if(arrived(focus,6.6)){
     // Für gezielt gewählte Stopps bremst der Roller. Kein Timing-Fenster.
     R.v=R.vx=R.vy=0;stopAt(focus)
   }
   return
 }
 if(focus&&arrived(focus)){
 if(a.free&&['view','cafe','lookout'].includes(focus.type)){
  const here=focus;a.detour=null;navigateTo(null);
  if(here.type==='lookout'){
   R.v=R.vx=R.vy=0;
   modal('Terrazzo Belvedere',tr("<canvas id=\"vista\" role=\"img\" aria-label=\"Die Roller-Gang am Terrazzo Belvedere\"></canvas><p>Nino, Giulia und Totò · Terrazzo Belvedere</p>","<canvas id=\"vista\" role=\"img\" aria-label=\"The scooter crew at Terrazzo Belvedere\"></canvas><p>Nino, Giulia and Totò · Terrazzo Belvedere</p>","<canvas id=\"vista\" role=\"img\" aria-label=\"La crew al Terrazzo Belvedere\"></canvas><p>Nino, Giulia e Totò · Terrazzo Belvedere</p>"),cont);
   gangPoster($('vista'),615,440,2,true);button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary')
  }else if(here.type==='view'){
   R.v=R.vx=R.vy=0;
   modal('Largo San Michele',tr("<canvas id=\"vista\" role=\"img\" aria-label=\"Blick auf San Michele und den Palazzo Panitteri\"></canvas><p>San Michele und Palazzo Panitteri · ","<canvas id=\"vista\" role=\"img\" aria-label=\"View of San Michele and Palazzo Panitteri\"></canvas><p>San Michele and Palazzo Panitteri · ","<canvas id=\"vista\" role=\"img\" aria-label=\"Vista su San Michele e Palazzo Panitteri\"></canvas><p>San Michele e Palazzo Panitteri · ")+Math.round(quota(here.x,here.y))+' m</p>',cont);
   poster($('vista'));button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary')
  }else note('Piazza Duomo · Buon appetito!',3);
  return
 }
 if(a.detour){a.shopLock=focus;garage(focus);return}
 if(a.pickup){a.pickup=false;a.target=a.job.to;navigateTo(a.target);layCoins(26);jingle('pickup');note(a.job.name+tr(" abgeholt"," picked up"," ritirato")+" → "+a.target.name,2.7);if(a.risk){a.heat=Math.min(3,a.heat+1);a.spawnAt=a.elapsed+1}}
 else{
  const bonus=((a.done+1)%3===0||a.risk&&a.heat>=2)&&a.lives<5;
  if(focus.id===51||focus.id===52)a.shopLock=shops.find(q=>q.name===focus.name);
  if(bonus)a.lives++;let paid=payout(a.job.reward);earn(paid);a.done++;a.perk=null;R.v=R.vx=R.vy=0;
  $('toast').textContent='';a.result='+'+paid+' €'+(bonus?tr(" · +1 Leben"," · +1 life"," · +1 vita"):'');jingle('win');changeParking();contracts(true);return
 }}
 for(let q of shops)if(a.shopLock!==q&&arrived(q,4.2)&&!a.detour&&a.target?.name!==q.name){a.shopLock=q;garage(q);return}
}
// Eigene Ziehung, damit eine andere Verkehrsdichte keine Aufträge wiederholt.
let deck=0,recent=[],recentCargo=[];
function choose(list){
 deck=(Math.imul(deck,1664525)+1013904223)>>>0;
 return list[Math.floor(deck/4294967296*list.length)]
}
function remember(job){
 recent.unshift(...[job.from,job.to].filter(Boolean).map(q=>Math.round(q.x)+'/'+Math.round(q.y)));
 recent=recent.slice(0,12);
 recentCargo.unshift(job.name);recentCargo=recentCargo.slice(0,4);
 if(!repeatable){save('recent',recent);save('recentCargo',recentCargo)}
}
function distinct(list){
 let a=list.filter(q=>!recent.includes(Math.round(q.x)+'/'+Math.round(q.y)));
 if(!a.length)a=list;
 return a
}
// Waren und Abnehmer bilden eine Einheit. Die stabilen Laden-IDs bleiben
// unabhängig von Sprache, Listenreihenfolge und Straßensperren erhalten.
function deliveryNetwork(){
 const points=new Map(places.map(q=>[q.id,q]));
 for(const q of shops){
  const id=q.name==='Techno Moto'?52:51;
  points.set(id,{...q,id,type:'job'})
 }
 const post=makePoint('Poste Italiane',1591,515.2,'job');
 if(post)points.set(54,{...post,id:54});
 // Bei einem Transport ist der Treffpunkt ein Lieferziel, kein Rennstart.
 for(const [id,q] of [[55,game.club],[56,game.sights.find(q=>q.type==='lookout')],[57,game.sights.find(q=>q.type==='view')],[58,game.sights.find(q=>q.type==='cafe')]]){
  if(q)points.set(id,{...q,id,type:'job'})
 }
 const cafes=[0,1,2,3,4,5,6,7,16,17],kitchens=[9,10,11,12,13],bakers=[23,24,25,26],pastry=[18,19,20,21,22],garages=[51,52];
 const breakTime=tr('Pause fürs Team','Staff break','Pausa per lo staff'),
       kitchen=tr('Für die Küche','Kitchen supplies','Per la cucina'),
       counter=tr('Für die Theke','For the counter','Per il banco'),
       workshop=tr('Rollerreparatur','Scooter repair','Riparazione scooter'),
       crew=tr('Treffen der Crew','Crew meet','Raduno della crew'),
       show=tr('Für die Ausstellung','Art exhibition','Per la mostra'),
       shipment=tr('Paketabholung','Parcel collection','Ritiro pacco');
 const normal=new Map(),urgent=new Map();
 function connect(ids,targets,purpose,cargo=null,risk=false){
  const table=risk?urgent:normal;
  for(const id of ids){
   const from=points.get(id);
   if(!from)continue;
   for(const toId of targets){
    const to=points.get(toId);
    if(!to)continue;
    // The Duomo sits above the new start. They are close on the map,
    // yet separated by a long ride around the block.
    if(dist(from,to)<65){
     if(!risk)continue;
     const ride=distancesFrom(from,[to]).get(to);
     if(!Number.isFinite(ride)||ride<65)continue
    }
    if(!table.has(from))table.set(from,[]);
    table.get(from).push({from,to,risk,name:cargo||from.cargo,purpose})
   }
  }
 }
 connect(cafes,[37,38,39,40,41,42,43,44,45,46,...garages],breakTime);
 connect([...kitchens,14,15],[40,41,45,46,...garages],breakTime);
 connect([...kitchens,14,15,20,25],[55],crew);
 connect([18,19,21,22],cafes,counter);
 connect([23,24,26],[...kitchens,14,15],kitchen);
 connect([23,24,25,26],[27,28],counter);
 connect([27,29,30,32],[...pastry,...cafes],counter);
 connect([28,29,33,34,35,36],kitchens,kitchen);
 connect([35,36],bakers,kitchen);
 connect([31],[10,11,12,13],kitchen);
 connect([37,38,39],[...garages,14,15,...bakers],tr('Erste-Hilfe-Kasten','First aid kit','Cassetta di pronto soccorso'));
 connect([42,43],[47,48],tr('Kostüm fürs Fotoshooting','Photo shoot wardrobe','Per il servizio fotografico'));
 connect([44],[55],crew);
 connect([45,46,50],garages,workshop);
 connect([59],[...garages,60],tr('Reifenmontage','Tyre fitting','Montaggio pneumatici'));
 connect([60],[59],tr('Zum Reifenwechsel','Tyre change','Cambio gomme'));
 connect([60],[51],tr('Zur Inspektion','For servicing','Per il tagliando'));
 connect([47,49],[48],show);
 connect([48,49],[47],show);
 connect([49],kitchens,tr('Neues Geschirr','New tableware','Nuove stoviglie'));
 connect([54],garages,shipment,tr('Ersatzteil','Spare part','Ricambio'));
 connect([54],[42,43,44],shipment,tr('Stoffmuster','Fabric samples','Campioni di tessuto'));
 connect([54],[47,48,49],shipment,tr('Kataloge','Catalogues','Cataloghi'));
 // Risikofahrten der fiktiven Crew bleiben an benannten öffentlichen
 // Treffpunkten. Keine zufälligen Münzpositionen oder echten Geschäfte.
 connect([55],[57,58],crew,tr('Rennplan','Race plan','Piano di gara'),true);
 connect([55],[56],crew,tr('Funkgerät','Walkie-talkie','Ricetrasmittente'),true);
 connect([56],[55,57],crew,tr('Zielfoto','Finish photo','Fotofinish'),true);
 connect([57],[55,58],crew,tr('Startnummern','Race numbers','Numeri di gara'),true);
 connect([58],[55,56],crew,tr('Startflagge','Start flag','Bandiera di partenza'),true);
 return {normal,urgent,post}
}
function offer(risk,first=false){
 const table=risk?game.delivery.urgent:game.delivery.normal;
 const starts=[...table.keys()],cost=distancesFrom(R,starts);
 const previous=first&&!repeatable?load('beginnings',[]):[];
 const byDistance=starts.filter(q=>cost.get(q)>25&&Number.isFinite(cost.get(q))).sort((a,b)=>cost.get(a)-cost.get(b));
 // Der erste Auftrag soll auch bei einem Neustart einen anderen Endpunkt haben.
 const novel=byDistance.filter(q=>table.get(q).some(o=>!previous.includes(o.to.id)));
 const local=novel.length?novel:byDistance;
 const close=local.filter(q=>cost.get(q)<(first?435:580));
 const pool=(close.length>=5?close:local).slice(0,first?9:10);
 const unvisited=distinct(pool);
 const varied=unvisited.filter(q=>table.get(q).some(o=>!recentCargo.includes(o.name)));
 const from=choose(varied.length?varied:unvisited);
 const approach=cost.get(from),pairs=table.get(from),meters=distancesFrom(from,pairs.map(o=>o.to));
 let candidates=pairs.filter(o=>Number.isFinite(meters.get(o.to)));
 const prefer=test=>{const a=candidates.filter(test);if(a.length)candidates=a};
 prefer(o=>!previous.includes(o.to.id));
 prefer(o=>!recentCargo.includes(o.name));
 if(first)prefer(o=>meters.get(o.to)+approach<820);
 prefer(o=>meters.get(o.to)>=85&&meters.get(o.to)<420+Math.min(320,game.done*45));
 const fresh=distinct(candidates.map(o=>o.to));
 const selected=choose(candidates.filter(o=>fresh.includes(o.to)));
 const delivery=meters.get(selected.to);
 return {...selected,approach,delivery,reward:(risk?56:23)+Math.round((delivery+.3*approach)/15)}
}
function firstJob(){
 const job=offer(false,true);
 if(!repeatable)save('beginnings',[job.to.id,...load('beginnings',[])].slice(0,5));
 remember(job);return job
}
function jobLine(o){
 return o.from.name+' → '+o.to.name
}
function jobSummary(){
 const o=game.job;
 if(!o?.from)return '';
 return '<p class="tripSummary"><b>'+o.name+' · '+o.purpose+'</b><br>'+jobLine(o)+'</p>'
}
function accept(job){
 remember(job);
 Object.assign(game,{job,target:job.from,pickup:true,risk:job.risk,detour:null});
 navigateTo(job.from);layCoins(25);run();note(job.name+tr(" abholen · "," pick-up · "," ritiro · ")+payout(job.reward)+' €');jingle('pickup')
}
function finish(why){
 if(game.race)restoreDuel();
 if(game.ended)return;
 game.row={score:score(),done:game.done,cash:game.total,duration:Math.round(game.elapsed*1000),name:''};
 records.push(game.row);records.sort((a,b)=>b.score-a.score);records=records.slice(0,100);
 if(!records.includes(game.row))records[99]=game.row;
 game.stored=save('records',records);
 game.ended=true;game.endReason=why;endPanel();
}

let back=()=>{},actionId=0;
function modal(title,html,close){
 $('card').classList.remove('delivered');game.screen='panel';resetInput();back=close||(()=>{});$('shade').hidden=false;
 $('card').innerHTML='<header><h2 id="heading">'+title+'</h2>'+(close?tr("<button id=\"close\" class=\"round\" aria-label=\"Schließen\">×</button>","<button id=\"close\" class=\"round\" aria-label=\"Close\">×</button>","<button id=\"close\" class=\"round\" aria-label=\"Chiudi\">×</button>"):'')+'</header>'+html;
 $('card').scrollTop=0;if(close)$('close').onclick=close;
 if(AC){tonMotor?.lautstaerke(0);setTimeout(()=>{if(game.screen!=='run')soundState()},560)}
 actionId++;
}
function button(text,fn,c='light',disabled=false){
 let b=document.createElement('button');b.innerHTML=text;b.className=c;b.onclick=fn;b.disabled=disabled;$('card').append(b);return b
}
function home(){
 if(game.race)restoreDuel();
 game.screen='home';game.ended=false;resetInput();soundState();$('shade').hidden=true;document.body.classList.add('home');poster()
}
function cont(){run();tonMotor?.lautstaerke(ton.an?.68:0)}
function help(from=home){
 modal(tr("So spielst du","How to play","Come si gioca"),tr("<p><b>3 Leben, kein Zeitlimit.</b> Nino fährt, Giulia kennt die Gassen und Totò kümmert sich um den Roller. Folge der goldenen Linie. Der Pfeil neben dem Straßennamen zeigt die nächste Abbiegung in Kartenrichtung. Am Ziel holst du die Ware automatisch ab oder lieferst sie aus. Jeder verdiente Euro zählt einen Punkt, jede Lieferung bringt 20 weitere. Jede dritte Lieferung oder eine Risikofahrt ab zwei Sternen bringt ein Leben zurück, bis zu fünf. Nach dem letzten Herz ist die Runde vorbei.</p><p><b>Höhen lesen</b> · Der Norden bleibt oben. Höhere Straßenabschnitte wirken wärmer, tiefere kühler. Je enger die Stufen am Bordstein stehen, desto steiler ist die Straße. Ziehe den Stick in die gewünschte Fahrtrichtung. In der Pause kannst du zwischen der 3D-Draufsicht und der klassischen Karte wechseln. Das Gelände ist optisch überhöht, die Gebäudehöhen sind geschätzt. Der Tacho zeigt die Steigung aus dem Höhenmodell.</p><p><b>Lenken</b> · Rechts unten ziehen, zum Bremsen loslassen. Kurze Bewegungen für enge Gassen. Links kurz antippen für einen Gasstoß oder halten, um den Motor hochzudrehen. Gib gleichzeitig Gas für 3 Sekunden Turbo mit 20 % mehr Höchsttempo und stärkerem Antritt. Das erhöht die Fahndung um eine Stufe, außer in der freien Fahrt. Nach 7 Sekunden Abkühlzeit kannst du erneut drücken.</p><p><b>Verfolgung</b> · Die blaue Streife verfolgt dich, die rote fängt dich an Abzweigungen ab. Geparkte Autos können ganze Gassen versperren. Eine Streife kann dich ein Leben kosten. Drei Münzen schützen dich acht Sekunden vor der Polizei. Jede gefangene Streife bringt 6 €.</p><p><b>Unfälle</b> · Fährst du frontal gegen eine Wand, ein Fahrzeug oder einen Passanten, verlierst du ab 10 km/h Aufpralltempo ein Leben. Das gilt auch im Rennen. Streifkontakte und langsames Rangieren sind ungefährlich. Nach einem Treffer hast du fünf Sekunden Schutz. In der freien Fahrt kannst du ohne Lebensverlust üben.</p><p><b>Lokale und Läden</b> · Über die Karte ein Ziel wählen und beim automatischen Halt den Effekt bestätigen. Du kannst auch spontan vor einem Laden stoppen und auf „Eintreten“ tippen. Bonus und Nachteil gelten bis zur nächsten Lieferung. In der freien Fahrt kannst du jederzeit neu wählen.</p><p><b>Crew-Rennen</b> · Am Start der Strada Comunale Delfino auf „Crew-Rennen“ tippen oder die Crew über die Karte anfahren. Gib Gas und passiere beide Tore, dann die Ziellinie. Deine Lieferung bleibt während des Duells erhalten.</p><p><b>Verfolgungs-Fokus</b> · Bei einer nahen Streife rückt die Kamera näher. In der Pause kannst du den Fokus ausschalten und den Motorino S1 umlackieren.</p><p><b>Werkstatt</b> · Nach jeder Lieferung kannst du direkt zur Werkstatt fahren. Unterwegs öffnest du über die Karte einen Umweg. Der Auftrag bleibt dabei erhalten.</p><p><b>Freie Fahrt</b> · Über die Karte erreichst du den Terrazzo Belvedere, die Kirche San Michele und die Tische auf der Piazza Duomo.</p><p><small>Tastatur · WASD oder Pfeile, Leertaste bremst, H lässt den Motor aufheulen, M öffnet die Karte, P pausiert und T schaltet den Ton um.</small></p><p><small>Sambuca di Sicilia · 7.14<br>OSM-Straßen und Gebäude. Beläge nach Datenlage, Dächer, Vegetation und Titelmotiv stilisiert. Standorte teils angenähert. Titelmotiv · Terrazzo Belvedere. Geschäftsnamen aus der Ortsliste, ohne Gewähr für den aktuellen Stand. Figuren, gezeichnete Läden, Aufträge und Effekte sind fiktiv. Die Figuren stellen keine realen Mitarbeitenden dar. Die OSM-Datenbank ist unter ODbL 1.0 im Projektpaket enthalten.<br>Höhen · S. Tarquini, I. Isola, M. Favalli, A. Battistini, G. Dotta (2023), TINITALY 1.1, INGV, <a href=\"https://doi.org/10.13127/tinitaly/1.1\" target=\"_blank\" rel=\"noopener\">DOI</a> · <a href=\"https://creativecommons.org/licenses/by/4.0/\" target=\"_blank\" rel=\"noopener\">CC BY 4.0</a>. Ausschnitt umgerechnet und geglättet. Die Prozentzahl zeigt die geschätzte Neigung in Fahrtrichtung.</small></p>","<p><b>3 lives, no time limit.</b> Nino rides, Giulia knows the alleys and Totò looks after the scooter. Follow the gold line. The arrow by the street name shows the next turn as it appears on the map. Pick-ups and deliveries happen automatically. Earn one point per euro and 20 extra per delivery. Every third delivery or a high-risk delivery with at least two wanted stars restores one life, up to five. Lose your last heart and the run ends.</p>\n<p><b>Hills</b> · North stays up. Higher parts of the road look warmer and lower parts cooler. The closer the kerb steps are, the steeper the street. Point the stick in the direction you want to ride. Use Pause to switch between the 3D and classic overhead views. Terrain height is exaggerated and building heights are estimates. The speedometer shows the grade from the elevation model.</p><p><b>Steering</b> · Drag at the bottom right and release to brake. Use short movements in alleys. Tap the left button for a quick rev or hold it to keep revving. Press while accelerating for a 3-second boost with 20% higher top speed and quicker acceleration. This adds one wanted level outside free ride. Press again after the 7-second cooldown.</p>\n<p><b>Chases</b> · Blue patrols follow you. Red patrols cut you off at junctions. Parked cars can block alleys. A patrol can cost you a life. Three coins protect you from the police for eight seconds. Catch patrols for €6 each while protected.</p><p><b>Crashes</b> · Hitting a wall, vehicle or pedestrian head-on at an impact speed of 10 km/h or more costs a life, including in races. Glancing contact and slow manoeuvres are safe. You get five seconds of protection after losing a life. Practice without losing lives in free ride.</p>\n<p><b>Food & shops</b> · Pick a place on the map. Confirm the effect when you stop automatically or stop outside a shop and tap Enter. Both the bonus and the drawback last until your next delivery. Switch freely on a free ride.</p>\n<p><b>Crew race</b> · Tap Crew race at the start on Strada Comunale Delfino or find the crew on the map. Accelerate, pass both gates and cross the finish line. Your delivery stays on hold during the duel.</p>\n<p><b>Chase focus</b> · The camera zooms in near patrols. Pause to turn this off or repaint your Motorino S1.</p>\n<p><b>Garage</b> · Head there after any delivery or take a detour via the map without losing your job.</p>\n<p><b>Free ride</b> · Use the map to visit Terrazzo Belvedere, San Michele church and the tables on Piazza Duomo.</p>\n<p><small>Keyboard · WASD or arrows to steer, Space to brake, H to rev, M for map, P to pause and T for sound.</small></p>\n<p><small>Sambuca di Sicilia · 7.14<br>Roads and buildings from OSM. Surfaces depend on available data. Roofs, vegetation and title artwork are stylised. Some locations are approximate. Cover · Terrazzo Belvedere. Business names from the local directory may have changed. Characters, illustrated shops, jobs and effects are fictional. Characters do not represent real staff. The project includes the OSM database under ODbL 1.0.<br>Elevation · S. Tarquini, I. Isola, M. Favalli, A. Battistini, G. Dotta (2023), TINITALY 1.1, INGV, <a href=\"https://doi.org/10.13127/tinitaly/1.1\" target=\"_blank\" rel=\"noopener\">DOI</a> · <a href=\"https://creativecommons.org/licenses/by/4.0/\" target=\"_blank\" rel=\"noopener\">CC BY 4.0</a>. Local data converted and smoothed. The percentage estimates the slope in your direction of travel.</small></p>","<p><b>3 vite, nessun limite di tempo.</b> Nino guida, Giulia conosce i vicoli e Totò si occupa del motorino. Segui la linea dorata. La freccia accanto al nome della via indica la prossima svolta sulla mappa. Ritiri e consegne sono automatici. Ogni euro guadagnato vale un punto, ogni consegna ne aggiunge 20. Ogni tre consegne o con una consegna rischiosa da due stelle di ricerca in su recuperi una vita, fino a cinque. La partita finisce quando perdi l’ultimo cuore.</p>\n<p><b>Pendenze</b> · Il nord è sempre in alto. I tratti più alti hanno colori più caldi e quelli più bassi più freddi. Più i gradini sono ravvicinati, più la strada è ripida. Sposta la levetta nella direzione in cui vuoi andare. In pausa puoi scegliere fra la vista dall’alto in 3D e quella classica. Il dislivello è accentuato e le altezze degli edifici sono stimate. La percentuale sul tachimetro segue il modello altimetrico.</p><p><b>Guida</b> · Trascina in basso a destra e rilascia per frenare. Nei vicoli fai movimenti brevi. Tocca il pulsante a sinistra per una sgasata o tienilo premuto per restare su di giri. Mentre acceleri attivi il turbo per 3 secondi, con il 20% in più di velocità massima e più scatto. La ricerca sale di un livello, salvo nel giro libero. Premi di nuovo dopo 7 secondi di ricarica.</p>\n<p><b>Inseguimenti</b> · La pattuglia blu ti insegue, quella rossa ti taglia la strada agli incroci. Le auto parcheggiate possono bloccare i vicoli. Una pattuglia può costarti una vita. Con tre monete hai otto secondi di protezione dalla polizia e guadagni 6 € per ogni pattuglia catturata.</p><p><b>Incidenti</b> · Se colpisci frontalmente un muro, un veicolo o un pedone a una velocità d’impatto di almeno 10 km/h perdi una vita, anche in gara. Sfiorare un ostacolo o fare manovre lente è sicuro. Quando perdi una vita hai cinque secondi di protezione. Nel giro libero puoi allenarti senza perdere vite.</p>\n<p><b>Locali e negozi</b> · Scegli una meta sulla mappa e conferma l’effetto alla sosta automatica. Puoi anche fermarti davanti a un negozio e toccare Entra. Bonus e svantaggio durano fino alla prossima consegna. Nel giro libero puoi cambiare quando vuoi.</p>\n<p><b>Gara della crew</b> · Tocca Gara della crew alla partenza sulla Strada Comunale Delfino o raggiungi la crew dalla mappa. Accelera, passa tra le due porte e taglia il traguardo. La consegna rimane in pausa durante la gara.</p>\n<p><b>Focus inseguimento</b> · La visuale si avvicina quando arriva una pattuglia. In pausa puoi disattivare il focus e riverniciare il Motorino S1.</p>\n<p><b>Officina</b> · Raggiungila dopo ogni consegna o fai una deviazione dalla mappa senza perdere l’incarico.</p>\n<p><b>Giro libero</b> · Dalla mappa raggiungi il Terrazzo Belvedere, la chiesa di San Michele e i tavoli in Piazza Duomo.</p>\n<p><small>Tastiera · WASD o frecce per guidare, spazio per frenare, H per sgasare, M per la mappa, P per la pausa e T per l’audio.</small></p>\n<p><small>Sambuca di Sicilia · 7.14<br>Strade ed edifici da OSM. Pavimentazioni secondo i dati disponibili. Tetti, vegetazione e copertina stilizzati. Alcune posizioni sono approssimative. Copertina · Terrazzo Belvedere. I nomi delle attività provengono dall’elenco locale e potrebbero non essere aggiornati. Personaggi, negozi illustrati, incarichi ed effetti sono di fantasia. I personaggi non rappresentano dipendenti reali. Il progetto include il database OSM con licenza ODbL 1.0.<br>Altimetria · S. Tarquini, I. Isola, M. Favalli, A. Battistini, G. Dotta (2023), TINITALY 1.1, INGV, <a href=\"https://doi.org/10.13127/tinitaly/1.1\" target=\"_blank\" rel=\"noopener\">DOI</a> · <a href=\"https://creativecommons.org/licenses/by/4.0/\" target=\"_blank\" rel=\"noopener\">CC BY 4.0</a>. Dati locali convertiti e smussati. La percentuale stima la pendenza nella direzione di marcia.</small></p>")+'<p><small>'+tr('Bearbeitete Höhen- und Vegetationsdaten','Adapted height and vegetation data','Dati altimetrici e vegetazione rielaborati')+' · © <a target="_blank" rel="noopener" href="https://www.sitr.regione.sicilia.it/geoportale/it">Regione Siciliana – SITR</a> · CART2000, MDT 2013 · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></small></p>',from);
 button(tr("Verstanden","Got it","Ho capito"),from,'primary')
}
function pause(){
 modal(tr("Pause","Pause","Pausa"),'<p>'+(game.free?tr("Freie Fahrt","Free ride","Giro libero"):score()+tr(" Punkte · "," points · "," punti · ")+game.done+(game.done===1?tr(" Lieferung"," delivery"," consegna"):tr(" Lieferungen"," deliveries"," consegne")))+'</p>'+(game.grip||game.extra?tuningSummary():''),cont);
 button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary');button(tr("Stadtplan","Map","Mappa"),city);
 if(game.race)button(tr("Rennen abbrechen","Quit race","Abbandona gara"),()=>endDuel('cancel'),'choice');
 if(window.SR3D&&!failed3D)button(tr('Draufsicht · ','Top view · ','Vista dall’alto · ')+(perspective?'3D':tr('Klassisch','Classic','Classica')),()=>{
   perspective=!perspective;hillside?.reset();save('overheadRelief',perspective);lastSigns=[];cont()
 },'choice');
 button('Motorino S1 · '+S1.colors[window.motorinoPaint][0],paintMenu,'choice');
 button(tr("Verfolgungs-Fokus · ","Chase focus · ","Focus inseguimento · ")+(game.autoFocus?tr("An","On","Sì"):tr("Aus","Off","No")),()=>{game.autoFocus=!game.autoFocus;save('autoFocus',game.autoFocus);pause()},'choice');
 button(tr("Kurvenhilfe · ","Steering assist · ","Sterzata assistita · ")+(game.assist?tr("An","On","Sì"):tr("Aus","Off","No")),()=>{game.assist=!game.assist;save('assist',game.assist);pause()},'choice');
 button(tr("Ton · ","Sound · ","Audio · ")+(ton.an?tr("An","On","Sì"):tr("Aus","Off","No")),()=>{soundToggle();pause()},'choice');
 button(tr("Musik · ","Music · ","Musica · ")+(game.music?tr("An","On","Sì"):tr("Aus","Off","No")),()=>{game.music=!game.music;save('music',game.music);pause()},'choice');
 button(tr("Spielanleitung","How to play","Come si gioca"),()=>help(pause),'choice');button(tr("Runde beenden","End run","Termina partita"),()=>{modal(tr("Fahrt beenden?","End this ride?","Termini il giro?"),game.free?'':tr("<p>Deine bisherigen Punkte kommen in die lokale Bestenliste.</p>","<p>Your score counts towards the local leaderboard.</p>","<p>Il tuo punteggio vale per la classifica locale.</p>"),pause);button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary');button(tr("Beenden","End ride","Termina"),game.free?home:()=>finish(tr("Fahrt beendet","Ride over","Giro terminato")))},'choice')
}
function who(){
 const id=game.job?.to?.id;
 if(id===51||id===52||id===59)return 2;
 if(id===60)return 7;
 if(id>=23&&id<=26)return 3;
 if(id===55)return 1;
 return 1+(game.done+2+(spiel.seed>>>0))%(CREW.length-1)}
function handover(){
 const row=CREW[who()],name=row[0];
 return tr("<div class=\"handover\"><section class=\"film\"><canvas id=\"portrait\" role=\"img\" aria-label=\"Übergabe an ","<div class=\"handover\"><section class=\"film\"><canvas id=\"portrait\" role=\"img\" aria-label=\"Handing over to ","<div class=\"handover\"><section class=\"film\"><canvas id=\"portrait\" role=\"img\" aria-label=\"Consegna a ")+name+'"></canvas><em>'+row[6]+'</em>'+
 '<svg viewBox="0 0 344 171" aria-hidden="true" stroke="#1b142b" stroke-linejoin="round" stroke-width="2.4">'+
 '<g class="parcel"><path d="M66 110L142 97L181 113L174 166L125 180L66 159Z" fill="#d58c59"/><path d="M66 112L128 128L125 180L66 159Z" fill="#fcb969"/><path d="M60 106L124 94L185 110L184 121L129 138L60 118Z" fill="#ffe2a1"/><path d="M60 106L129 126L185 110M129 126V138" fill="none"/><path d="M84 166L84 114L155 102L166 105L96 118L96 169Z M93 100L106 98L162 116L158 171L147 173L150 121Z" fill="#b53039" stroke-width="1.2"/>'+
 '<g class="sleeve"><path d="M22 164L75 136L108 141L126 150L120 155L99 151L116 163L142 169L144 185H31Z" fill="#ce7857"/><path d="M71 141L95 140L122 151M132 171L106 163" fill="none" stroke="#ffa475" stroke-width="3"/><path d="M-5 149L53 125L86 177H-5Z" fill="#1c3246"/><path d="M42 130L59 125L92 179H72Z" fill="#ee4548"/><path d="M4 151L39 137L48 150" fill="none" stroke="#66b3ae" stroke-width="3"/></g></g>'+
 '<path d="M274 171L251 144L214 145L192 132L170 131Q156 133 165 139L177 144L150 142Q140 147 148 151Q139 157 147 160Q143 164 151 168L164 175Z" fill="'+row[1]+'"/><path d="M148 151L171 154M147 160L168 163M171 143L188 148" fill="none" stroke="'+row[2]+'"/><path d="M209 144L220 138L232 176H215Z" fill="#ffb940"/><path d="M224 136L286 115L326 175H235Z" fill="'+row[4]+'"/><path d="M231 139L284 121L307 148L277 130Z" stroke="none" fill="'+row[5]+'"/></svg></section>'+
 '<div><strong>'+game.job.name+tr(" für "," for "," per ")+name+'<br><small>'+game.job.to.name+'</small></strong><span>'+score()+tr(" Punkte</span></div></div>"," points</span></div></div>"," punti</span></div></div>")
}
function toShop(q){
 Object.assign(game,{target:null,job:null,pickup:false,detour:q,shopLock:null,risk:false});
 navigateTo(q);layCoins(27);cont();note(tr("Werkstatt · ","Garage · ","Officina · ")+(q.name))
}
function afterShop(){
 game.detour=null;navigateTo(game.target);
 if(!game.target&&!game.free)contracts();else cont()
}
function contracts(done=false){
 let a=offer(false),b=offer(true);
 modal(done?tr("Geliefert! <b>","Delivered! <b>","Consegnato! <b>")+game.result+'</b>':tr("Neuer Auftrag","New job","Nuovo incarico"),done?handover():game.job?jobSummary()+tr("<p>Wechseln ersetzt deinen aktuellen Auftrag.</p>","<p>Choosing a new job replaces your current one.</p>","<p>Il nuovo incarico sostituisce quello attuale.</p>"):'<p>'+(game.perk==null?'':effects[game.perk][0]+tr(" aktiv · "," active · "," attivo · "))+tr("Was möchtest du als Nächstes liefern?</p>","What do you want to deliver next?</p>","Cosa vuoi consegnare adesso?</p>"),done||(!game.free&&!game.target)?null:cont);
 if(done){$('card').classList.add('delivered');dropPoster($('portrait'),who(),game.job)}
 crewChoice(done);
 for(let o of [a,b])button('<span>'+o.name+'<small>'+jobLine(o)+'<br>'+o.purpose+' · '+(o.approach+o.delivery)+' m'+(o.risk?tr(" · Fahndung +1"," · Wanted +1"," · Ricerca +1"):((game.done+1)%3===0&&game.lives<5?' · +1 ♥':''))+'</small></span><b>'+payout(o.reward)+' €</b>',()=>{accept(o);tonMotor?.lautstaerke(ton.an?.68:0)},'choice');
 if(done){
  const meters=distancesFrom(R,shops);
  const paths=shops.map((q,i)=>({q,n:q.name,d:meters.get(q)})).sort((a,b)=>a.d-b.d);
  for(let {q,n,d} of paths)button(tr("<span>Werkstatt<small>","<span>Garage<small>","<span>Officina<small>")+n+' · '+garagePrice()+'</small></span><b>'+d+' m</b>',()=>toShop(q),'choice officina');
  button(tr("Lokale & Läden · ","Food & shops · ","Locali e negozi · ")+places.length,()=>browseVenues(-1,true),'choice marketOpen')
 }
}
// Motorino S1 · Treffpunkt und das Duell auf der Strada Comunale Delfino / Via Delfino.
const rivals=[null,{name:'Giulia',paint:2,pace:.85,prize:45,note:tr("Stark in den Kurven","Tight turns","Agile in curva")},{name:'Totò',paint:1,pace:.966,prize:70,note:tr("Schnell am Berg","Fast uphill","Veloce in salita")}];
const clubColor='#ffbf4a';
function crewRide(done=false){
 if(done)Object.assign(game,{target:null,job:null,pickup:false,detour:null,risk:false});
 if(dist(R,game.club)<9)return raceMenu();
 game.detour=game.club;navigateTo(game.club);cont();note(tr("Zur Crew auf der Strada Delfino","Meet the crew on Strada Delfino","Raggiungi la crew in Strada Delfino"))
}
function crewChoice(done=false){
 const here=dist(R,game.club)<9;
 button(tr("<span>Crew-Rennen<small>Strada Comunale Delfino · ","<span>Crew race<small>Strada Comunale Delfino · ","<span>Gara della crew<small>Strada Comunale Delfino · ")+(here?tr("Am Start","At the start","Alla partenza"):tr("Zur Crew fahren","Find the crew","Raggiungi la crew"))+'</small></span><b>45 / 70 €</b>',()=>crewRide(done),'choice raceChoice')
}
function raceMenu(){
 if(game.race)return;
 R.v=R.vx=R.vy=0;
 const exit=()=>{if(!game.free&&!game.target&&!game.detour)contracts();else cont()};
 const meters=Math.round(circuit().at(-1).s);
 modal('Delfino Sprint',tr("<canvas id=\"duel\" aria-label=\"Giulia und Totò am Treffpunkt\"></canvas><p>Strada Comunale Delfino · <b>"+meters+" m</b><br>Durch beide Tore und als Erstes über die Ziellinie. Du startest mit dem ersten Gasstoß.</p>","<canvas id=\"duel\" aria-label=\"Giulia and Totò at the meeting point\"></canvas><p>Strada Comunale Delfino · <b>"+meters+" m</b><br>Pass both gates and cross the line first. Accelerate to start.</p>","<canvas id=\"duel\" aria-label=\"Giulia e Totò al ritrovo\"></canvas><p>Strada Comunale Delfino · <b>"+meters+" m</b><br>Passa tra le due porte e taglia per primo il traguardo. Accelera per partire.</p>")+(game.job?tr("<p><small>Deine Lieferung wartet während des Rennens.</small></p>","<p><small>Your delivery is on hold during the race.</small></p>","<p><small>La consegna è in pausa durante la gara.</small></p>"):''),exit);
 if(typeof Path2D!=='undefined')crewArt($('duel'),0);
 for(const id of [1,2]){
  const r=rivals[id];
  button(tr("<span>Gegen ","<span>Race ","<span>Sfida ")+r.name+'<small>'+r.note+'</small></span><b>'+r.prize+' €</b>',()=>startDuel(id),'choice raceChoice')
 }
 button(tr("Zurück","Back","Indietro"),exit)
}
function circuit(){
 const road=str.find(t=>t.name==='Strada Comunale Delfino'),via=str.find(t=>t.name==='Via Delfino');
 const points=[{x:D.start[0],y:D.start[1],s:0}];
 let edge=0,min=Infinity;
 for(let i=2;i<road.p.length;i+=2){
  const d=abstandSeg(...D.start,...road.p.slice(i-2,i+2))[0];
  if(d<min){edge=i;min=d}
 }
 function add(x,y){
  let a=points.at(-1),d=Math.hypot(x-a.x,y-a.y);if(d<.1)return;
  a.kurs=Math.atan2(y-a.y,x-a.x);points.push({x,y,s:a.s+d,kurs:a.kurs})
 }
 for(let i=edge;i<road.p.length;i+=2)add(road.p[i],road.p[i+1]);
 for(let i=via.p.length-2;i>=0;i-=2)add(via.p[i],via.p[i+1]);
 return points
}
function onCourse(c,s,offset=0){
 let i=1;while(i<c.length-1&&c[i].s<s)i++;
 const a=c[i-1],b=c[i],u=clamp((s-a.s)/(b.s-a.s),0,1);
 return {x:a.x+(b.x-a.x)*u-Math.sin(a.kurs)*offset,y:a.y+(b.y-a.y)*u+Math.cos(a.kurs)*offset,kurs:a.kurs}
}
function courseProgress(c,q){
 let best=Infinity,at=0;
 for(let i=1;i<c.length;i++){
  const a=c[i-1],b=c[i],[d,x,y]=abstandSeg(q.x,q.y,a.x,a.y,b.x,b.y);
  if(d<best){best=d;at=a.s+Math.hypot(x-a.x,y-a.y)}
 }
 return {at,best}
}
function startDuel(id){
 if(game.race)return;
 const road=circuit(),length=road.at(-1).s,enemy=rivals[id];
 const r=game.race={road,id,length,enemy,gate:0,ride:0,s:0,speed:0,started:false,
  other:onCourse(road,0,.92),waiting:{cars:autos.splice(0),parker,cops:game.cops,coins:muenzen,detour:game.detour,spawn:Math.max(3,game.spawnAt-game.elapsed)}};
 r.gates=[road[1].s,(road[1].s+length)/2,length].map((s,i)=>({...onCourse(road,s),s,type:'sprint',name:i===2?tr("Ziel · Via Delfino","Finish · Via Delfino","Traguardo · Via Delfino"):tr("Tor ","Gate ","Porta ")+(i+1)+' / 2'}));
 // Separater Rennzustand, die Standorte der normalen Runde bleiben unangetastet.
 parker=parker.filter(q=>!q.gasse||courseProgress(road,q).best>3.6);indexParking();axes();
 game.cops=[];game.detour=null;muenzen=[];game.hit=false;game.particles=[];game.toast=0;$('toast').textContent='';
 const start=onCourse(road,0,-.92);
 Object.assign(R,start,{vorX:start.x,vorY:start.y,v:0,vx:0,vy:0,delta:0,lenk:0,slope:climb(start.x,start.y,start.kurs)});
 kam.x=R.x;kam.y=R.y;kam.z=zoomBasis()*ZOOM.stand;
 hillside?.reset();strasseTick=0;strasseAktualisieren();navigateTo(r.gates[0]);run();jingle('pickup')
}
function restoreDuel(){
 const r=game.race;if(!r)return;
 const w=r.waiting;game.race=null;$('raceBar').hidden=true;
 parker=w.parker;indexParking();axes();muenzen=w.coins;
 autos.push(...w.cars.filter(c=>dist(c,R)>4));game.cops=w.cops;game.spawnAt=game.elapsed+w.spawn;
 game.detour=w.detour;game.hit=false;game.hunt=0;
 R.v=R.vx=R.vy=0;
 if(probeParker(R.x,R.y)){
  // Bei Abbruch können hier wieder Autos stehen.
  Object.assign(R,{x:D.start[0],y:D.start[1],kurs:D.startkurs})
 }
 kam.x=R.x;kam.y=R.y;R.vorX=R.x;R.vorY=R.y;
 navigateTo(game.detour||game.target)
}
function endDuel(result){
 const r=game.race;if(!r)return;
 const won=result==='win',n=r.enemy.name;
 if(won){earn(r.enemy.prize);jingle('win')}else if(result==='loss')jingle('end');
 restoreDuel();
 const exit=()=>{if(!game.free&&!game.target&&!game.detour)contracts();else cont()};
 if(result==='cancel')return exit();
 modal(won?tr("Sieg! <b>+","You win! <b>+","Vittoria! <b>+")+r.enemy.prize+' €</b>':n+tr(" gewinnt!"," wins!"," vince!"),tr("<canvas id=\"duel\" aria-label=\"Zieleinlauf\"></canvas><p><b>1. ","<canvas id=\"duel\" aria-label=\"Finish line\"></canvas><p><b>1. ","<canvas id=\"duel\" aria-label=\"Arrivo\"></canvas><p><b>1. ")+(won?'Nino':n)+'</b>　2. '+(won?n:'Nino')+'<br>Via Delfino · '+Math.round(r.length)+' m</p>',exit);
 if(typeof Path2D!=='undefined')crewArt($('duel'),r.id,won);
 button(game.target?tr("Lieferung fortsetzen","Resume delivery","Riprendi consegna"):game.free?tr("Weiterfahren","Resume","Riprendi"):tr("Neue Mission","New mission","Nuova missione"),exit,'primary');
 button(tr("Revanche gegen ","Rematch with ","Rivincita contro ")+n,()=>startDuel(r.id),'light');
 button(tr("Gegner wechseln","Change rival","Cambia avversario"),raceMenu,'choice')
}
function raceStep(dt){
 const r=game.race;
 if(!r.started){
  if(Math.abs(R.v)<.018)return;
  r.started=true;jingle('start')
 }
 const c=r.road,a=r.other,look=onCourse(c,r.s+9),next=onCourse(c,r.s+3);
 const turn=clamp(Math.abs(wrap(look.kurs-next.kurs)),0,1.3);
 const top=hillLimit(climb(a.x,a.y,a.kurs))*r.enemy.pace/(1+turn*(r.id===1?.76:1.04));
 r.speed+=clamp(top-r.speed,-dt*9,dt*(r.speed<4?6.4:r.id===1?2.54:2.86));
 const old=r.s;
 r.s=Math.min(r.length,r.s+dt*r.speed);
 const pos=onCourse(c,r.s,.9*clamp((r.length-r.s-17)/80,.18,1));
 Object.assign(a,{x:pos.x,y:pos.y,kurs:a.kurs+wrap(pos.kurs-a.kurs)*Math.min(1,dt*11)});
 const progress=courseProgress(c,R);
 r.ride=Math.min(progress.at,r.gates[r.gate].s);
 const mark=r.gates[r.gate],dx=Math.cos(mark.kurs),dy=Math.sin(mark.kurs);
 const last=(R.vorX-mark.x)*dx+(R.vorY-mark.y)*dy,now=(R.x-mark.x)*dx+(R.y-mark.y)*dy;
 const lateral=Math.abs((R.y-mark.y)*dx-(R.x-mark.x)*dy);
 if(last<=0&&now>=0&&now>last&&lateral<3.65&&dist(R,mark)<4.2){
  if(r.gate===2){
   const f=-last/(now-last);
   return endDuel(old+f*dt*r.speed<=r.length?'win':'loss')
  }
  r.gate++;navigateTo(r.gates[r.gate]);jingle('pickup')
 }
 if(r.s>=r.length)return endDuel('loss');
 if((game.routeTime-=dt)<=0){route();game.routeTime=.07}
}
function raceStatus(){
 const r=game.race,bar=$('raceBar');bar.hidden=!r;
 if(!r)return;
 const gap=Math.round(r.ride-r.s);
 bar.textContent=r.started?(gap>=0?'1.':'2.')+' · '+(gap===0?tr("Kopf an Kopf","Neck and neck","Testa a testa"):Math.abs(gap)+' m '+(gap>=0?tr("vor ","ahead of ","davanti a "):tr("hinter ","behind ","dietro a "))+r.enemy.name)+' · '+Math.ceil(r.length-r.ride)+tr(" m bis Ziel"," m to finish"," m all’arrivo"):tr("Gas geben zum Start","Accelerate to start","Accelera per partire");
}
// Park the two riders across the actual start line. Traffic uses the
// gap between them. The third rider stays on the verge of a live duel.
function crewPosition(id,race=game.race){
 const side=id===1?1:-1;
 const m=streets.delfino;
 const q=m.at(m.crewAt,side*(race?2.55:2.49));
 return {x:q.x,y:q.y,kurs:D.startkurs-side*.055}
}
function drawCrew(projectY=(_,y)=>y){
 if(!game.club)return;
 const r=game.race,near=dist(R,game.club)<65;
 if(near){
  for(const id of [1,2]){
   if(r?.id===id)continue;
   const q=crewPosition(id,r);
   ctx.save();ctx.translate(q.x,projectY(q.x,q.y));ctx.rotate(q.kurs);
   ctx.scale(1.19,1.19);S1.cast(ctx,q.kurs,1.99,.735,.64);
   S1.draw(ctx,rivals[id].paint,0,id,0,true);ctx.restore()
  }
 }
 if(!r)return;
 for(let i=r.gate;i<3;i++){
  const q=r.gates[i];if(dist(q,R)>70)continue;
  ctx.save();ctx.translate(q.x,projectY(q.x,q.y));ctx.rotate(q.kurs);
  const c=i===2?'#fff5d6':'#ffce42';
  rect(-.42,-2.8,.84,5.6,0,'#1b1529');
  for(let j=0;j<14;j++)rect(j%2?-.4:0,-2.8+j*.4,.4,.4,0,c);
  for(let f of [-1,1]){dot(0,f*2.83,.38,ink);dot(0,f*2.83,.26,c)}
  ctx.restore()
 }
 ctx.save();ctx.translate(r.other.x,projectY(r.other.x,r.other.y));ctx.rotate(r.other.kurs);ctx.scale(1.24,1.24);
 dot(.08,.15,1.15,'#15213047');S1.draw(ctx,r.enemy.paint,0,r.id);ctx.restore()
}
function crewLabel(ox,oy,proj){
 const r=game.race;if(!game.club)return;
 const q=r?r.other:game.club;
 if(dist(R,q)>48)return;
 let x=(q.x-ox)*kam.z,y=(q.y-oy)*kam.z;
 if(proj){const t=proj(q.x,q.y,0);if(!t.visible&&dist(R,q)>7)return;x=t.x;y=t.y}
 if(x<0||x>vw||y<0||y>vh||(!r&&(y<185||dist(R,game.club)>13)))return;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.font='italic 900 13px system-ui';
 const w=r?64:124;
 x=clamp(x,w/2+4,vw-w/2-4);y-=r?36:Math.max(54,3.55*kam.z+19);
 if(Math.abs(x-(R.x-ox)*kam.z)<w/2+24&&Math.abs(y-(R.y-oy)*kam.z)<32)y=(R.y-oy)*kam.z-48;
 rect(x-w/2,y-13,w,25,5,'#181624',clubColor,1.6);ctx.fillStyle=clubColor;ctx.fillText(r?r.enemy.name.toUpperCase():'DELFINO  CREW',x,y+4);ctx.restore()
}
function paintMenu(){
 modal('Motorino S1','<div id="livery"><canvas width="248" height="510" id="scooter"></canvas><div id="swatches"></div></div>',pause);
 const choosePaint=i=>{
  window.motorinoPaint=i;save('paint',i);
  const g=$('scooter').getContext('2d');g.clearRect(0,0,248,510);g.drawImage(S1.plate(i),0,0);
  Array.from($('swatches').children).forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
 };
 S1.colors.forEach(([name,color],i)=>{
  const el=document.createElement('button');el.style.setProperty('--swatch',color);el.innerHTML='<i></i>'+name;
  el.onclick=()=>choosePaint(i);$('swatches').append(el)
 });
 choosePaint(window.motorinoPaint);button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary')
}
const garageParts=[
 {key:'grip',limit:2,price:8,title:tr('Sportreifen','Sport tyres','Gomme sportive'),
  hint:tr('Je Stufe besser lenken und kürzer bremsen','Tighter turns and shorter stops per level','Ogni livello migliora sterzata e frenata')},
 {key:'variator',limit:2,price:14,title:tr('Variomatik','Variator','Variatore'),
  hint:tr('Je Stufe +6 km/h und mehr Antritt','+6 km/h and quicker starts per level','+6 km/h e più scatto per livello')},
 {key:'secretUsed',limit:1,price:18,title:tr('Rennsatz','Racing kit','Kit da gara'),
  hint:tr('+12 km/h · Fahndung +1','+12 km/h · Wanted +1','+12 km/h · Ricerca +1')}
];
function garagePrice(){
 const part=garageParts.find(p=>p.key!=='secretUsed'&&game[p.key]<p.limit);
 return part?tr('ab '+part.price+' €','from €'+part.price,'da '+part.price+' €'):tr('Voll ausgebaut','Fully upgraded','Al massimo')
}
function tuningSummary(){
 const speed=Math.round(hillLimit(0,game.extra)*3.6),bonus=Math.round(game.extra*3.6);
 const levels=garageParts.filter(p=>!game.free||p.key!=='secretUsed').map(p=>'<span>'+p.title+' <b>'+Number(game[p.key])+'/'+p.limit+'</b></span>').join('');
 const grip=game.grip?tr(' · Lenkung +',' · Steering +',' · Sterzo +')+(game.grip*13)+tr(' % · stärkere Bremsen','% · stronger brakes','% · freni potenziati'):'';
 return '<div class="tuning"><div>'+levels+'</div><div>'+tr('Ebene','On level ground','In piano')+' <b>'+speed+' km/h (+'+bonus+')</b>'+grip+'</div></div>'
}
function garage(q){
 const secret=q.type==='secret';
 let open=true,revision=0;
 const active=()=>open&&game.screen==='panel'&&actionId===panel;
 const exit=()=>{if(!active())return;open=false;afterShop()};
 modal(secret?tr('Nachtservice','Night service','Servizio notturno'):q.name,
  '<canvas class="lokalkunst" id="lokalkunst" role="img" aria-label="'+tr('Werkstatt','Garage','Officina')+'"></canvas><div id="fitted" aria-live="polite"></div>',exit);
 const panel=actionId;
 ladenPoster($('lokalkunst'),q);
 const choices=garageParts.filter(part=>(part.key==='secretUsed')===secret)
  .map(part=>({part,el:button('',null,'choice upgrade')}));
 button(tr('Weiterfahren','Resume','Riprendi'),exit,'primary');
 // Keep the poster, scroll position and selected mission while fitting parts.
 function refresh(){
  const rev=++revision;
  $('fitted').innerHTML='<div class="workshopBalance">'+tr('Guthaben','Balance','Saldo')+' <b>'+spiel.geld+' €</b> · '+tr('Punkte bleiben erhalten','You keep your points','Conservi i punti')+'</div>'+tuningSummary();
  for(const {part,el} of choices){
   const {key,title,hint,price,limit}=part,n=Number(game[key]),full=n>=limit;
   el.disabled=full||spiel.geld<price;
   el.innerHTML='<span>'+title+' · '+n+'/'+limit+'<small>'+hint+'</small></span><b>'+(full?tr('Max.','Max','Max'):price+' €')+'</b>';
   el.onclick=event=>{
    if(!active()||rev!==revision||el.disabled||Number(game[key])>=limit||spiel.geld<price||event?.detail>1)return;
    geldSetzen(spiel.geld-price);
    if(secret){game.secretUsed=true;game.heat=Math.min(3,game.heat+1)}
    else game[key]++;
    // The physics engine expects m/s. Sum independent km/h levels before converting.
    game.extra=(6*game.variator+(game.secretUsed?12:0))/3.6;
    tonMotor?.variante('B');ton.variante='B';
    refresh();jingle('win')
   }
  }
 }
 refresh()
}
function city(){
 modal('Sambuca di Sicilia',tr("<canvas id=\"plan\"></canvas><p><small>Türkis · Du  &nbsp; Gelb · Ziel  &nbsp; Rot · Streifen<br>Orange · Werkstätten  &nbsp; Blau · Polizia<br>Mint · Bars  &nbsp; Koralle · Essen  &nbsp; Lila · Läden</small></p>","<canvas id=\"plan\"></canvas><p><small>Turquoise · You  &nbsp; Yellow · Destination  &nbsp; Red · Patrols<br>Orange · Garages  &nbsp; Blue · Police station<br>Mint · Bars  &nbsp; Coral · Food  &nbsp; Purple · Shops</small></p>","<canvas id=\"plan\"></canvas><p><small>Turchese · Tu  &nbsp; Giallo · Meta  &nbsp; Rosso · Pattuglie<br>Arancione · Officine  &nbsp; Blu · Polizia<br>Menta · Bar  &nbsp; Corallo · Cibo  &nbsp; Viola · Negozi</small></p>")+(game.race?'':jobSummary()),cont);
 const c=$('plan');c.width=860;c.height=640;const g=c.getContext('2d'),[x,y,X,Y]=kernBB,z=Math.min(794/(X-x),594/(Y-y)),u=430-(x+X)*z/2,v=320-(y+Y)*z/2;
 g.drawImage(miniBild,u,v,W*z,H*z);
 if(focus){g.beginPath();for(let q of game.guide)g.lineTo(u+q.x*z,v+q.y*z);g.lineWidth=7;g.strokeStyle=gold;g.stroke()}
 function mark(q,col,r){g.beginPath();g.arc(u+q.x*z,v+q.y*z,r,0,7);g.fillStyle=col;g.fill();g.lineWidth=3;g.strokeStyle=ink;g.stroke()}
 for(let q of muenzen)if(q.da)mark(q,'#ffe189',4);
 for(let q of places)mark(q,q.hue,6.8);
 for(let q of shops)mark(q,'#ff852a',11);
 for(let q of D.orte)if((q.t||q.typ)==='polizei')mark({x:q.c[0],y:q.c[1]},'#469eff',11);
 if(game.club)mark(game.club,clubColor,11);
 if(game.race)mark(game.race.other,'#ff577b',12);
 if(focus)mark(focus,gold,15);
 for(let q of game.cops)mark(q,'#ff4949',12);mark(R,'#56f7e4',14);
 if(game.race){
  button(tr("Weiterfahren","Resume","Riprendi"),cont,'primary');button(tr("Rennen abbrechen","Quit race","Abbandona gara"),()=>endDuel('cancel'),'choice');return
 }
 button(focus?tr("Weiter · ","Continue · ","Continua · ")+focus.name+' · '+game.meters+' m':tr("Weiterfahren","Resume","Riprendi"),cont,'primary');
 crewChoice();
 button(tr("Lokale & Läden · ","Food & shops · ","Locali e negozi · ")+places.length,()=>browseVenues(),'choice marketOpen');
 const meters=distancesFrom(R,shops),near=shops.slice().sort((a,b)=>meters.get(a)-meters.get(b))[0];
 function via(q){game.detour=q;game.shopLock=null;navigateTo(q);cont()}
 if(game.detour)button(tr("Umweg abbrechen","Cancel detour","Annulla deviazione"),afterShop);
 else{
 if(game.free)for(const o of game.sights)button('<span>'+o.name+'<small>'+(o.type==='lookout'?tr("Zum Aussichtspunkt","To the viewpoint","Al belvedere"):o.type==='view'?tr("Platzansicht","Square view","Vista sulla piazza"):tr("Tische im Freien","Outdoor tables","Tavoli all’aperto"))+'</small></span><b>'+Math.round(quota(o.x,o.y))+tr(" m ü. M.</b>"," m above sea level</b>"," m s.l.m.</b>"),()=>via(o),'choice');
 if(near)button(near.name+' · '+meters.get(near)+' m · '+garagePrice(),()=>via(near),'choice');
 if(!game.secretUsed&&!game.free&&game.secret)button(tr("Nachtservice · 18 € · Fahndung +1","Night service · 18 € · Wanted +1","Servizio notturno · 18 € · Ricerca +1"),()=>via(game.secret),'choice');
 }
}
function updateUI(){
 if(game.screen!=='run')return;
 boostUI();turnPreview();
 raceStatus();
 $('punkte').textContent=game.free?tr("Freie Fahrt","Free ride","Giro libero"):score()+tr(' P.',' pts',' pt');
 gradeHUD();shopUI();
 $('hud').classList.toggle('cruise',game.free);
 const hearts=game.free?0:game.lives;
 if(game.hearts!==hearts){
  game.hearts=hearts;
  $('herz').innerHTML=icon('heart').repeat(hearts)+icon('heart').replace('<svg ','<svg class="spent" ').repeat(5-hearts);
  $('herz').setAttribute('aria-label',hearts+tr(" von 5 Leben"," of 5 lives"," vite su 5"))
 }
 const extra=focus?.type==='stop'?tr("Automatischer Halt","Automatic stop","Sosta automatica"):focus?.type==='lookout'?tr("Zum Aussichtspunkt","To the viewpoint","Al belvedere"):focus?.type==='view'?tr("Platzansicht","Square view","Vista sulla piazza"):focus?.type==='cafe'?tr("Tische im Freien","Outdoor tables","Tavoli all’aperto"):focus?.type==='garage'?tr("Werkstatt","Garage","Officina"):'Tuning';
 let jobText=game.free?tr("Freie Fahrt","Free ride","Giro libero"):tr("Auftrag wählen","Choose a job","Scegli incarico");
 if(game.race)jobText=focus.name+tr("<small>Duell mit ","<small>Racing ","<small>Sfida con ")+game.race.enemy.name+'</small>';
 else if(focus?.type==='crew')jobText=tr("Delfino Crew<small>Zum Rennstart</small>","Delfino Crew<small>To the start</small>","Delfino Crew<small>Alla partenza</small>");
 else if(focus)jobText=focus.name+'<small>'+(game.detour?extra:(game.pickup?tr("Abholen","Pick up","Ritira"):tr("Liefern","Deliver","Consegna"))+' · '+game.job.name+' · '+payout(game.job.reward)+' €')+'</small>';
 if(game.jobText!==jobText){game.jobText=jobText;$('jobtext').innerHTML=jobText}
 $('job').toggleAttribute('data-blank',game.free&&!focus);
 $('job').style.setProperty('--progress',focus?clamp(100-100*game.meters/Math.max(1,game.trip),0,100)+'%':'0%');
 $('dist').textContent=focus?game.meters+' m':'';
 const safe=game.race?tr("Duell","Duel","Duello"):game.shield>0?tr("Schutz","Shield","Scudo"):game.grace>0?tr("Frei","Safe","Libero"):'';
 const bars=game.race?game.race.gate:Math.min(5,Math.max(game.cops.length,game.heat+Number(game.cops.length>0))+Number(!!game.pursuit));
 const status=(safe||tr("Fahndung","Wanted","Ricerca"))+'<span class="bars">'+'<i class="on"></i>'.repeat(bars)+'<i></i>'.repeat((game.race?3:5)-bars)+'</span>';
 if(game.status!==status||game.statusCops!==game.cops.length||game.statusHeat!==game.heat){
  game.statusCops=game.cops.length;game.statusHeat=game.heat;
  $('alarm').classList.toggle('safe',!!safe);$('alarm').innerHTML=game.status=status;
  $('alarm').setAttribute('aria-label',game.race?bars+tr(" Tore durchfahren"," gates passed"," porte superate"):safe||game.cops.length+tr(" Streifen, Fahndung "," patrols, Wanted "," pattuglie, Ricerca ")+game.heat)
 }

}
// Der Name wird nur auf ausdrücklichen Wunsch an die zentrale Liste gesendet.
function endPanel(){
 const result=game.row;
 modal(game.endReason,(game.lives===0?lifeArt():'')+
  '<div class="result">'+result.score+tr(' Punkte',' points',' punti')+'</div><p>'+result.cash+' € · '+result.done+' '+(result.done===1?tr('Lieferung','delivery','consegna'):tr('Lieferungen','deliveries','consegne'))+' · '+spiel.gesammelt+tr(' Münzen',' coins',' monete')+'</p>'+
  '<label for="alias">'+tr('Spielername','Player name','Nome giocatore')+'</label><input id="alias" maxlength="24" type="text" autocomplete="nickname" enterkeyhint="done" spellcheck="false" aria-describedby="feedback" placeholder="'+tr('Spitzname, 2–24 Zeichen','Nickname, 2–24 characters','Soprannome, 2–24 caratteri')+'"><div id="feedback" role="status"></div>');
 const field=$('alias'),message=$('feedback');
 field.value=game.draft;
 field.oninput=()=>{game.draft=field.value;game.error='';message.textContent=''};
 const saved=tr('Auf diesem Gerät gespeichert.','Saved on this device.','Salvato su questo dispositivo.');
 const unavailable=tr('Gerätespeicher nicht verfügbar.','Device storage unavailable.','Memoria locale non disponibile.');
 const success=tr('Online eingetragen.','Published online.','Punteggio pubblicato.');
 const pending=tr('Wird gesendet …','Sending …','Invio in corso …');
 function saveName(){
  const name=Scores.clean(field.value);
  if(!Scores.valid(name)){
   message.textContent=tr('2–24 Zeichen mit Buchstaben oder Zahlen. Erlaubt sind auch Leerzeichen, Punkt, Bindestrich, Unterstrich und Apostroph.','Use 2–24 characters including letters or numbers. Spaces, dots, hyphens, underscores and apostrophes are allowed.','Usa 2–24 caratteri con lettere o numeri. Sono ammessi spazi, punti, trattini, trattini bassi e apostrofi.');
   field.focus();return false
  }
  game.draft=field.value=result.name=name;
  game.stored=save('records',records);save('player',name);
  message.textContent=game.stored?saved:unavailable;field.blur();return true
 }
 const local=button(tr('Namen lokal speichern','Save name locally','Salva nome sul dispositivo'),saveName,'choice');
 local.id='saveName';
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();saveName()}};
 message.textContent=game.sent?success:game.busy?pending:game.error||(!game.stored?unavailable:result.name?saved:'');
 if(Scores.enabled){
  const hint=document.createElement('p');hint.className='notice';
  hint.textContent=tr('Online sind Name und Punkte öffentlich. Verwende einen Spitznamen.','Your name and score will be public online. Use a nickname.','Nome e punteggio saranno pubblici online. Usa un soprannome.');
  $('card').append(hint);
  const post=button(game.sent?success:tr('Online eintragen','Post score online','Pubblica punteggio'),async()=>{
   if(game.busy||game.sent||!saveName())return;
   game.busy=true;game.error='';post.disabled=local.disabled=field.disabled=true;
   message.textContent=pending;
   try{await game.submit({...result});if(game.row===result)game.sent=true}
   catch(e){if(game.row===result)game.error=e.message==='no_run'?
    tr('Runde offline gestartet. Online ab der nächsten verbundenen Runde.','Started offline. Connect before the next run.','Partita iniziata offline. Collegati prima della prossima partita.'):
    tr('Keine Bestätigung. Erneut mit demselben Namen versuchen.','No confirmation. Retry with the same name.','Nessuna conferma. Riprova con lo stesso nome.')}
   if(game.row===result){game.busy=false;if(game.screen==='panel'&&field===$('alias'))endPanel()}
  },'choice');post.id='postScore';
  post.disabled=local.disabled=field.disabled=game.sent||game.busy
 }
 button(tr('Noch eine Runde','Play again','Gioca ancora'),()=>{game.ended=false;launch(false);tonMotor?.lautstaerke(ton.an?.68:0)},'primary');
 button(tr('Bestenliste','Leaderboard','Classifica'),()=>ranks(endPanel,game.sent));
 button(tr('Hauptmenü','Main menu','Menu principale'),home,'choice')
}
function ranks(from=home,online=Scores.enabled){
 modal(tr('Bestenliste','Leaderboard','Classifica'),'<p><b>Top 10 · '+(online?'Online':tr('Auf diesem Gerät','On this device','Su questo dispositivo'))+'</b></p><ol id="list" aria-live="polite"></ol>',from);
 const list=$('list'),id=actionId;
 function draw(rows){
  list.textContent=rows.length?'':tr('Noch keine Einträge.','No scores yet.','Nessun punteggio.');
  rows.slice(0,10).forEach((r,i)=>{
   const li=document.createElement('li'),label=document.createElement('span'),val=document.createElement('b');
   label.textContent=(i+1)+'. '+(r.player_name||r.name||tr('Gast','Guest','Ospite'));
   val.textContent=String(r.score);
   li.append(label);li.append(val);list.append(li)
  })
 }
 if(online){
  list.textContent=tr('Lädt …','Loading …','Caricamento …');
  Scores.top().then(rows=>{if(id===actionId)draw(rows)}).catch(()=>{
   if(id!==actionId)return;
   list.textContent=tr('Online-Liste nicht erreichbar.','Online leaderboard unavailable.','Classifica online non disponibile.');
   button(tr('Erneut versuchen','Retry','Riprova'),()=>ranks(from,true),'choice')
  })
 }else draw(records);
 if(Scores.invalid){const p=document.createElement('p');p.textContent=tr('Online-Konfiguration prüfen.','Check online configuration.','Verifica configurazione online.');$('card').append(p)}
 if(Scores.enabled)button(online?tr('Lokale Liste','Local scores','Classifica locale'):tr('Online-Liste','Online scores','Classifica online'),()=>ranks(from,!online),'choice');
 button(tr('Zurück','Back','Indietro'),from,'primary')
}
$('play').onclick=()=>launch(false);$('free').onclick=()=>launch(true);
$('help').onclick=()=>help();$('ranks').onclick=()=>ranks();$('audio').onclick=soundToggle;$('pause').onclick=pause;$('stadt').onclick=city;
$('job').onclick=()=>game.free||game.detour||game.race?city():contracts();
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT')return;
 if(e.code==='Escape'||e.code==='KeyP'){if(game.screen==='run')pause();else if(game.screen==='panel')back();return}
 if(e.code==='KeyT'&&!e.repeat)soundToggle();
 if(game.screen==='home'&&e.code==='Enter'&&e.target===document.body)launch(false);
 if(game.screen!=='run')return;
 if(e.code==='KeyM')city();if(e.code==='KeyR')pause();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.screen==='run')pause()});
window.addEventListener('blur',()=>{if(game.screen==='run')pause()});
window.addEventListener('resize',()=>{if(game.screen==='panel'&&document.body.classList.contains('home'))poster()});
soundState();

let hillside=null,failed3D=false,perspective=!!window.SR3D&&load('overheadRelief',true);
start();
})();
