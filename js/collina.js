/* Sambuca Roller 7.9 · North-up orthographic camera, metres, +Y south, +Z up.
   Geometry is projected and depth-tested in raster.ts. No external runtime. */
'use strict';
window.SR3D=function({D,ctx,buf,quota,climb,clamp,hash,game,R,kam,spiel,roofs,pattern,roofTexture,flatRoof,trees,drawTree,coveredAt,passagen,belfry,inside,gateData,roofScene,roofAt,cityEdge,roads,driveable,roadWidth,occupiedAt}){
 const MB=1048576,pi=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
 const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 let core,fast=false;
 try{
  if(typeof WebAssembly!=='undefined'){
   core=new WebAssembly.Instance(new WebAssembly.Module(bytes(SR_RASTER))).exports;fast=true
  }
 }catch{}
 if(!core)core=window.SR_PORTABLE();
 const memory=core.memory.buffer,delta=new Int8Array(1100*1100);
 const parts=[new Uint8Array(memory,MB,16*MB),new Uint8Array(memory,41*MB,4*MB),delta];
 let layer=0,map=parts[0];
 const bin=atob(SR_GROUND);
 let offset=0;
 for(let i=0;i<bin.length;){
  const c=bin.charCodeAt(i++);let n=bin.charCodeAt(i++);
  if(!n){n=bin.charCodeAt(i)|(bin.charCodeAt(i+1)<<8);i+=2}
  map.fill(c,offset,offset+n);offset+=n;
  if(offset===map.length){map=parts[++layer];offset=0}
 }
 if(layer!==3||offset!==0)throw Error('Ground map length');
 // Build textures from the same material library as the map.
 const atlas=new Uint8Array(memory,17*MB,8*MB);
 function tex(i,f){
  const a=buf(128);f(a);atlas.set(a.getImageData(0,0,128,128).data,i*65536)
 }
 const colors=['#f1cd98','#dca676','#b99b80','#f3d9ac','#c68c61','#ceaa86','#dda081','#c9b797','#d8b287','#edc68e'];
 const woods=['#295248','#4a5740','#753829','#395566','#475452','#603f30'];
 function plaster(g,n){
  let seq=500+n*80,rnd=()=>hash(seq++),base=colors[n%10],wood=woods[(n*7)%6];
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const band=(y,h,a,b,c)=>{box(0,y,128,h,a);box(0,y,128,1.8,b);box(0,y+h,128,2,c)};
  const arch=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,[r,r,0,0]);g.fill()};
  box(0,0,128,128,base);
  if(n%4===0||n===30)for(let y=0;y<128;y+=10){
    box(0,y,128,1,'#61413760');
    for(let x=(y%20?0:-10);x<128;x+=22){
     box(x,y,21,10,rnd()>.5?'#331b2715':'#ffeeb539');box(x,y,1,10,'#57392b50')
    }
  }
  for(let i=0;i<820;i++){
   let x=rnd()*128,y=rnd()*128;
   box(x,y,rnd()*4,rnd()*5,i%2?'#452f3117':'#fff3c723')
  }
  for(let i=0;i<70;i++)box(128*rnd(),100+rnd()*24,3+rnd()*12,10*rnd(),'#64413520');
  const aged=g.createLinearGradient(0,0,0,128);aged.addColorStop(0,'#2d122578');aged.addColorStop(.21,'#642f1602');aged.addColorStop(.83,'#25142200');aged.addColorStop(1,'#37212f5f');
  box(0,0,128,128,aged);band(0,5,'#92694e','#ffde9e','#342029');
  if(n>=20&&n<30)return;
  const door=n>=10,shape=n%4,wide=door?58:44,ht=door?93:64,x=64-wide/2,y=door?34:29,r=door||n===30?wide*.49:0;
  arch(x+1,y+1,wide+14,ht+9,r+4,'#2918256b');
  arch(x-6,y-6,wide+12,ht+10,r+4,'#674535');
  arch(x-5,y-5,wide+10,ht+9,r+4,'#ffe3ae');
  arch(x-2,y-2,wide+4,ht+4,r+2,'#947055');
  arch(x,y,wide,ht,r,'#211d26');
  if(n===30){
   box(61,42,6,16,'#a5844e');arch(52,54,24,17,12,'#ba8342');box(49,70,30,4,'#efbb53');box(62,74,4,5,'#654830');return
  }
  let top=y+(r?20:4);
  if(door){
   box(x+3,top,wide-6,ht-20,wood);box(63,top,2,ht-20,'#251c23');
   for(let j=0;j<2;j++)for(let k=0;k<2;k++){
    box(39+j*27,top+4+k*34,22,29,'#251b22aa');box(40+j*27,top+6+k*34,20,27,wood);box(40+j*27,top+6+k*34,19,1,'#eeaa5f')
   }
   box(58,top+30,4,4,'#deb165');band(121,5,'#756355','#efce9e','#281827')
  }else{
   box(x+3,top,wide-7,ht-8,'#233443');
   box(x+5,top+2,10,ht-12,shape===1?'#e4be85':'#78909a');
   box(64,top,2,ht-8,'#e1c49b');box(x+1,top+26,wide-3,2,'#ccb697');
   for(let a of shape===2?[44,65]:[x-20,x+wide+2]){
    box(a+3,y+3,20,ht+2,'#34233199');box(a,y,19,ht,wood);box(a,y,1,ht,'#dfba74');
    for(let k=4;k<62;k+=5){box(a+2,y+k,15,2,'#152625aa');box(a+2,y+k+2,15,1,'#fcdfa04f')}
   }
   box(x-12,y+ht+6,wide+25,6,'#28142295');box(x-13,y+ht+2,wide+26,5,'#ffe3ad');
   if(n%2){
    box(24,78,80,4,'#271a21');box(22,99,86,4,'#37272c');
    for(let j=26;j<=102;j+=6)box(j,79,2,21,'#211c23');
    if(shape===3)for(let j=0;j<28;j++)box(29+rnd()*51,69+rnd()*10,5,5,j%3?'#3b5f27':'#c22f47')
   }
  }
 }
 for(const [i,m] of ['','grass','walk','asphalt','paving_stones','cobblestone','concrete','dirt','walk','concrete','walk'].entries()){
  if(!i)continue;
  tex(i,g=>{
   g.fillStyle=pattern(g,m,20);g.fillRect(0,0,128,128);
   if(i>=8){g.fillStyle=['#fff5ce62','#211929b5','#ffe6a9ac'][i-8];g.fillRect(0,0,128,128)}
  })
 }
 for(let i=0;i<5;i++){
  tex(16+i,g=>{g.scale(128/Math.round(17*(i===4?.57:.68)*14),128/183);g.fillStyle=roofTexture(g,i===4?1:0,17,i);g.fillRect(0,0,212,190)});
  tex(21+i,g=>{g.scale(2/3,2/3);flatRoof(g,18,[4719,4720,4721,4722,4736][i],-2,-2,196,196,true)})
 }
 for(let i=0;i<=30;i++)tex(30+i,g=>plaster(g,i));
 // One bay per material. A balcony door is taller than a window and has a sill
 // level with the projecting slab. Slatted shutters and stone reveals are local.
 function bay(g,i,kind){
  const base=colors[i],wood=woods[(i*7)%6],stone=['#e2bf8b','#eaceaa','#e5c396','#f3dfb6'][i%4];
  const b=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const round=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,[r,r,0,0]);g.fill()};
  plaster(g,20+i);
  if(kind==='garage'){
   b(8,19,112,109,'#765c49');b(10,21,108,107,stone);b(15,26,98,102,'#31262b');
   const c=['#696960','#8e948c','#61615d','#455956','#746257'][i%5];
   for(let j=29;j<122;j+=8){b(18,j,92,7,c);b(18,j,92,1.5,'#efe7d275')}
   b(18,28,92,9,'#17172580');b(54,93,18,4,'#352e29');b(14,122,102,6,'#aea08f');return
  }
  if(kind==='attic'){
   b(0,8,128,6,'#735340');b(0,10,128,2,stone);
   b(35,47,58,50,stone);b(39,51,50,41,'#4e382f');b(43,56,42,36,'#1d2226');b(62,55,4,36,wood);
   b(33,94,62,7,'#70513c');b(33,92,62,4,stone);return
  }
  const store=kind==='shop',royal=kind==='palace',w=store?92:royal?47:53,x=64-w/2;
  const y=store?27:23,rad=store&&i%3!==0?w/2:0;
  if(royal){
   for(let n=0;n<128;n+=22){b(0,n,128,2,'#48372a99');b(n%4?30:92,n,2,22,'#60453687')}
   b(22,9,84,7,'#65432e');b(20,7,88,5,'#ffe5bc');b(25,11,78,3,'#b08756')
  }
  round(x-8,y-7,w+17,132-y,rad+5,'#39262890');
  round(x-7,y-7,w+14,129-y,rad+4,stone);
  round(x-3,y-3,w+6,127-y,rad+1,'#886345');
  round(x,y,w,124-y,rad,'#1d1b23');
  const top=y+rad+3;
  b(x+3,top,w-6,119-top,wood);
  for(const u of [x+6,66]){
   b(u,top+3,w*.5-10,100-top,store?'#27383b':'#35434a');
   b(u,top+3,w*.5-11,6,'#18232b');b(u+2,top+8,4,88-top,'#8dacac');
   b(u,top+24,w*.5-10,3,royal?wood:'#ebd2aa')
  }
  b(62,top,4,115-top,wood);b(59,85,4,5,'#e8c874');
  if(store){
   b(x-6,120,w+12,6,stone);
   for(let j=0;j<5;j++)b(x+6+j*(w-20)/4,34+j%2*4,7,2,'#f3d09e');
   b(12,9,104,11,'#443531');b(12,9,104,2,'#ecce8a');return
  }
  const closed=i===3||i===8;
  for(const u of closed?[x,64]:[x-26,x+w+3]){
   b(u+3,y+3,25,96,'#28141a99');b(u,y,24,94,wood);
   b(u,y,2,94,'#cebb94');b(u+22,y,2,94,'#241820');
   for(let j=4;j<91;j+=6){b(u+3,y+j,18,3,'#122229a3');b(u+3,y+j+3,18,1.2,'#faedbc66')}
  }
  b(x-9,118,w+18,5,stone);
  if(!royal&&i%3===0){b(9,12,16,5,'#533826');b(103,14,16,4,'#795a40')}
 }
 for(let i=0;i<10;i++){
  tex(62+i,g=>bay(g,i,'door'));tex(72+i,g=>bay(g,i,'garage'));tex(82+i,g=>bay(g,i,'shop'))
 }
 tex(92,g=>bay(g,4,'palace'));tex(93,g=>bay(g,4,'attic'));tex(94,g=>bay(g,0,'palace'));
 // The openings are transparent. Against bright limestone real rails cast a second row of shadows.
 for(let i=0;i<6;i++)tex(95+i,g=>{
  const col=['#282125','#343337','#252124','#42534e','#343533','#303338'][i];
  const rod=(x,y,w,h)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  rod(0,1,128,9);rod(0,111,128,7);
  for(let j=1;j<=128;j+=16){
   rod(j,6,5.3,112);
   if(i%3===0){
    g.beginPath();g.ellipse(j+9,60,6,39,0,0,2*pi);g.lineWidth=3.4;g.strokeStyle=col;g.stroke()
   }
  }
  if(i%3===1){rod(0,34,128,5);rod(0,87,128,5)}
  if(i===2){rod(0,15,128,14);rod(0,69,128,6)}
  rod(0,0,6,128);rod(122,0,6,128)
 });
 tex(101,g=>{
  g.fillStyle='#775040';g.fillRect(0,0,128,128);g.fillStyle='#f6d6a5';g.fillRect(4,4,120,120);
  g.fillStyle='#ebede2';g.fillRect(10,10,108,108);
  g.translate(64,64);g.fillStyle='#32292c';
  for(let j=0;j<12;j++){g.fillRect(-3,-48,6,12);g.rotate(pi/6)}
  g.rotate(-.97);g.fillRect(-3,-30,6,35);g.rotate(1.81);g.fillRect(-3,-40,6,44)
 });
 tex(102,g=>{
  plaster(g,24);
  for(const [x,y,r,c] of [[5,5,59,'#633820'],[8,7,56,'#e6b778'],[15,16,49,'#31201d'],[19,23,45,'#4e3329']]){
   g.fillStyle=c;g.beginPath();g.roundRect(x,y,128-2*x,135-y,[r,r,0,0]);g.fill()
  }
  g.fillStyle='#be8b59';g.fillRect(55,2,18,19);
  for(let i=23;i<110;i+=15){g.fillStyle='#301d19';g.fillRect(i,57,3,69)}
  g.fillStyle='#dca764';g.fillRect(53,91,5,6);g.fillRect(69,91,5,6)
 });
 // Unpaved terraces. Patchy cement, water marks, repair seams and fine grit.
 function screed(g,i){
  const p=g.createImageData(128,128),data=p.data;
  const r=t=>hash(33748+i*32771+t),lerp=(a,b,u)=>a+(b-a)*u;
  function noise(x,y,n){
   x*=n/128;y*=n/128;
   const a=x|0,b=y|0,u=x-a,v=y-b;
   const q=(j,k)=>r(16401+n*1009+((j+n)%n)+n*((k+n)%n));
   return lerp(lerp(q(a,b),q(a+1,b),u),lerp(q(a,b+1),q(a+1,b+1),u),v)-.5
  }
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const k=x+128*y,fine=r(k)-.5,stain=noise(x,y,4)+noise(x,y,11)*.53+noise(x,y,31)*.39;
   const grain=noise(x,y,51),algae=clamp((-stain+grain*.38-.21)*2.1,0,1);
   const v=[152,162,136][i]+stain*48+grain*21+fine*43;
   data[k*4]=v+6-18*algae;data[k*4+1]=v-4-7*algae;data[k*4+2]=v-15-23*algae;data[k*4+3]=255
  }
  g.putImageData(p,0,0);
  for(let j=0;j<[3,2,4][i];j++){
   const x=6+Math.floor(j*128/[3,2,4][i]);
   g.fillStyle='#37282138';g.fillRect(x,0,1.3,128);
   g.fillStyle='#fbecd154';g.fillRect(x+1.3,0,1.6,128);
   if(i===1){g.fillStyle='#e6dcc45c';g.fillRect(x-4,0,7,128)}
  }
  for(let j=0;j<4;j++){
   let x=r(17102+j)*100+10,y=r(18210+j)*83;
   g.beginPath();g.moveTo(x,y);
   for(let h=0;h<9;h++){x+=r(j*15+h+16390)*8-4;y+=r(h+j*18+17001)*6;g.lineTo(x,y)}
   g.strokeStyle='#382d2880';g.lineWidth=.85;g.stroke()
  }
 }
 for(let i=0;i<3;i++)tex(26+i,g=>screed(g,i));

 tex(29,g=>{
  for(let i=0;i<8;i++){
   const x=i*16;
   g.fillStyle=['#d8aa7b','#c69467','#b47951','#cd9e6d'][i%4];g.fillRect(x,0,16,128);
   g.fillStyle='#633823';g.fillRect(x,0,2.4,128);
   g.fillStyle='#fff0c495';g.fillRect(x+2,0,2,128);
   g.fillStyle='#6c3e3070';g.fillRect(x,0,16,23);
   g.fillStyle='#ffdaa980';g.fillRect(x,60,16,30)
  }
 });
 const RGB=(r,g,b)=>(r|0)|((g|0)<<8)|((b|0)<<16),C=m=>((m&255)<<16)|(m&65280)|(m>>16&255);
 const tone=(c,k)=>RGB(Math.min(255,(c&255)*k),Math.min(255,(c>>8&255)*k),Math.min(255,(c>>16&255)*k));
 const white=0x808080,ink=C(0x211c28),sand=C(0xfde5b1),terra=C(0xc87343);
 const amp=1.82;
 function Z(x,y){
  let X=(x-640)*.8,Y=(y-260)*.8,b=quota(x,y)-300;
  if(X<0||Y<0||X>=1099||Y>=1099)return b*amp;
  const j=(X|0)+(Y|0)*1100,u=X%1,v=Y%1;
  return amp*(b+((delta[j]*(1-u)+delta[j+1]*u)*(1-v)+(delta[j+1100]*(1-u)+delta[j+1101]*u)*v)/40)
 }
 const ground=(x,y,h=0)=>[x,y,Z(x,y)+h,x,y];
 const A=new Float32Array(memory,37*MB,1020000),I=new Int32Array(memory,37*MB,1020000);
 let count=0,total=0;
 function flush(){if(count){core.draw(count/17);total+=count/17;count=0}}
 function vert(p){
  A[count++]=p[0];A[count++]=p[1];A[count++]=p[2];A[count++]=p[3]||0;A[count++]=p[4]||0
 }
 function tri(a,b,c,tint,mat=-1){
  if(count+17>A.length)flush();vert(a);vert(b);vert(c);I[count++]=mat;I[count++]=tint
 }
 function quad(a,b,c,d,col,mat=-1){tri(a,b,c,col,mat);tri(a,c,d,col,mat)}
 function patch(a,b,c,d,color,m,u=128,v=128){
  quad([a[0],a[1],a[2],.1,.1],[b[0],b[1],b[2],u,.1],[c[0],c[1],c[2],u,v],[d[0],d[1],d[2],.1,v],color,m)
 }
 // Align the terrain mesh with the 10 m elevation grid. Sample every 1.25 m.
 function land(x,y,l,stitch){
  const a=ground(x,y),b=ground(x+l,y),c=ground(x+l,y+l),d=ground(x,y+l);
  const k=clamp(1+.34*((c[2]-a[2])+.18*(d[2]-b[2]))/l,.70,1.25);
  const col=RGB(133*k,128*k,115*k+13);
  if(!stitch){quad(a,b,c,d,col,0);return}
  const o=ground(x+l*.5,y+l*.5),edges=[a,b,c,d];
  for(let j=0;j<4;j++){
   const A=edges[j],B=edges[(j+1)%4];
   if(stitch&(1<<j)){
    const M=ground((A[0]+B[0])*.5,(A[1]+B[1])*.5);
    tri(A,M,o,col,0);tri(M,B,o,col,0)
   }else tri(A,B,o,col,0)
  }
 }
 function box(x,y,z,dx,dy,dz,color,angle=0,base=color){
  const u=cos(angle)*dx*.5,v=sin(angle)*dx*.5,s=-sin(angle)*dy*.5,t=cos(angle)*dy*.5;
  let a=[x-u-s,y-v-t,z+dz],b=[x+u-s,y+v-t,z+dz],c=[x+u+s,y+v+t,z+dz],d=[x-u+s,y-v+t,z+dz];
  quad(a,b,c,d,color);
  for(const [P,Q,k] of [[a,b,.84],[b,c,.62],[c,d,.49],[d,a,.74]])quad(P,Q,[Q[0],Q[1],z],[P[0],P[1],z],tone(base,k))
 }
 function prism(x,y,z,r,h,n,c,top=r,angle=0){
  let first,a,b;
  for(let i=0;i<=n;i++){
   const k=i*2*pi/n+angle,u=cos(k),v=sin(k),p=[x+u*r,y+v*r,z],q=[x+u*top,y+v*top,z+h];
   if(i){
    quad(a,p,q,b,tone(c,.74-.18*u-.21*v));if(top&&i>=2)tri(first,b,q,c)
   }else first=q;
   a=p;b=q
  }
 }
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function triangles(points,fn){
  let p=points.slice(),area=0;
  for(let i=0;i<p.length;i++)area+=cross(p[0],p[i],p[(i+1)%p.length]);
  if(area<0)p.reverse();
  while(p.length>3){
   let ok=false;
   for(let i=p.length-1;i>=0;i--){
    let a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],q=cross(a,b,c);
    if(q<-.00001)continue;
    if(q>.00001&&p.some(u=>u!==a&&u!==b&&u!==c&&cross(a,b,u)>=0&&cross(b,c,u)>=0&&cross(c,a,u)>=0))continue;
    if(q>.00001)fn(a,b,c);p.splice(i,1);ok=true;break
   }
   if(!ok){for(let i=2;i<p.length;i++)fn(p[0],p[i-1],p[i]);return}
  }
  if(p.length===3)fn(...p)
 }
 // Physical ledges with a shaded underside, side returns and a pierced iron front.
 function loggia(x,y,z,u,v,nx,ny,w,d,pattern,pot=false,carved=false){
  // Compress the projection of the slab so doors one storey down stay readable.
  d*=.16+.38*ny;
  const at=(a,b,h)=>[x+a*u+nx*b,y+a*v+ny*b,z+h],L=-w/2,H=w/2;
  const strip=(a,b,l,h,c)=>quad(at(L,a,l),at(H,a,l),at(H,b,h),at(L,b,h),c);
  const cap=carved?C(0xd3ad7b):C(0xc0ad95),metal=C(0x201e24),board=C(0xc3a17b);
  strip(.025,.025,-.18-d*.77,-.15,C(0x594237));
  strip(d+.06,d+.06,-.21,0,C(0x725440));strip(d+.065,d+.065,-.11,-.03,board);
  strip(-.035,d+.065,0,0,cap);strip(0,d*.46,.008,.01,C(0x806850));
  for(const a of [L,H]){
   quad(at(a,0,-.21),at(a,d+.06,-.21),at(a,d+.06,0),at(a,0,0),board);
   patch(at(a,.03,1),at(a,d,1),at(a,d,.025),at(a,.03,.025),white,128+95+pattern,64);
   quad(at(a-.042,0,1),at(a+.042,0,1),at(a+.042,d,1),at(a-.042,d,1),metal)
  }
  patch(at(L,d,1),at(H,d,1),at(H,d,.025),at(L,d,.025),white,128+95+pattern,128*Math.max(1,Math.round(w/1.9)));
  strip(d-.047,d+.055,1,1,metal);strip(d+.045,d+.045,.9,1,metal);
  strip(d+.09,d+.09,-.04,.018,C(0xe9d6ad));
  if(carved)for(const a of [L+.27,0,H-.27]){
   const A=at(a-.11,.015,-.81),B=at(a+.11,.015,-.81),E=at(a+.155,d*.91,-.16),F=at(a-.155,d*.91,-.16);
   quad(A,B,E,F,C(0xc69764));tri(A,F,at(a-.13,.015,-.16),C(0x824831));tri(B,E,at(a+.13,.015,-.16),C(0x845d43))
  }
  if(pot){
   const [a,b]=at((pattern%2?H-.3:L+.3),Math.max(d-.105,.1),0);
   prism(a,b,z+.71,.13,.29,6,C(0xa34b2c),.2);prism(a,b,z+.98,.225,.24,7,C(0x476634),.18);
   prism(a-.09,b+.05,z+1.23,.119,.07,5,pattern%2?C(0xf8d486):C(0xe2473c))
  }
 }
 function cornice(base,u,v,nx,ny,L,z,amount){
  const p=(a,d,h)=>[base[0]+u*a+nx*d,base[1]+v*a+ny*d,z+h];
  quad(p(0,0,.03),p(L,0,.03),p(L,amount,.03),p(0,amount,.03),C(0xffe6b5));
  quad(p(0,amount,.03),p(L,amount,.03),p(L,amount,-.17),p(0,amount,-.17),C(0x846448))
 }
 // Split each roof triangle along its actual ridges. A pent roof has only one
 // plane, and the two short sides of a hip roof run across the main slope.
 function buildRoof(q,lod){
  const p=q.p,r=q.rahmen,a=q.r??q.a,k=q.roofIndex,c=cos(a),s=sin(a),xm=r.cx,ym=r.cy;
  const {kind,levels,paint:style}=q.home;
  const zid=(q.baseZ-300)*amp;
  const special=q.t===undefined,terrace=q.t===2,m=terrace?21+Math.floor(hash(322+k)*7.999):q.t===1?20:16+k%4;
  const half=Math.max(.08,(r.y1-r.y0)/2),mid=r.y0+half,halfX=Math.max(.08,(r.x1-r.x0)/2),midX=r.x0+halfX;
  const pent=!terrace&&q.f===1,hip=!terrace&&q.f===2;
  const top=terrace?0:Math.min(special?3.5:pent?1.95:1.75,Math.min(hip?halfX:half,half)*(pent?.56:.35));
  const xy=[],heights=[];
  for(let i=0;i<p.length;i+=2)heights.push(Z(p[i],p[i+1]));
  const z=Math.max(zid+q.eave-q.baseZ,Math.max(...heights)+2.25),lowest=Math.min(...heights)-1.4;
  const ridge=Math.max(.045,Math.min(halfX,half));
  function roof(x,y){
   const u=(x-xm)*c+(y-ym)*s-midX,w=(y-ym)*c-(x-xm)*s-mid;
   const lift=terrace?0:pent?.5-w*q.s/(2*half):hip?Math.min(half-Math.abs(w),halfX-Math.abs(u))/ridge:1-Math.abs(w)/half;
   return [x,y,z+top*clamp(lift,0,1),u*16.8,(terrace||pent?w:Math.abs(w))*16.5,w,u]
  }
  for(let i=0;i<p.length;i+=2)xy.push(roof(p[i],p[i+1]));
  const light=(side)=>tone(white,clamp(.99+side+(hash(700+k)-.48)*.29,.62,1.32));
  const planes=terrace?[()=>0]:pent?[t=>half-q.s*t[5]]:[t=>half-t[5],t=>half+t[5]];
  if(hip)planes.push(t=>halfX-t[6],t=>halfX+t[6]);
  const coeff=[terrace?0:(pent?q.s:1)*(s-c)*.19,(c-s)*.19,(-c-s)*.19,(c+s)*.19];
  const tones=coeff.map(light);
  function slice(poly,f){
   const next=[];
   for(let j=0;j<poly.length;j++){
    const A=poly[j],B=poly[(j+1)%poly.length],a=f(A),b=f(B);
    if(a>=0)next.push(A);
    if(a*b<0){const u=a/(a-b);next.push(roof(A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u))}
   }
   return next
  }
  const cap=terrace?C(0xe4d0b1):C(0xd4a374);
  triangles(xy,(A,B,D)=>{
   for(let i=0;i<planes.length;i++){
    let cut=[A,B,D];
    for(let j=0;j<planes.length&&cut.length>2;j++)if(i!==j)cut=slice(cut,t=>planes[j](t)-planes[i](t));
    if(cut.length<3)continue;
    const points=i<2?cut:cut.map(t=>[t[0],t[1],t[2],t[5]*16.8,Math.abs(t[6])*16.5]);
    for(let j=2;j<points.length;j++)tri(points[0],points[j-1],points[j],tones[i],m);
    if(terrace||pent)continue;
    for(let j=0;j<cut.length;j++){
     const a=cut[j],b=cut[(j+1)%cut.length],l=hyp(b[0]-a[0],b[1]-a[1]);
     if(l<.12)continue;
     for(let v=i+1;v<planes.length;v++){
      if(Math.abs(planes[v](a)-planes[i](a))>.001||Math.abs(planes[v](b)-planes[i](b))>.001)continue;
      const X=-(b[1]-a[1])*.115/l,Y=(b[0]-a[0])*.115/l;
      const lip=(t,f,h)=>[t[0]+X*f,t[1]+Y*f,t[2]+h];
      quad(lip(a,1,.05),lip(b,1,.05),lip(b,-1,.05),lip(a,-1,.05),C(0x693e2d));
      const coord=t=>Math.abs(X)>Math.abs(Y)?t[1]:t[0],ra=coord(a)*32,rb=coord(b)*32;
      quad([...lip(a,.72,.095),ra,1],[...lip(b,.72,.095),rb,1],[...lip(b,-.58,.095),rb,126],[...lip(a,-.58,.095),ra,126],white,29)
     }
    }
   }
  });
  const entrances=arches.get(q.blockId);
  for(let i=0;i<xy.length;i++){
   const P=xy[i],Q=xy[(i+1)%xy.length],dx=Q[0]-P[0],dy=Q[1]-P[1],l=hyp(dx,dy);
   if(l<.04)continue;
   const u=dx/l,v=dy/l,ang=Math.atan2(v,u),nx=q.winding*v,ny=-q.winding*u;
   const illumination=clamp(.92-.19*nx-.19*ny,.58,1.15),material=tone(white,illumination);
   const gates=entrances?.flatMap(gate=>gate.portals).filter(([x,y,a,w])=>{
    const foot=clamp((x-P[0])*u+(y-P[1])*v,0,l);
    return hyp(x-P[0]-foot*u,y-P[1]-foot*v)<w*.6+.32
   });
   const knots=[0,1];
   if(!terrace&&!pent&&P[5]*Q[5]<0)knots.splice(1,0,P[5]/(P[5]-Q[5]));
   for(let j=1;j<knots.length;j++){
    const t=knots[j-1],e=knots[j];
    const A=roof(P[0]+dx*t,P[1]+dy*t),B=roof(P[0]+dx*e,P[1]+dy*e);
    const x=A[0],y=A[1],X=B[0],Y=B[1];
    if(top>.01)quad(A,B,[X,Y,z],[x,y,z],tone(C([0xe5bd8d,0xc9885f,0xc5997b,0xe6cc9e][k%4]),illumination));
    const ledge=terrace?.62:.10,band=terrace?.205:.12;
    quad([x,y,A[2]+ledge],[X,Y,B[2]+ledge],[X,Y,B[2]-.16],[x,y,A[2]-.16],tone(C(0x684638),illumination));
    quad([x,y,A[2]+ledge],[X,Y,B[2]+ledge],[X-nx*band,Y-ny*band,B[2]+ledge],[x-nx*band,y-ny*band,A[2]+ledge],cap);
    if(terrace)quad([x-nx*band,y-ny*band,A[2]+ledge],[X-nx*band,Y-ny*band,B[2]+ledge],[X-nx*band,Y-ny*band,B[2]],[x-nx*band,y-ny*band,A[2]],tone(C(0x897163),illumination));
   }
   // The north face is behind its own roof in the fixed projection.
   if(ny<=.008)continue;
   const palace=kind==='ciaccio'&&nx>.44&&ny>.44&&P[0]+P[1]>2353;
   const frontArpa=kind==='arpa'&&nx<-.44&&ny>.45&&P[0]>1470&&P[0]<1483;
   const bays=Math.max(1,Math.round(l/(kind==='corso'?3.6:3.26)));
   const slots=gates?.length?Math.max(1,Math.ceil(l/.29)):bays;
   const width=l/slots,modern=kind==='modern'||kind==='avenue';
   const seed=(q.home.seed??k*97)+i*13;
   const used=[];
   const pan=kind==='panitteri'&&nx<-.5&&l>13&&P[0]<1430;
   const lines=modern&&hash(seed+52)>.25&&l>3.7;
   const floorH=(z-zid)/levels;
   for(let j=0;j<slots;j++){
    const a=j/slots,b=(j+1)/slots;
    const x=P[0]+dx*a,y=P[1]+dy*a,X=P[0]+dx*b,Y=P[1]+dy*b,mx=(x+X)*.5,my=(y+Y)*.5;
    const party=roofAt(mx+nx*.21,my+ny*.21,q);
    const blank=party||width<1.6&&!gates?.length;
    const wall=(hi,lo,t,h=128)=>{
     if(hi-lo<.005)return;
     const a=gates?.length?128*j*bays/slots:0,b=gates?.length?128*(j+1)*bays/slots:128;
     quad([x,y,hi,a,0],[X,Y,hi,b,0],[X,Y,lo,b,h],[x,y,lo,a,h],material,t)
    };
    if(blank&&!frontArpa){
     wall(z,lowest,50+style,128*levels);continue
    }
    const base=Z(mx,my),bottom=Math.min(z-2.27,base-.12);
    let arch=0;
    for(const [a,b,r,w] of gates||[]){
     const frac=hyp(mx-a,my-b)/(w*.5+.32);
     if(frac<1)arch=Math.max(arch,2.38+1.93*Math.sqrt(1-frac*frac))
    }
    if(arch||special||gates?.length||palace){
     const hi=arch?Math.min(z-.17,bottom+arch):lowest;
     wall(z,hi,frontArpa||palace?50:kind==='monument'?54:30+style,128*Math.max(1,Math.round((z-hi)/4.3)));
     if(arch){
      const A=[x+nx*.14,y+ny*.14,hi],B=[X+nx*.14,Y+ny*.14,hi];
      quad(A,B,[X+nx*.14,Y+ny*.14,hi+.41],[x+nx*.14,y+ny*.14,hi+.41],tone(sand,illumination));
      quad(A,B,[X-nx*.68,Y-ny*.68,hi],[x-nx*.68,y-ny*.68,hi],C(0x4e3632))
     }
     if(pan&&j===Math.floor(slots/2)){
      const p=(a,d,h)=>[P[0]+u*(l/2+a)+nx*d,P[1]+v*(l/2+a)+ny*d,z+h];
      patch(p(-2.51,.13,-4.58),p(2.51,.13,-4.58),p(2.51,.13,-12.1),p(-2.51,.13,-12.1),white,102);
      patch(p(-2.45,.12,-.12),p(2.45,.12,-.12),p(2.45,.12,-4.75),p(-2.45,.12,-4.75),white,92);
      const [x,y]=p(0,.15,0);loggia(x,y,z-4.8,u,v,nx,ny,3.8,1.04,0,true,true)
     }
     continue
    }
    const open=width>=2&&ny>.14&&!roofAt(mx+.83*nx,my+.83*ny,q);
    const chance=modern?.87:kind==='corso'?.76:kind==='lane'?.49:.65;
    const balcony=kind!=='ciaccio'&&open&&(lines||hash(seed+17*j+11)<chance);
    used[j]=open;
    const ground=clamp(z-(levels-1)*floorH,bottom+2.35,z);
    const shop=kind==='corso'&&hash(seed+17*j+24)<.43;
    const garage=modern?hash(seed+23*j)>.28:kind!=='lane'&&hash(seed+19*j)>.73;
    const shutter=shop?82+style:garage?72+style:j===0||hash(seed+j)>.6?40+style:30+style;
    wall(ground,bottom,shutter);
    wall(bottom,Math.min(lowest,bottom-1.6),50+style);
    const depth=modern?.93:kind==='lane'?.59:.74;
    const count=Math.max(0,levels-1),rise=(z-ground)/Math.max(count,1);
    for(let m=0;m<count;m++){
     const h=ground+rise*m;
     const keep=balcony&&(m===0||modern||hash(seed+31*m+j)>.28);
     wall(h+rise,h,keep?62+style:30+style);
     if(!keep||lines)continue;
     loggia(mx,my,h+.06,u,v,nx,ny,Math.min(width-.37,kind==='corso'?2.43:2.08),depth,(style+j)%6,hash(seed+m*40+j)>.68,!modern&&m===0)
    }
   }
   if(lines&&levels>1&&!gates?.length){
    for(let j=0;j<slots;){
     if(!used[j]){j++;continue}
     const start=j;while(j<slots&&used[j])j++;
     const t=(start+j)*.5*width;
     for(let m=1;m<levels;m++)loggia(P[0]+t*u,P[1]+t*v,z-floorH*m+.05,u,v,nx,ny,(j-start)*width-.4,1.02,1+style%2,m===1&&style%2===1)
    }
   }
   if(!special&&!palace&&l>2.7&&ny>.18&&!roofAt(P[0]+dx*.5+nx*.21,P[1]+dy*.5+ny*.21,q))cornice(P,u,v,nx,ny,l,z-.09,.1)
  }
  if(half>1.45&&halfX>1.55&&inside(xm,ym,p)&&!special){
   const rnd=hash(k+202),h=roof(xm,ym)[2];
   if(terrace&&!sceneIds.has(q.blockId*100+q.j)){
    if(rnd<.36){
     const u=xm-c*halfX*.36,v=ym-s*halfX*.36;
     if(inside(u,v,p)){
      box(u+.29,v+.41,z+.014,1.58,1.66,.025,C(0x5f554c),a);
      box(u,v,z+.01,1.41,1.39,.22,C(0xa58c77),a);
      const hue=k%2?C(0xe4ddca):C(0x78818a);
      prism(u,v,z+.21,.58,1.14,12,hue);prism(u,v,z+1.35,.61,.09,12,C(0xdfd7bd));
      prism(u,v,z+1.44,.2,.08,9,ink)
     }
    }else if(rnd<.62&&half>2.7&&halfX>2.6){
     const x=xm+.35*c*halfX,y=ym+.35*s*halfX;
     box(x+.46,y+.59,z+.015,2.52,2.24,.025,C(0x6a594e),a);
     box(x,y,z,2.3,1.96,2.08,C(0xc9ae8a),a);box(x,y,z+2.08,2.52,2.14,.16,C(0xe4cfad),a);
     box(x,y,z+2.24,2.34,1.96,.02,C(0x998474),a);
     box(x+.07*c,y+.07*s,z+2.28,1.22,.81,.065,C(0x544d46),a);
     for(const i of [-.42,-.19,.04,.27,.5])box(x+i*c,y+i*s,z+2.35,.17,.72,.045,C(0x89857b),a)
    }
    if(hash(k+440)<.37){
     const x=xm+halfX*.52*c,y=ym+halfX*.52*s;
     box(x,y,z,.095,.095,3.8,ink);box(x,y,z+3.68,1.26,.084,.08,ink,a);
     for(const j of [-.47,-.24,0,.24,.47])box(x+j*c,y+j*s,z+3.72,.05,.54,.064,C(0x544e4c),a)
    }
   }else if(!terrace){
    if(k%3===0){
     box(xm,ym,h-.38,.56,.54,.99,C(0xbb8b62),a);box(xm,ym,h+.61,.72,.69,.14,C(0xefd2a6),a);box(xm,ym,h+.75,.32,.32,.025,ink,a)
    }
    if(q.t===0&&rnd<.71){
     for(let j=0;j<3;j++){
      const u=(hash(k*13+j+103)-.5)*halfX*1.72,v=(hash(k*17+2*j)-.5)*half*1.72;
      const x=xm+c*u-s*v,y=ym+s*u+c*v;if(!inside(x,y,p))continue;
      const h=roof(x,y)[2];box(x+.035,y+.055,h-.025,.39,.29,.12,C(0x5f4537),a+.3);
      box(x,y,h+.044,.34,.23,.13,C(j%2?0xa2937e:0xd9c4a0),a+.3)
     }
    }
   }
  }
  if(kind==='arpa')palazzo(1476.14,905.27,.672,.741,z,true);
  if(kind==='ciaccio'&&q.j===9)palazzo(1356.6,999.65,.762,-.646,z,false);
  if(special)church(q,z+top)
 }
 // Palazzo dell’Arpa and Palazzo Ciaccio: the documented bay rhythms are
 // independent of automatic roof subdivision. Distances are illustrative.
 function palazzo(x,y,u,v,z,town){
  const nx=-v,ny=u,L=town?15.6:19.95,n=town?3:5,w=L/n;
  const p=(a,d,h)=>[x+a*u+nx*d,y+a*v+ny*d,z+h];
  const face=(a,b,d,lo,hi,t)=>patch(p(a,d,hi),p(b,d,hi),p(b,d,lo),p(a,d,lo),tone(white,.87),t);
  const ledge=(h,d)=>cornice(p(-L/2,0,0),u,v,nx,ny,L,z+h,d);
  for(let i=0;i<n;i++){
   const j=i-(n-1)/2,c=j*w;
   if(town){
    face(c-w/2,c+w/2,.34,-5.12,-.21,94);
    if(!j){
     face(-2.01,2.01,.4,-12,-5.21,40);
     face(-1.04,1.04,.57,-9.61,-6.57,101)
    }else{
     // Recesses with separately lit limestone voussoirs, behind the flags.
     const c=j*4.83,edge=(u,d)=>p(c+(2.53+d)*cos(u),.46,-9.13+(2.94+d)*sin(u));
     for(let q=0;q<15;q++){
      const lo=q*pi/15,hi=(q+1)*pi/15;
      quad(p(c,-.42,-9.3),edge(lo,0),edge(hi,0),p(c,.46,-9.3),C(0x372b2c));
      tri(p(c,.46,-9.3),edge(lo,0),edge(hi,0),C(0x392a28));
      const d=q===7?.56:.35;
      quad(edge(lo,0),edge(hi,0),edge(hi,d),edge(lo,d),C(q===7?0xffdea1:q%2?0xb68862:0xd9ae7a))
     }
     quad(p(c-2.53,.46,-9.12),p(c+2.53,.46,-9.12),p(c+2.53,.46,-13),p(c-2.53,.46,-13),C(0x251f24));
     for(const a of [-1,1]){
      const x=c+2.53*a;
      quad(p(x,.46,-9.13),p(x+.35*a,.46,-9.13),p(x+.35*a,.46,-13),p(x,.46,-13),C(0xd7ae7a))
     }
    }
   }else{
    face(c-w/2,c+w/2,.27,-2.61,-.14,93);
    face(c-w/2,c+w/2,.27,-7.57,-2.61,92);
    face(c-w/2,c+w/2,.27,-14.5,-7.57,i===2?44:40)
   }
   const [a,b]=p(c,.315,0);
   loggia(a,b,z-(town?5.12:7.45),u,v,nx,ny,town?2.54:2.17,town?.95:.97,0,i===n-1,true);
   if(town&&i===1){
    for(let j=-1;j<=1;j++){
     const [a,b]=p(j*.53,.76,0);
     box(a,b,z-4.52,.066,.066,2.16,C(0x39362f));
     for(let k=0;k<3;k++){
      const d=j*.53+.08*k;
      const point=(h,f)=>p(d+.08*f,.77+h*.15,-2.44-h);
      quad(point(0,0),point(0,1),point(1.43,1),point(1.43,0),C([[0x254493,0x243b80,0x233876],[0x197358,0xffedca,0xd13631],[0xb82928,0xffce34,0xe29d25]][j+1][k]))
     }
    }
   }
  }
  ledge(-.18,.37);ledge(town?-5.25:-7.68,.31);
  if(!town)ledge(-2.57,.35)
 }
 const sceneIds=new Set([...(gateData.dachszenen||[]).map(d=>d.geb*100+d.j),...VITA.roofs.map(q=>q[4]*100+q[5])]);
 const arches=new Map();
 for(const t of passagen)if(t.roof){const key=t.roof.i;if(!arches.has(key))arches.set(key,[]);arches.get(key).push(t)}
 function church(q,z){
  const data=D.wahrzeichen[q.w],bel=belfry[q.i]||data?.turm;
  if(bel){
   const [x,y,w,ang=0,type=1]=bel,h=type===0?2.45:type===2?9:5.7;
   box(x,y,z-4,w,w,h+4,C(0xe4c599),ang);
   for(let j=0;j<4;j++){
    const a=ang+j*pi/2,u=cos(a)*w*.5,v=sin(a)*w*.5;
    const A=[x+u+v*1.013,y+v-u*1.013,z+h],B=[x-u+v*1.013,y-v-u*1.013,z+h];
    patch(A,B,[B[0],B[1],z+h-w],[A[0],A[1],z+h-w],tone(white,.95+.35*(u-v)/w),60)
   }
   box(x,y,z+h,w+.38,w+.38,.34,sand,ang);prism(x,y,z+h+.33,w*.72,1.1+h*.24,4,terra,0,ang+pi/4);
   const crossZ=z+h+1.4+h*.24;
   box(x,y,crossZ,.12,.12,1.65,ink);box(x,y,crossZ+.9,1.07,.12,.14,ink,ang)
  }
  if(data?.kuppel){
   const [x,y,r]=data.kuppel;
   prism(x,y,z-2,r,3,14,sand);
   for(let i=0;i<6;i++)prism(x,y,z+1+i*r/6,r*Math.sqrt(1-(i/6)**2),r/6,14,C(0x579b91),r*Math.sqrt(1-((i+1)/6)**2));
   prism(x,y,z+r+.85,.65,1.5,8,sand)
  }
 }
 // Keep terrain and architecture in the same fixed ground coordinates. Only
 // the viewport translates and zooms. Positive elevation shifts a point north.
 const shear=.22,planY=(x,y,h=0)=>y-(Z(x,y)+h)*shear;
 const span=16,deck=new Map(),index=new Map(),geometry=new Map();
 let occupied=0;
 const key=(i,j)=>i*10000+j;
 function add(x0,x1,y0,y1,o){
  for(let i=Math.floor((x0-1.6)/span);i<=Math.floor((x1+1.6)/span);i++)
  for(let j=Math.floor((y0-1.6)/span);j<=Math.floor((y1+1.6)/span);j++){
   const k=key(i,j);if(!index.has(k))index.set(k,[]);index.get(k).push(o)
  }
 }
 for(const q of roofs){
  const [a,b,x,y]=q.bb,h=(q.baseZ-300)*amp+(q.eave-q.baseZ);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<q.p.length;i+=2){
   const u=Z(q.p[i],q.p[i+1]);min=Math.min(min,u);max=Math.max(max,u)
  }
  const top=Math.max(h,max+2.25);
  add(a-1.6,x+1.6,b-shear*(top+(q.t===undefined?22:5)),y-shear*(min-2),{q});
  if(q.blockId===1076567015&&q.j===9)add(1346,1367,991-shear*top,1009-shear*(top-15),{ciaccio:q});
  if(q.t===2)deck.set(q.blockId*100+q.j,top)
 }
 const terraceY=(x,y,k,j)=>y-shear*(deck.get(k*100+j)??Z(x,y)+7);
 for(const tree of trees){
  const [x,y,r]=tree,s=planY(x,y),w=1.6*r+4;
  add(x-w,x+w,s-w,s+w,{tree,s})
 }
 for(const d of gateData.dachszenen||[]){
  const [x,y]=d.c,s=terraceY(x,y,d.geb,d.j);add(x-8,x+8,s-8,s+8,{d,s})
 }
 for(const p of passagen){
  const [a,b,x,y]=p.bb;
  add(a-7,x+7,planY(a,b)-7,planY(x,y)+7,{p})
 }
 function building(q){
  const k=q.roofIndex;
  let data=geometry.get(k);
  if(data){
   geometry.delete(k);
   if(count+data.length>I.length)flush();I.set(data,count);count+=data.length
  }else{
   if(count>580000)flush();const t=count;
   buildRoof(q,2);
   if(count<t)return;
   data=I.slice(t,count);occupied+=data.byteLength;
   while(occupied>5*MB&&geometry.size){
    const n=geometry.keys().next().value;occupied-=geometry.get(n).byteLength;geometry.delete(n)
   }
  }
  geometry.set(k,data)
 }
 // On steep streets the uphill side of each kerb catches the light.
 const sideMap=parts[1];
 function roadSide(x,y){
  const i=Math.round((x-640)*1.5),j=Math.round((y-260)*1.5);
  return i>=0&&j>=0&&i<2048&&j<2048?sideMap[i+2048*j]>>3:32
 }
 for(const t of roads){
  if(t.d||!driveable.has(t.c))continue;
  const r=roadWidth(t);
  for(let i=2;i<t.p.length;i+=2){
   const x=t.p[i-2],y=t.p[i-1],dx=t.p[i]-x,dy=t.p[i+1]-y,L=hyp(dx,dy);
   if(L<2)continue;
   const X=dx/L,Y=dy/L;
   for(let j=.24;j<L-.22;j+=.91){
    const a=x+j*X,b=y+j*Y,k=climb(a,b,Math.atan2(Y,X));
    if(Math.abs(k)<.073)continue;
    for(const f of [-1,1]){
     const mx=a-f*Y*(r+.46),my=b+f*X*(r+.46);
     if(roadSide(mx,my)>14||occupiedAt(mx,my))continue;
     const s=planY(mx,my),u=k<0?-X:X,v=k<0?-Y:Y;
     const pts=[[-.42,-.33],[.42,-.33],[.42,.33],[-.42,.33]].map(([m,n])=>{
      const A=mx+m*u-n*v,B=my+m*v+n*u;return [A,B,Z(A,B)+.13]
     });
     add(mx-1,mx+1,s-1,s+1,{pts})
    }
   }
  }
 }
 function stairs(a){
  const inset=(A,B)=>A.map((t,i)=>t+.103*(B[i]-t));
  const [p,q,r,t]=a;
  quad(p,q,r,t,C(0xdbc5a1));
  quad(p,inset(p,q),inset(t,r),t,C(0x594134));
  quad(q,inset(q,p),inset(r,t),r,C(0xfff0c9))
 }
 let ox,oy,vw,vh,n,pad,side,scale,frame,rgb,bare,tiles=new Map(),maxTiles,last=0;
 function project(x,y,alt=0){
  const px=(x-ox)*kam.z,py=(planY(x,y,alt)-oy)*kam.z;
  return {x:px,y:py,scale:kam.z,visible:px>=0&&px<vw&&py>=0&&py<vh}
 }
 function surface(x,v){
  let y=v;
  for(let i=0;i<5;i++)y=v+shear*Z(x,y);
  return y
 }
 function prepare(dpr){
  const res=clamp(Math.round(Math.min(vw,vh)*dpr/28),15,25);
  const required=(Math.ceil(vw/kam.z/span)+2)*(Math.ceil(vh/kam.z/span)+2);
  if(scale!==res){
   tiles.clear();scale=res;n=span*scale;pad=scale+2;side=n+pad*2;
   rgb=new Uint8ClampedArray(memory,25*MB,side*side*4);
   frame=new ImageData(rgb,side,side);
   bare=buf(side)
  }
  maxTiles=Math.max(required+5,Math.min(62,Math.floor(24*MB/(side*side*4))))
 }
 function commit(g){
  if(frame.data.buffer!==memory)frame.data.set(rgb);
  g.putImageData(frame,0,0)
 }
 function bake(i,j){
  last++;
  const k=key(i,j),objs=index.get(k)||[],x=i*span-pad/scale,y=j*span-pad/scale,w=side/scale;
  const g=buf(side),xs=[x,x+w*.5,x+w],top=Math.min(...xs.map(u=>surface(u,y))),bottom=Math.max(...xs.map(u=>surface(u,y+w)));
  const stride=1.25;
  core.camera(side,side,x,y,scale,shear);
  for(let a=stride*Math.floor(x/stride);a<x+w+stride;a+=stride)
   for(let b=stride*Math.floor((top-2.5)/stride);b<bottom+2.5;b+=stride)land(a,b,stride,0);
  flush();
  for(const o of objs)if(o.pts)stairs(o.pts);
  flush();
  let under=null;
  if(objs.some(o=>o.p)){
   commit(bare);const h=buf(side);h.drawImage(bare.canvas,0,0);under=h.canvas
  }
  for(const o of objs)if(o.q)building(o.q);
  for(const o of objs)if(o.ciaccio&&!objs.some(t=>t.q===o.ciaccio))building(o.ciaccio);
  flush();core.shade();commit(g);
  for(const o of objs){
   if(o.tree)drawTree(g,o.tree,scale,x,y+o.tree[1]-o.s);
   if(o.d)roofScene(g,o.d,scale,x,y+o.d.c[1]-o.s)
  }
  if(cityEdge)cityEdge(g,x,y,w,scale,planY);
  const tile={canvas:g.canvas,under};tiles.set(k,tile);
  while(tiles.size>maxTiles)tiles.delete(tiles.keys().next().value);
  return tile
 }
 function fetch(i,j){
  const k=key(i,j),tile=tiles.get(k);
  if(!tile)return bake(i,j);
  tiles.delete(k);tiles.set(k,tile);return tile
 }
 const aperture=buf(288);
 function paint(g,canvas,x,y){
  const k=1/scale;
  g.drawImage(canvas,pad-1,pad-1,n+2,n+2,x-k,y-k,span+2*k,span+2*k)
 }
 function reveal(tiles,opacity){
  const py=planY(R.x,R.y),g=aperture;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,288,288);
  g.setTransform(24,0,0,24,144-24*R.x,144-24*py);
  for(const [image,x,y] of tiles)paint(g,image,x,y);
  g.setTransform(1,0,0,1,0,0);
  const a=g.createRadialGradient(144,144,42,144,144,144);
  a.addColorStop(0,'#000');a.addColorStop(.4,'#000d');a.addColorStop(1,'#0000');
  g.globalCompositeOperation='destination-in';g.fillStyle=a;g.fillRect(0,0,288,288);g.globalCompositeOperation='source-over';
  ctx.save();ctx.globalAlpha=.95*opacity;ctx.drawImage(g.canvas,R.x-6,py-6,12,12);ctx.restore()
 }
 function draw(dt,W,H,dpr){
  const begin=performance.now();
  total=count=last=0;vw=W;vh=H;
  prepare(dpr);
  ox=kam.x-W/(2*kam.z);oy=planY(kam.x,kam.y)-H/(2*kam.z);
  const z=kam.z*dpr,w=W/kam.z,h=H/kam.z;
  const i0=Math.floor(ox/span),i1=Math.floor((ox+w)/span),j0=Math.floor(oy/span),j1=Math.floor((oy+h)/span);
  ctx.setTransform(z,0,0,z,-z*ox,-z*oy);ctx.imageSmoothingEnabled=true;
  const portal=coveredAt(R);
  let opacity=portal?1:0;
  if(!portal)for(const p of passagen)for(const [x,y] of p.portals)opacity=Math.max(opacity,clamp((8-hyp(x-R.x,y-R.y))/6,0,1));
  const cutouts=[];
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const t=fetch(i,j);paint(ctx,t.canvas,i*span,j*span);
   if(t.under&&opacity>0)cutouts.push([t.under,i*span,j*span])
  }
  if(cutouts.length)reveal(cutouts,opacity);
  if(!last&&performance.now()-begin<10){
   const vx=R.vx*.48,vy=R.vy*.48;
   let best=Infinity,ii,jj;
   for(let i=i0-1;i<=i1+1;i++)for(let j=j0-1;j<=j1+1;j++){
    if(tiles.has(key(i,j)))continue;
    const dx=Math.abs((i+.5)*span-kam.x-vx)-w/2,dy=Math.abs((j+.5)*span-oy-h/2-vy)-h/2;
    const score=Math.max(dx,dy)+.01*(dx+dy);
    if(score<best){best=score;ii=i;jj=j}
   }
   if(best<span*.76&&(tiles.size<maxTiles||best<span*.56))bake(ii,jj)
  }
  spiel.view3D={fast,yaw:-pi/2,tilt:Math.atan(1/shear),triangles:total,ms:performance.now()-begin,w:W,h:H,tiles:tiles.size,baked:last,cache:occupied};
  return {ox,oy,z,under:!!portal}
 }
 function reset(){count=0}
 return {render:draw,project,reset,planY,terraceY}
};
