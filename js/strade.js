/* Sambuca Roller 7.18. World metres, +Y south. Street order is that of
   daten/sambuca.js (OpenStreetMap, ODbL). Profiles measured relative to
   street axes on the 2019/2022 regional orthoimagery. No imagery in game. */
'use strict';
window.SR_STRADE=function(D){
 const roads=D.strassen,{hypot:H,sin,cos}=Math;
 const profiles=new Map(),bays=[],paint=[],sidewalks=[];
 const pointKey=(x,y)=>x+','+y;
 function line(p){
  let s=0;const path=[];
  for(let i=2;i<p.length;i+=2){
   const x=p[i-2],y=p[i-1],dx=p[i]-x,dy=p[i+1]-y,l=H(dx,dy);
   if(l<.001)continue;
   path.push({x,y,h:s,l,u:dx/l,v:dy/l});s+=l
  }
  function at(h,z=0){
   const t=path.find(q=>q.h+q.l>=h)||path.at(-1),d=h-t.h;
   return {x:t.x+t.u*d-t.v*z,y:t.y+t.v*d+t.u*z,u:t.u,v:t.v}
  }
  function near(x,y){
   let best=Infinity,hit;
   for(const a of path){
    const dx=x-a.x,dy=y-a.y,r=Math.max(0,Math.min(a.l,dx*a.u+dy*a.v)),
          d=(dx-r*a.u)**2+(dy-r*a.v)**2;
    if(d<best){best=d;hit={h:a.h+r,z:dy*a.u-dx*a.v,d:Math.sqrt(d)}}
   }
   return hit
  }
  return {at,near,length:s,path}
 }
 // The old axis passed through the angled parking strip. Shift *shared*
 // points once for road, turns, navigation, coins and the traffic graph.
 const original=line(roads[104].p),moved=new Map();
 const control=[[0,0],[100,4.35],[116,4.80],[175,5.25],[250,6.65],[345,6.82],[406,6.32],[464,5.72],[502,5.08],[554,4.96],[618,4.15],[656,3.8],[685,1.8],[698,0]];
 function shift(s){
  for(let i=1;i<control.length;i++){
   const [b,j]=control[i],[a,k]=control[i-1];
   if(s<=b)return k+(j-k)*(s-a)/(b-a)
  }
  return 0
 }
 const orig=roads[104].p;
 for(let i=2;i<orig.length-2;i+=2){
  const x=orig[i],y=orig[i+1],d=shift(original.near(x,y).h);
  moved.set(pointKey(x,y),[+(x-.699*d).toFixed(2),+(y-.715*d).toFixed(2)])
 }
 function rebase(p){
  for(let i=0;i<p.length;i+=2){
   const v=moved.get(pointKey(p[i],p[i+1]));if(v){p[i]=v[0];p[i+1]=v[1]}
  }
 }
 for(const r of roads)rebase(r.p);
 D.graph.knoten.forEach(rebase);
 D.graph.kanten.forEach(e=>rebase(e.p));
 roads[104].b=5.8;roads[446].b=6.1;
 // Warm pink paving on the Corso. Delfino has a narrow raised edge even
 // where the old proximity-to-houses heuristic left a bare green verge.
 const asphalt=[4,15,19,179,184,185,306,446];
 for(const i of asphalt)roads[i].material='asphalt';
 // On Via Vassalli the light old-town section gives way to a smoother
 // carriageway near the eastern junction, leaving the route continuous.
 roads[92].asphaltFrom=16;
 // The last approach of Madrice joins the asphalt at the Delfino fork.
 roads[177].asphaltFrom=10;
 
 function profile(id,left,right){
  const r=roads[id],q=line(r.p);
  q.id=id;q.radius=r.b/2;q.left=left;q.right=right;
  profiles.set(id,q);r.streetId=id;
  if(left||right)sidewalks.push(q);
  return q
 }
 const corso=profile(104,4.75,8.35),gramsci=profile(2,3.5,3.55),delfino=profile(446,.76,4.16);
 // A single, unrounded arclength origin ties the on-road formation, spawn,
 // map pin, race, respawn and traffic clearance to the real road centre.
 // From the old meeting point halfway along this road, travel half
 // the remaining distance to the shared vertex with Via Delfino.
 const oldMeet=delfino.length/2;
 delfino.crewAt=oldMeet+(delfino.length-oldMeet)/2;
 const origin=delfino.at(delfino.crewAt);
 D.start=[origin.x,origin.y];
 D.startkurs=Math.atan2(origin.v,origin.u);
 for(const i of [4,19,26,53,77,92,174,179,192,225,245,285,306,341,471,491,524])profile(i,1.58,1.58);
 // h = metres from the beginning of a way, z = signed lateral displacement.
 // The start and end gaps leave access to side streets, cafés and driveways.
 // Offset ribbons may differ on the two sides. The joint normal bisects
 // adjacent segments so the pavement stays closed around each turn.
 const walks=sidewalks.map(q=>{
  const out=[],back=[];
  for(let i=0;i<=q.path.length;i++){
   const a=q.path[Math.max(i-1,0)],b=q.path[Math.min(i,q.path.length-1)];
   let x=b.x,y=b.y;if(i===q.path.length){x+=b.u*b.l;y+=b.v*b.l}
   const den=Math.max(.84,1+a.u*b.u+a.v*b.v),u=(a.u+b.u)/den,v=(a.v+b.v)/den;
   out.push(x+v*(q.radius+q.left),y-u*(q.radius+q.left));
   back.unshift(x-v*(q.radius+q.right),y+u*(q.radius+q.right))
  }
  return {p:out.concat(back),id:q.id}
 });
 const runs=[];
 function row(id,side,angle,intervals,rate,lined=false){
  const q=profiles.get(id),rad=angle*Math.PI/180,step=angle?2.54/Math.abs(sin(rad)):5.72;
  for(const [a,b] of intervals){
   const run={id,side,a,b,angle,lined,rate,list:[]};
   for(let h=a+step/2;h<b-.4;h+=step){
    const {x,y,u,v}=q.at(h,side*(q.radius+(angle?2.57:1.13)));
    const k=Math.atan2(v,u)+(angle?side*rad:side===1?0:Math.PI);
    // Taller south wall at the sports ground. Keep each car within
    // its original marked bay, slightly closer to the front of the stall.
    const inset=id===285&&angle===86&&(h>72&&h<78||h>97&&h<99)?.26:0;
    const spot={x:x-inset*cos(k),y:y-inset*sin(k),k,id,h,side,step,angle,lined,rate,run};
    run.list.push(spot)
   }
   runs.push(run)
  }
 }
 // Lower approach, then the continuous uphill row with islands at the junctions.
 // Offset rows on the inside of a bend cover less ground than their road
 // centreline. Split them at the changes of bearing instead of carrying the
 // same spacing through the turn (Corso, D’Acquisto and Berlinguer).
 row(104,1,58,[[12,108],[128,140],[149,170],[177,182],[190,199],[207,212],[221,236],[244,263],[272,293],[301.7,321.8],[330,343],[350,371],[386,402],[412,423],[435,459],[467,487],[513,555],[555.7,559],[570,611],[626,666],[667,677]],.65,true);
 row(2,-1,0,[[21,36],[83,104],[183,212],[217,296],[311,445],[474,483],[565,583],[612,648],[671,689],[708,732]],.64);
 row(2,1,0,[[22,38],[50.3,103],[182,198],[222,279],[312,346],[365,417],[424,446],[472,483],[494,503],[517,544],[607,640],[665,688]],.45);
 row(446,1,0,[[27,51],[76,99],[117,151],[187,206],[211,256],[263,311],[318,362]],.38);
 row(77,-1,0,[[122,144]],.42);
 row(4,1,0,[[9,68]],.45);row(4,-1,0,[[14,35],[35,41],[43,61]],.49);
 row(19,-1,59,[[9,46],[55,96]],.45,true);row(19,1,84,[[5,18]],.46,true);
 row(26,1,64,[[6,26]],.45,true);
 row(53,-1,60,[[7,24]],.52,true);row(53,1,59,[[8,23]],.49,true);row(53,-1,0,[[30,59]],.49);
 row(174,-1,0,[[51,83]],.46);
 row(192,1,88,[[201,249],[254,264.5],[272.3,285],[296.5,327],[329.4,337]],.36,true);
 row(225,-1,0,[[24,59],[94,121],[132,180],[195,241],[277,311],[323,348]],.44);
 row(245,-1,82,[[45,57]],.42,true);
 row(285,1,86,[[61,99]],.43,true);row(285,1,0,[[105,146],[158,208]],.42);
 row(306,1,0,[[19,83]],.45);row(524,1,60,[[32,83]],.42,true);
 // Exclude the old parallel candidates in the three re-surveyed corridors.
 function replaced(x,y){
  return corso.near(x,y).d<11.2||original.near(x,y).d<7.7||
   gramsci.near(x,y).d<13||delfino.near(x,y).d<9
 }
 function stripe(x,y,X,Y,w,color){
  const l=H(X-x,Y-y);if(l<.02)return;
  const u=(X-x)/l*w/2,v=(Y-y)/l*w/2;
  paint.push({p:[x-v,y+u,X-v,Y+u,X+v,Y-u,x+v,y-u],color})
 }
 function streetMark(q,a,b,d,e,width,color){
  const p=q.at(a,d),r=q.at(b,e);stripe(p.x,p.y,r.x,r.y,width,color)
 }
 // Piazza Baldi Centellis. The two sides of the fan-shaped forecourt
 // follow the fronts, not the bend of way 174. Approximate wall offsets
 // from the 2019/22 orthophotos and clips 1 (00:50) and 3 (00:10).
 const baldiSquare=[1663.1,734.2,1677.9,730.5,1686.7,728.4,1697.2,720.4,
  1704.9,719.9,1704.4,728.7,1695.4,735.95,1673.1,755.2,1665,739.5];
 // Unmarked hardstandings. Select by footprint, not by raw array index
 // (the map loader removes several obsolete features). The far western
 // parcel lies outside the playable area. No generated rows there.
 const lotSurfaces=D.flaechen.filter(f=>f.t==='parking'&&f.p[0]>700).map(f=>f.p);
 const postal=profile(230,0,0),eastLot=profile(516,0,0);
 roads[230].material=roads[516].material='concrete';
 // Short flush apron to Via Guasto, stopping before the zebra crossing.
 lotSurfaces.push([789,1384.5,855,1363.7,856.2,1368.3,790.3,1389.2]);
 function lotParking(canPark){
  function freeSpot(q,x,y,k,rate,angle=0){
   const {h,z}=q.near(x,y),c=cos(k),s=sin(k);
   const spot={x,y,k,id:q.id,h,side:Math.sign(z),step:angle?2.54:5.72,angle,rate};
   const corner=(a,b)=>[x+a*c-b*s,y+a*s+b*c];
   // Keep the entire footprint clear of the service lane, including bends.
   for(const a of [-2.12,0,2.12])for(const b of [-1.04,1.04])
    if(q.near(...corner(a,b)).d<q.radius+.12)return;
   if(!canPark(spot))return;
   spot.p=[...corner(-2.22,-1.07),...corner(2.22,-1.07),...corner(2.22,1.07),...corner(-2.22,1.07)];
   bays.push(spot)
  }
  // 2019: isolated vehicles at the margins. 2022: virtually empty.
  // Leave the large centre, turn and both approaches entirely free.
  for(const t of [4.1,10.8])
   freeSpot(postal,1591+.417*t+.909*4.25,484+.909*t-.417*4.25,1.14,.36);
  freeSpot(eastLot,1621.9,485.0,-.415,.27);
  freeSpot(eastLot,1627.6,482.36,-.415,.24);
  // North side of the sports grounds road. Small groups in gaps between
  // trees visible in the 2022 imagery, no lines or continuous row.
  for(const x of [813.1,815.7,818.3,842.6,845.2,847.8])
   freeSpot(profiles.get(285),x,1396.65-(x-748.25)*.3176,1.263,.42,90)
 }
 function baldiParking(canPark){
  const q=profiles.get(174);
  function stall(x,y,k,side,angle,rate){
   const h=q.near(x,y).h,step=angle?2.54:5.72;
   const spot={x,y,k,id:174,h,side,step,angle,rate};
   if(!canPark(spot))return;
   const c=cos(k),s=sin(k),l=angle?2.28:2.73,w=angle?1.19:1.08;
   const corner=(a,b)=>[x+a*c-b*s,y+a*s+b*c];
   spot.p=[...corner(-l,-w),...corner(l,-w),...corner(l,w),...corner(-l,w)];
   bays.push(spot)
  }
  // Two pairs facing the church. Leave the diagonal footway (144)
  // between them free, including the landing at the side portal.
  for(const x of [1665.37,1667.85,1676.45,1678.94])
   stall(x,734.6-.25*(x-1671),Math.atan2(-4,-1),-1,90,.72);
  // Opposite frontage of building 1077968006. No painted dividers.
  for(const x of [1682.7,1687.1,1691.5,1695.9,1700.3])
   stall(x,753.4-(x-1672.7)*(20.6/23.9),Math.atan2(-20.6,23.9),1,0,.39)
 }
 // Parked cars are static obstacles. The paint and pavement are independent
 // of occupancy, so empty stalls stay legible in both views and on restarts.
 function layout(canPark){
  for(const run of runs){
   const q=profiles.get(run.id),side=run.side,depth=run.angle?4.99:2.16;
   let last=null;
   for(const s of run.list){
    if(!canPark(s)){last=null;continue}
    const h=s.h,r=q.radius-.06,m=s.step/2,lean=run.angle?2.13/Math.tan(run.angle*Math.PI/180):0;
    const start=h-m,stop=h+m;
    const pt=(a,d)=>{let {x,y}=q.at(a,side*d);return [x,y]};
    const p=[...pt(start-lean,r-.3),...pt(stop-lean,r-.3),...pt(stop+lean,r+depth),...pt(start+lean,r+depth)];
    bays.push({x:s.x,y:s.y,k:s.k,id:s.id,h,side,step:s.step,angle:s.angle,rate:s.rate,p});
    if(run.lined){
     const line=a=>streetMark(q,a-lean,a+lean,side*(r+.18),side*(r+depth-.17),.115,0xffefd0);
     if(!last)line(start);line(stop);
     streetMark(q,start+lean,stop+lean,side*(r+depth-.17),side*(r+depth-.17),.096,0xf5ebd7)
    }
    last=s
   }
  }
  baldiParking(canPark);lotParking(canPark);
  // Slender outer edging of the continuous, northwestern Delfino walk.
  // Leave the opening for Via Accursio Miraglia clear.
  for(const {h,l} of delfino.path)for(let f=h;f<h+l;f+=1.38){
   if(f<7||Math.abs(f-169)<5.2||f>363)continue;
   const e=Math.min(f+1.35,h+l);
   if(e-f<.07)continue;
   streetMark(delfino,f,e,7.15,7.15,.42,0x775f4d);
   streetMark(delfino,f,e,7.13,7.13,.205,0xffedc4)
  }
  for(const h of [488,655])for(let j=-3;j<=3;j++){
   const a=gramsci.at(h-1.42,j*1.03),b=gramsci.at(h+1.42,j*1.03);
   stripe(a.x,a.y,b.x,b.y,.48,0xfff3d9)
  }
  for(const h of [111,380,495,508,619]){
   for(let j=-2;j<=2;j++){
    const a=corso.at(h-1.42,j*1.03),b=corso.at(h+1.42,j*1.03);
    stripe(a.x,a.y,b.x,b.y,.49,0xfff3d9)
   }
  }
 }
 return {walks,corso,original,gramsci,delfino,profiles,bays,paint,sidewalks,replaced,layout,baldiSquare,lotSurfaces}
};
