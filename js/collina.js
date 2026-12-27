/* Sambuca Roller 7.18 · North-up orthographic camera, metres, +Y south, +Z up.
   Geometry is projected and depth-tested in raster.ts. No external runtime. */
'use strict';
window.SR3D=function({D,streets,ctx,buf,quota,climb,clamp,hash,game,R,kam,spiel,roofs,pattern,roofTexture,flatRoof,roofDetails,trees,drawTree,coveredAt,passagen,belfry,inside,gateData,roofScene,roofAt,cityEdge,roads,driveable,roadWidth,occupiedAt,navarroSquare}){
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
 const colors=['#f0d7b6','#d19e73','#af9882','#f1e5d2','#c09463','#cfb793','#deb4a0','#b9ac9c','#cdb391','#ecd7b4'];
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
  // Exposed tufaceous stone where the lime wash has flaked off. Small end
  // patches and the same palette recur on shuttered and blind elevations.
  if(n%10===2||n%10===4||n%10===7){
   const w=n%10===2?39:19;
   for(let j=0;j<13;j++){
    const left=j%2?-6:0,run=w*(.3+.6*rnd()+.26*j/13);
    for(let i=left;i<run;i+=15){
     const x=n%10===7?113-i:i,y=j*10;
     box(x,y,15,10,'#47342a73');
     box(x+.9,y+1,13.7,8.7,rnd()>.5?'#b9986d':'#ac8964');
     box(x+1,y+1,13,1.3,'#e4c799a9')
    }
   }
  }
  // Shallow cornice shadow and the weather tracks below damaged coping.
  const eave=g.createLinearGradient(0,5,0,27);
  eave.addColorStop(0,'#1a1323a3');eave.addColorStop(.24,'#31212c4d');eave.addColorStop(1,'#36232200');
  box(0,6,128,22,eave);
  if(n%10===2||n%10===4||n%10===7){
   for(let i=0;i<18;i++){
    const u=rnd()*128;
    box(u,7,1+rnd()*3,5+rnd()*23,'#4e34262b');
    box(u,7,1.3,5+rnd()*16,'#57312248')
   }
   g.beginPath();g.moveTo(6,72);
   for(let k=0;k<8;k++)g.lineTo(3+rnd()*12,76+4*k);
   g.lineWidth=1.6;g.strokeStyle='#49372ca6';g.stroke()
  }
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
   // Fanlight above panelled doors and a blue-edged ceramic address plaque.
   g.beginPath();
   for(let i=-2;i<=2;i++){g.moveTo(64,top);g.lineTo(64+10*i,top-18+2.25*i*i)}
   g.lineWidth=2;g.strokeStyle='#997456';g.stroke();
   box(35,top-3,58,3,'#c29a6f');
   box(103,46,16,15,'#744a36');box(102,45,16,14,'#ebe1be');box(104,47,12,10,'#315877');
   box(106,49,8,6,'#eed298');
   box(x+3,top,wide-6,ht-20,wood);box(63,top,2,ht-20,'#251c23');
   for(let j=0;j<2;j++)for(let k=0;k<2;k++){
    box(39+j*27,top+4+k*34,22,29,'#251b22aa');box(40+j*27,top+6+k*34,20,27,wood);box(40+j*27,top+6+k*34,19,1,'#eeaa5f')
   }
   box(58,top+30,4,4,'#deb165');band(121,5,'#756355','#efce9e','#281827')
  }else{
   box(x+3,top,wide-7,ht-8,'#233443');
   box(x+5,top+2,10,ht-12,shape===1?'#e4be85':'#78909a');
   const shine=g.createLinearGradient(x,top,x+14,top+ht);
   shine.addColorStop(0,'#141623cc');shine.addColorStop(.35,'#9bccc74d');
   shine.addColorStop(.37,'#27375259');shine.addColorStop(1,'#150c1ba3');
   box(x+3,top,wide-7,ht-8,shine);
   if(n===0||n===4||n===9){
    box(68,top+2,9,ht-12,'#ffe0abbe');box(78,top+2,3,ht-12,'#bc805dca')
   }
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
 // The ten 256px maps occupy 2.5 MB, independent of the number of streets.
 // They are generated once. The rasterizer samples them in world space.
 const closeups=new Uint8Array(memory,45*MB,10*256*256*4);
 function fineTexture(i,paint){
  const g=buf(256);paint(g);
  closeups.set(g.getImageData(0,0,256,256).data,i*256*256*4)
 }
 for(const [i,m] of ['','grass','walk','asphalt','paving_stones','cobblestone','concrete','dirt','walk','concrete','walk'].entries()){
  if(!i)continue;
  const fine=i>=2&&i<=5||i===8;
  const make=g=>{
   const w=fine?256:128;
   // Keep the entire periodic grass tile. Cropping its upper quarter
   // introduced a visible square grid in the fields beside Delfino.
   if(i===1){g.save();g.scale(.5,.5);g.fillStyle=pattern(g,m,40);g.fillRect(0,0,w*2,w*2);g.restore()}
   else {g.fillStyle=pattern(g,m,fine?38.4:20);g.fillRect(0,0,w,w)}
   if(i>=8){g.fillStyle=['#fff5ce62','#211929b5','#ffe6a9ac'][i-8];g.fillRect(0,0,w,w)}
  };
  if(fine)fineTexture(i===8?4:i-2,make);else tex(i,make)
 }
 for(let i=0;i<5;i++){
  fineTexture(5+i,g=>{
   g.fillStyle=roofTexture(g,i===4?1:0,34,i,true);g.fillRect(0,0,256,256)
  });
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
   for(let j=0;j<20;j++){
    const x=19+hash(113*i+j)*86;
    b(x,117-hash(531*i+j)*14,2,15,'#65432e41')
   }
   b(18,27,5,95,'#291c2480');b(105,27,4,95,'#35222670');
   if(i%3===0)for(let k=0;k<5;k++){
    b(28+k*15,43,12,9,'#a8b2a7');b(29+k*15,44,10,6,'#232a36')
   }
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
   if(store){
    for(let n=0;n<3;n++){
     const a=u+4+n*10,h=6+hash(i+n)*10;
     b(a,100-h,7,h,['#a87854','#d4a465','#8d543c'][n]);
     b(a,99-h,6,2,'#ffe4bf')
    }
   }else if(i===1||i===4||i===7||royal){
    b(u+6,top+6,8,88-top,'#f1d5a5a9');
    b(u+8,top+6,2,88-top,'#f9e3b8c5')
   }
   b(u,top+9,w*.5-10,2,'#93b7b879');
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
  // Pale brush repairs over old bitumen and some scattered mortar spots.
  for(let j=0;j<4;j++){
   const x=6+r(14510+j)*83,y=4+r(14410+j)*90;
   const w=9+r(17610+j)*24,h=9+r(17410+j)*24;
   g.fillStyle=j%2?'#ddd7bc56':'#40363245';
   g.fillRect(x,y,w,h);
   for(let n=0;n<13;n++){
    g.fillStyle=n%2?'#fbe7bd20':'#55483218';
    g.fillRect(x+n*w/13,y-3+r(463+n+j)*4,w/12,h+2+r(339+n)*3)
   }
  }
  for(let j=0;j<158;j++){
   const x=r(15160+j)*128,y=r(14310+j)*128;
   g.fillStyle='#31221e72';g.fillRect(x,y,1.2,1.3);
   g.fillStyle='#fff2ca89';g.fillRect(x+.4,y+1.2,1.5,.9)
  }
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
 // Three bands of worn limestone coping share a single small repeating map.
 // The last strip is the weathered vertical face under the coping.
 tex(125,g=>{
  let seed=4881;const rn=()=>hash(seed++);
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  for(let n=0;n<3;n++){
   const y=30*n;
   for(let j=0;j<5;j++){
    const u=j*25.6,f=rn();
    rect(u,y,26,30,n===0?'#ead6b0':n===1?'#cec2a9':'#c6af8a');
    rect(u,y,25.6,30,f<.35?'#5c352338':f<.62?'#6a5a491a':'#fff8dd40');
    rect(u,y,1.8,30,'#453729d9');rect(u+1.85,y,1.45,30,'#fff7ddaf');
    rect(u+2,y,23,5,'#fff9e086');rect(u+1,y+23,25,7,'#705036bb');
    for(let i=0;i<32;i++){
     rect(u+rn()*23,y+rn()*25,1+rn()*3,2+rn()*5,i%2?'#48352439':'#fff8db60')
    }
    for(let i=0;i<n+1;i++)rect(u+rn()*22,y+(rn()<.5?0:22),1+rn()*3,8,'#513a2b77')
   }
  }
  rect(0,90,128,38,'#a8947e');
  for(let i=0;i<62;i++)rect(rn()*128,90,rn()*6,9+rn()*27,i%3?'#392c2334':'#fff5cd38');
  rect(0,90,128,10,'#2820298f');rect(0,120,128,8,'#4e342d90')
 });
 // Warm stoneware paving on a minority of terraces.
 tex(126,g=>{
  const rng=i=>hash(i+20927);
  g.fillStyle='#726050';g.fillRect(0,0,128,128);
  for(let j=0;j<256;j++){
   let x=(j%16)*8,y=(j>>4)*8;
   g.fillStyle=['#bd9876','#c9a580','#d6b38d','#b5906e','#be9e81'][Math.floor(rng(j)*4.999)];
   g.fillRect(x,y,7.36,7.36);
   g.fillStyle='#fff5cb56';g.fillRect(x,y,7.36,.84)
  }
  for(let j=0;j<1100;j++){
   g.fillStyle=j%3?'#34212127':'#ffedc541';
   g.fillRect(rng(j+812)*128,rng(j+2024)*128,1+rng(j+162)*2,1+rng(j+208)*3)
  }
  for(let j=0;j<26;j++){
   const x=rng(j+852)*128,y=rng(j+702)*128;
   g.fillStyle='#5e503720';g.beginPath();g.ellipse(x,y,4+rng(j)*9,3+rng(j+2)*5,rng(j+31)*6.28,0,2*pi);g.fill()
  }
 });
 // Cutout with a recessed metal drain, chipped mortar and a rust halo.
 tex(127,g=>{
  let seed=778;const rn=()=>hash(seed++);
  for(let n=0;n<3;n++){
   g.beginPath();
   for(let i=0;i<34;i++){
    const t=i*pi/17,r=53-8*n+rn()*13;
    g.lineTo(64+r*cos(t),64+r*.9*sin(t))
   }
   g.closePath();g.fillStyle=['#82715f','#946143','#57463a'][n];g.fill()
  }
  g.fillStyle='#ceb190';g.fillRect(31,29,68,66);
  g.fillStyle='#302a28';g.fillRect(34,34,60,61);
  for(let i=0;i<4;i++){
   g.fillStyle='#ad8865';g.fillRect(40+i*14,36,6,56);
   g.fillStyle='#d9bf9f';g.fillRect(40+i*14,34,3,56)
  }
 });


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
 // Local pink stone on the Corso and pale paving on the hill walk.
 for(const m of [14,15])tex(m,g=>{
  g.fillStyle=pattern(g,'walk',20);g.fillRect(0,0,128,128);
  g.fillStyle=m===14?'#bf655c62':'#eee5d042';g.fillRect(0,0,128,128)
 });
 const RGB=(r,g,b)=>(r|0)|((g|0)<<8)|((b|0)<<16),C=m=>((m&255)<<16)|(m&65280)|(m>>16&255);
 const tone=(c,k)=>RGB(Math.min(255,(c&255)*k),Math.min(255,(c>>8&255)*k),Math.min(255,(c>>16&255)*k));
 const white=0x808080,ink=C(0x211c28),sand=C(0xfde5b1),terra=C(0xc87343);
 const amp=1.82;
 // Keep surveyed walls and staircases on a common vertical datum.
 const heightAt=(x,y,b)=>amp*b+(43-b)*(amp-1)*quota.mix(x,y);
 const baseHeight=q=>heightAt(q.rahmen.cx,q.rahmen.cy,q.baseZ-300);
 function Z(x,y){
  let X=(x-640)*.8,Y=(y-260)*.8,b=quota(x,y)-300;
  if(X<0||Y<0||X>=1099||Y>=1099)return b*amp;
  const j=(X|0)+(Y|0)*1100,u=X%1,v=Y%1;
  return heightAt(x,y,b+((delta[j]*(1-u)+delta[j+1]*u)*(1-v)+(delta[j+1100]*(1-u)+delta[j+1101]*u)*v)/40)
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
  // Tile courses on the balcony slab, ironwork shadow and two varieties
  // of overhanging planter. Bake once for use by both tile renderers.
  if(!loggia.surfaces){
   loggia.surfaces=true;
   for(let variant=0;variant<2;variant++)tex(116+variant,g=>{
    g.fillStyle=variant?'#806047':'#64534b';g.fillRect(0,0,128,128);
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
     g.fillStyle=(variant?['#c9936c','#c68e65','#c39170']:['#c3ab8b','#c0ab96','#d4b992'])[(i*7+j)%3];
     g.fillRect(i*25.6+1,j*64+1,24.5,62)
    }
    const shade=g.createLinearGradient(0,0,0,128);
    shade.addColorStop(0,'#2b1f26d6');shade.addColorStop(.33,'#28131d60');
    shade.addColorStop(.7,'#3a1c1425');shade.addColorStop(1,'#291c22a9');
    g.fillStyle=shade;g.fillRect(0,0,128,128);
    g.strokeStyle='#32151f75';g.lineWidth=4;
    for(let j=0;j<10;j++){g.beginPath();g.moveTo(j*16,98);g.lineTo(j*16-14,18);g.stroke()}
   });
   for(let variant=0;variant<2;variant++)tex(118+variant,g=>{
    const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()};
    const flowers=variant?['#a62b51','#ea4a70','#ff9e92']:['#9b251b','#e93821','#ff7b37'];
    const leaf=variant?['#223b29','#36512a','#4e722c','#909d42']:['#192e29','#285033','#416935','#778936'];
    for(let i=0;i<7;i++){
     const x=17+i*15,y=49+12*sin(i*8);
     dot(x+3,y+11,16,'#19251e');
     const spill=i%3===variant?4:1;
     for(let j=0;j<spill;j++){
      const h=y+11*j;
      dot(x-2,h,14-j,leaf[1]);dot(x+4,h-1,8,leaf[2]);dot(x-3,h-5,5,leaf[3])
     }
    }
    for(let i=0;i<5;i++){
     const x=20+i*21,y=22+hash(i+938+variant)*44;
     dot(x+2,y+5,10,flowers[0]);dot(x,y,9,flowers[1]);dot(x-2,y-2,4,flowers[2])
    }
   })
  }
  // Compress the projection of the slab so doors one storey down stay readable.
  d*=.16+.38*ny;
  const at=(a,b,h)=>[x+a*u+nx*b,y+a*v+ny*b,z+h],L=-w/2,H=w/2;
  const strip=(a,b,l,h,c)=>quad(at(L,a,l),at(H,a,l),at(H,b,h),at(L,b,h),c);
  const cap=carved?C(0xd3ad7b):C(0xc0ad95),metal=C(0x201e24),board=C(0xc3a17b);
  strip(.025,.025,-.18-d*.77,-.15,C(0x594237));
  strip(d+.06,d+.06,-.21,0,C(0x725440));strip(d+.065,d+.065,-.11,-.03,board);
  strip(-.035,d+.065,0,0,cap);
  patch(at(L,0,.013),at(H,0,.013),at(H,d+.01,.013),at(L,d+.01,.013),white,116+(pattern&1),128*Math.max(1,Math.round(w/1.76)));
  for(const a of [L,H]){
   quad(at(a,0,-.21),at(a,d+.06,-.21),at(a,d+.06,0),at(a,0,0),board);
   patch(at(a,.03,1),at(a,d,1),at(a,d,.025),at(a,.03,.025),white,128+95+pattern,64);
   quad(at(a-.042,0,1),at(a+.042,0,1),at(a+.042,d,1),at(a-.042,d,1),metal)
  }
  patch(at(L,d,1),at(H,d,1),at(H,d,.025),at(L,d,.025),white,128+95+pattern,128*Math.max(1,Math.round(w/1.9)));
  strip(d-.047,d+.055,1,1,metal);strip(d+.045,d+.045,.9,1,metal);
  strip(d+.09,d+.09,-.04,.018,C(0xe9d6ad));
  strip(d-.032,d-.003,1.006,1.006,C(0x716359));
  if(carved)for(const a of [L+.27,0,H-.27]){
   const A=at(a-.11,.015,-.81),B=at(a+.11,.015,-.81),E=at(a+.155,d*.91,-.16),F=at(a-.155,d*.91,-.16);
   quad(A,B,E,F,C(0xc69764));tri(A,F,at(a-.13,.015,-.16),C(0x824831));tri(B,E,at(a+.13,.015,-.16),C(0x845d43))
  }
  const seed=Math.floor(x*103+y*257+z*193),roll=hash(seed+953);
  if(pot&&w>1.3){
   // A narrow ceramic trough and a hanging crown. Sloping the leaf patch
   // over the railing makes its depth visible from the fixed game camera.
   const width=Math.min(w*.53,.92+hash(seed)*.29),k=(pattern%2?1:-1)*(H-width*.5-.16);
   const a=k-width*.5,b=k+width*.5;
   quad(at(a-.12,d-.32,.024),at(b+.15,d-.32,.024),at(b+.15,d,.026),at(a-.12,d,.026),C(0x5c4836));
   quad(at(a+.05,d+.16,.52),at(b-.05,d+.16,.52),at(b,d+.25,.92),at(a,d+.25,.92),C(0x95432a));
   quad(at(a-.03,d+.26,.85),at(b+.03,d+.26,.85),at(b+.03,d+.26,.97),at(a-.03,d+.26,.97),C(0xe48149));
   quad(at(a,d-.07,.94),at(b,d-.07,.94),at(b,d+.24,.94),at(a,d+.24,.94),C(0x522d22));
   patch(at(a-.06,d-.13,1.34),at(b+.06,d-.13,1.34),at(b+.06,d+.49,.36),at(a-.06,d+.49,.36),white,246+(seed&1))
  }else if(!carved&&roll<.103&&ny>.54&&w>=1.8){
   // Sun-bleached striped linen hanging over the handrail.
   const shift=(hash(seed+731)-.5)*(w-1.42),a=shift-.55,b=shift+.34;
   const fabric=[0x6399a2,0xf8e2c6,0xc45c44,0x597c98][seed&3],color=C(fabric);
   const hem=(p,q,high,low,c)=>quad(at(p,d+.066,high),at(q,d+.066,high),at(q,d+.14,low),at(p,d+.14,low),c);
   quad(at(a,d-.15,1.03),at(b,d-.15,1.03),at(b,d+.067,1.03),at(a,d+.067,1.03),tone(color,1.09));
   hem(a,b,1.03,-.06,tone(color,.87));
   for(const t of [.09,.52,.725]){
    const f=a+(b-a)*t;
    hem(f,f+.078,1.04,-.05,C(0xffedcd))
   }
   for(const f of [a+.09,b-.09])quad(at(f,d-.062,1.058),at(f+.05,d-.062,1.058),at(f+.05,d+.05,1.058),at(f,d+.05,1.058),C(0xeeae4c))
  }
 }
 function cornice(base,u,v,nx,ny,L,z,amount){
  const p=(a,d,h)=>[base[0]+u*a+nx*d,base[1]+v*a+ny*d,z+h];
  quad(p(0,0,.03),p(L,0,.03),p(L,amount,.03),p(0,amount,.03),C(0xffe6b5));
  quad(p(0,amount,.03),p(L,amount,.03),p(L,amount,-.17),p(0,amount,-.17),C(0x846448));
  quad(p(0,.026,-.16),p(L,.026,-.16),p(L,.026,-.36),p(0,.026,-.36),C(0x50372e))
 }
 // Split each roof triangle along its actual ridges. A pent roof has only one
 // plane, and the two short sides of a hip roof run across the main slope.
 // Viale Antonio Gramsci. Coordinates are expressed along the existing building front.
 // The cadastral footprint is split in the game data, but the office has one flat roof.
 tex(105,g=>{
  g.fillStyle='#bab4aa';g.fillRect(0,0,128,128);
  for(let i=0;i<5800;i++){
   g.fillStyle=i%2?'#635d5724':'#f9f1d933';g.fillRect(hash(i+19)*128,hash(i+81)*128,2,2)
  }
  for(let j=0;j<4;j++){g.fillStyle='#81786a85';g.fillRect(32*j,0,1.3,128);g.fillStyle='#fffef48c';g.fillRect(32*j+1.4,0,1,128)}
 });
 tex(106,g=>{
  const f=g.createLinearGradient(0,0,109,128);f.addColorStop(0,'#1d3347');f.addColorStop(.57,'#405e78');f.addColorStop(1,'#243141');g.fillStyle=f;g.fillRect(0,0,128,128);
  g.fillStyle='#94b3c388';
  for(let i=1;i<12;i++){g.fillRect(0,128*i/12,128,1.1);if(i<6)g.fillRect(128*i/6,0,1.4,128)}
  g.strokeStyle='#c2c6c5';g.lineWidth=5;g.strokeRect(0,0,128,128);
  g.fillStyle='#e7fcff19';g.beginPath();g.moveTo(16,0);g.lineTo(72,0);g.lineTo(124,128);g.lineTo(95,128);g.fill()
 });
 tex(107,g=>{
  g.fillStyle='#f8ca2d';g.beginPath();g.arc(64,64,61,0,pi*2);g.fill();g.lineWidth=6;g.strokeStyle='#1f2941';g.stroke();
  g.strokeStyle='#25243b';g.lineWidth=11;g.lineJoin='round';g.beginPath();g.moveTo(29,93);g.lineTo(43,36);g.lineTo(57,36);g.bezierCurveTo(85,36,64,69,50,67);g.lineTo(36,67);g.moveTo(72,36);g.lineTo(106,36);g.moveTo(90,36);g.lineTo(76,93);g.stroke()
 });
 function ufficio(q,z){
  const ang=Math.atan2(-6,13.8),u=cos(ang),v=sin(ang);
  const pos=(x,y,h=0)=>[1578.8+x*u-y*v,501.8+v*x+u*y,z+h];
  const slab=(x,y,h,w,d,r,c)=>{
   const [a,b,t]=pos(x,y,h);box(a,b,t,w,d,r,C(c),ang)
  };
  const top=(x,y,w,d,h,mat,color=white)=>patch(pos(x,y,h),pos(x+w,y,h),pos(x+w,y+d,h),pos(x,y+d,h),color,mat);
  if(q.j===0){
   // Pale concrete envelope with a shallow service projection at the back.
   slab(7.5,-7.42,-11,15,14.84,10.96,0xc0ad95);
   slab(7.5,-16.22,-11,7.63,3.01,10.66,0xbdafa2);
   top(0,-14.84,15,14.84,0,105,C(0x939597));
   top(3.69,-17.73,7.63,2.95,-.30,105);
   slab(7.5,-14.78,0,15.1,.22,.46,0xe3d6c6);
   slab(7.5,-.12,0,15.17,.23,.49,0xeee2d0);
   for(const a of [.11,14.89]){
    slab(a,-7.42,0,.24,14.84,.49,0xe6dbca);
    slab(a===.11?.36:14.59,-7.42,.007,.32,14.4,.03,0x91857e)
   }
   for(let j=0;j<7;j++)for(const r of [0,1]){
    const x=4.36+j*1.12,y=-11.76+r*3.67;
    slab(x+.2,y+.2,.014,1.04,1.51,.045,0x7d7772);
    slab(x,y,0,1.02,1.46,.37,0xf2e5d6);
    slab(x,y,.37,.87,1.33,.16,0xb7bdba);
    slab(x,y-.07,.53,.74,1.03,.055,0xe1e7e4)
   }
   slab(4.41,-13.21,0,5.5,.9,.42,0x887973);
   for(let i=0;i<3;i++){slab(8.21+i*1.43,-13.42,0,1.29,1.2,.62,0xddd4c6);slab(8.21+i*1.43,-13.42,.62,.85,.85,.035,0x635d58)}
   return
  }
  if(q.j===1){
   // Two rows along the parapet and short returns. The column count is illustrative.
   for(let row=0;row<3;row++)for(let i=0;i<10;i++){
    if(row===2&&i>0&&i<8)continue;
    const x=2.2+i*1.15,y=-2.58-row*2.08;
    slab(x+.74,y+1.22,.065,1.20,2.13,.027,0x666569);
    slab(x+.56,y+1.01,.10,1.13,2.02,.21,0x282f41);
    patch(pos(x,y,.72),pos(x+1.135,y,.72),pos(x+1.135,y+2.03,.34),pos(x,y+2.03,.34),white,106);
    quad(pos(x,y,.72),pos(x,y+2.03,.34),pos(x,y+2.03,.24),pos(x,y,.24),C(0x38414a))
   }
   return
  }
  // The concrete sunscreen covers a single recessed strip of glazing.
  slab(7.5,.02,-7.9,14.93,.12,7.82,0xdfc9a1);
  slab(7.5,.19,-2.14,15.19,.47,2.19,0xcdbca6);
  slab(8.55,.10,-4.76,10.42,.16,2.7,0x293939);
  slab(2.05,.11,-5.22,1.98,.14,3.05,0x362d2b);
  for(let i=0;i<50;i++){
   const h=i>=11&&i<46?4.7:2.08;
   slab(.17+i*.30,.39,-h,.10,.41,h+.071,i%3===0?0xc2b39e:0xf0dfc7)
  }
  for(const a of [.44,3.16,14.25])slab(a,.27,-6.8,.63,.54,4.76,0xe2cbae);
  slab(8.55,.52,-4.81,10.52,.41,.13,0xbfa887);
  slab(2.02,.54,-2.75,2.83,1.04,.24,0x8c7c70);
  for(let j=0;j<3;j++)slab(1.95,1.16+j*.45,-5.61-.14*j,2.8,.45,.48,0xceba9e);
  // A low boundary, ramp and the narrow pavement relate the lowered forecourt to the road.
  const path=(a,b,h)=>{const [x,y]=pos(a,b);return ground(x,y,h)};
  function paving(l,t,r,b,h,col){
   for(let x=l;x<r;x+=.82)for(let y=t;y<b;y+=.82){
    const u=Math.min(r,x+.82),v=Math.min(b,y+.82);
    quad(path(x,y,h),path(u,y,h),path(u,v,h),path(x,v,h),C(col))
   }
  }
  paving(-2.2,.85,16.3,5.8,.125,0xb6ab99);
  for(let i=0;i<17;i++)paving(i-.91,1.14,i-.879,5.78,.175,0x908772);
  paving(-1.3,1.06,5.7,5.83,.19,0xd7c9b3);
  for(let j=1;j<=7;j++)paving(-1.35,1.35+j*.59,5.7,1.4+j*.59,.245,0x938676);
  for(let j=0;j<15;j++){
   const a=j*1.14-1.6;
   quad(path(a,6.41,.03),path(a+1.14,6.41,.03),path(a+1.14,6.41,.96),path(a,6.41,.96),C(0x9e8d7b));
   paving(a,6.14,a+1.12,6.43,.97,0xebdccc)
  }
  // Slightly inclined badge so the counter is identifiable from above.
  patch(pos(.97,.64,.32),pos(2.61,.64,.32),pos(2.61,1.53,-1.23),pos(.97,1.53,-1.23),white,235)
 }
 // Individual fronts along Gramsci and Piazza Navarro. Textures are built
 // once with the rest of the atlas. The iron rails and reveals stay in 3D.
 tex(108,g=>{
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  r(0,0,128,128,'#ecdcbf');
  for(let i=0;i<1900;i++)r(hash(i+32)*128,hash(i+55)*128,2,3,i%2?'#59342717':'#fff9e449');
  r(0,0,128,8,'#71544350');r(60,0,1.7,128,'#76544039')
 });
 tex(109,g=>{
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  r(0,0,128,128,'#9b7955');
  for(let i=0;i<8;i++)for(let j=-1;j<5;j++){
   const x=j*32+(i%2)*16,y=i*16;
   r(x+1,y+1,31,15,['#d2ad79','#c7a576','#d5b687','#d8bc8f'][Math.floor(hash(98+i*211+j)*4)]);
   r(x+1,y+1,30,1.4,'#ead2ab')
  }
  for(let j=0;j<1750;j++)r(hash(345+j)*128,hash(621+j)*128,2.4,1.8,j%4?'#4f2e171e':'#f6d9a03b');
  for(let j=0;j<26;j++)r(hash(8+j)*128,0,hash(j)*7,hash(642+j)*53,'#39291b1e')
 });
 tex(110,g=>{
  g.fillStyle='#775742';g.fillRect(0,0,128,128);
  for(const x of [3,65]){
   g.fillStyle='#ab8e72';g.fillRect(x,2,60,122);
   for(let j=8;j<121;j+=6){
    g.fillStyle='#514037';g.fillRect(x+6,j,48,3);g.fillStyle='#c2ab90';g.fillRect(x+6,j+3,48,2)
   }
  }
 });
 tex(111,g=>{
  g.fillStyle='#423532';g.fillRect(0,0,128,128);
  g.fillStyle='#6b4833';
  for(let x=3;x<127;x+=16)g.fillRect(x,0,14,128);
  g.fillStyle='#251c20';g.fillRect(61,0,5,128);
  for(let j of [54,73]){
   g.beginPath();g.arc(j,79,6,0,pi*2);g.strokeStyle='#c39756';g.lineWidth=3;g.stroke()
  }
 });
 tex(112,g=>{
  const b=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  b(0,0,128,128,'#473c32');b(35,0,83,128,'#2d3431');
  for(let j of [0,18,47,83,110,123])b(j,0,5,128,'#ddc799');
  for(let j=0;j<64;j+=7){b(0,j,128,6,'#a8a6a0');b(0,j,128,2,'#dcd5c7')}
  b(0,62,128,6,'#242528');b(25,92,9,10,'#b19e61');b(0,122,128,6,'#c0ad85')
 });
 tex(113,g=>{
  g.fillStyle='#ded0b3';g.fillRect(0,0,128,128);
  g.fillStyle='#263330';g.fillRect(0,0,128,48);
  for(let i=0;i<128;i+=18){g.fillStyle='#c89c72';g.fillRect(i,0,3,44)}
  for(let i=48;i<128;i+=6){g.fillStyle='#998170';g.fillRect(0,i,128,4)}
 });
 tex(114,g=>{
  g.fillStyle='#303638';g.fillRect(0,0,128,128);g.fillStyle='#687779';g.fillRect(4,4,120,14);
  for(let x=4;x<128;x+=40){
   g.fillStyle='#474c50';g.fillRect(x,27,34,88);
   g.fillStyle='#77797b';g.fillRect(x+3,28,5,82);
   g.beginPath();g.arc(x+17,28,17,pi,2*pi);g.lineWidth=4;g.strokeStyle='#171b1b';g.stroke()
  }
 });
 tex(115,g=>{
  g.fillStyle='#261e21';g.fillRect(0,0,128,128);
  for(let i=4;i<128;i+=18){g.fillStyle='#b59567';g.fillRect(i,0,5,128)}
  g.fillStyle='#a3805d';g.fillRect(0,45,128,6);
  g.strokeStyle='#c09a5a';g.lineWidth=5;g.beginPath();g.moveTo(5,112);g.lineTo(72,73);g.lineTo(5,25);g.stroke()
 });
 function streetFront(q,P,u,v,nx,ny,l,z,lower,kind){
  const bakery=kind==='libasci',portico=kind==='graffeo',terrace=kind==='tufo',
   piazza=kind==='navarro',avenue=kind==='gramscibalcony';
  if(!(bakery||portico||terrace||piazza||avenue))return false;
  if(portico&&(q.j!==5||P[0]!==1523.4))return false;
  if(l<2.8||ny<.21||(bakery||avenue)&&ny<.8)return false;
  if(roofAt(P[0]+u*l/2+nx*.39,P[1]+v*l/2+ny*.39,q))return false;
  const ang=Math.atan2(v,u),p=(x,y,h)=>[P[0]+x*u+nx*y,P[1]+x*v+ny*y,z+h];
  const wall=(a,b,d,t,h,mat,color=white)=>patch(p(a,d,t),p(b,d,t),p(b,d,h),p(a,d,h),color,mat);
  const slab=(x,d,h,w,r,s,c)=>box(...p(x,d,h),w,r,s,C(c),ang);
  const surf=terrace?109:108,tint=bakery?C(0x696768):portico?C(0x8c9199):terrace?C(0x706963):C(0x868485);
  const window=(x,w,top,base,mat)=>{
   wall(x-w/2-.078,x+w/2+.078,.03,top+.15,base-.12,108,C(0x554634));
   wall(x-w/2,x+w/2,.055,top,base,mat);
   slab(x,.097,top+.065,w+.28,.19,.125,terrace?0xe5c489:0xdaccba)
  };
  if(portico){
   // The through route in Via Graffeo has a plastered upper wall and a single broad transom.
   wall(0,l,.015,-.04,-4.58,108,tint);
   window(l*.51,l*.67,-1.34,-3.84,114);
   slab(l*.5,.13,-4.28,l*.94,.33,.15,0xc79962);
   const center=l*.535;
   const foot=-10.64;
   quad(p(center-2.08,.06,-7.12),p(center+2.08,.06,-7.12),p(center+2.08,.06,foot),p(center-2.08,.06,foot),C(0x2a2424));
   for(let j=0;j<15;j++){
    const radial=(i,r)=>{let a=pi*i/15;return p(center+Math.cos(a)*r,.095,-7.12+Math.sin(a)*r)};
    const t=j+.04,b=j+.98;
    tri(p(center,.095,-7.13),radial(j,1.96),radial(j+1,1.96),C(0x292022));
    quad(radial(t,1.93),radial(b,1.93),radial(b,2.46),radial(t,2.46),C([0xb47d44,0xd4a164,0xc39256][j%3]))
   }
   for(const side of [-1,1])slab(center+side*2.15,.048,-11,.38,.16,4.01,0xc39c6f);
   return true
  }
  wall(0,l,0,0,lower-z,surf,tint);
  if(bakery){
   window(l*.189,1.56,-4.49,-8.22,115);
   window(l*.65,3.54,-4.56,-8.22,112);
   for(const i of [.305,.734])window(l*i,1.31,-.76,-3.74,110);
   const [x,y]=p(l*.5,.06,0);
   loggia(x,y,z-3.85,u,v,nx,ny,l-.4,.91,1);
   slab(l*.46,.14,-8.52,.092,.17,8.52,0x897566);
   slab(l*.5,.07,-.12,l,.43,.22,0x776659);
   for(let j=0;j<18;j++)slab((j+.5)*l/18,.03,.13,l/18-.018,.27,.54,j%3?0xb05d41:0x9a533a);
   slab(l-.43,.55,-4.3,.16,1.08,.7,0xa64122);slab(l-.43,.56,-4.1,.19,.94,.34,0xffe6bc);
   return true
  }
  const floorH=(z-(baseHeight(q)))/q.home.levels;
  const bays=Math.max(1,Math.round(l/(terrace?3.5:piazza?4.6:3.26)));
  const w=l/bays,full=avenue&&l>=3.65;
  for(let k=0;k<bays;k++){
   const x=(k+.5)*w;
   window(x,Math.min(w-.47,terrace?1.95:2.55),-floorH*(q.home.levels-1)-.37,-floorH*q.home.levels-.64,terrace?111:piazza&&q.j===6?115:113);
   for(let row=1;row<q.home.levels;row++){
    const y=-floorH*row;
    window(x,Math.min(w*.51,1.56),y+floorH-.70,y+.08,terrace||piazza&&row===2?110:114);
    if(!full)loggia(...p(x,.08,y),u,v,nx,ny,Math.min(2.74,w-.45),terrace?.74:1.04,terrace?0:1,!terrace&&(k+row)%3!==0,terrace)
   }
  }
  for(let row=1;row<q.home.levels;row++){
   const h=-floorH*row;
   if(full)loggia(...p(l/2,.09,h),u,v,nx,ny,l-.32,1.04,4,true,false);
   if(piazza)slab(l/2,.062,h-.15,l,.13,.16,0xd38c70)
  }
  if(piazza)slab(.25,.03,-10.75,.48,.12,10.75,0xe29f78);
  slab(l-.139,.15,lower-z,.106,.12,z-lower,terrace?0x63544b:0x994e36);
  cornice(P,u,v,nx,ny,l,z-.07,.165);
  if(terrace&&q.j===11){
   const h=-floorH*2;
   slab(l*.5,.63,h-.22,l-.21,1.24,.24,0xf1dfc4);
   slab(l*.5,1.13,h+.91,l-.16,.21,.17,0xffedd6);
   for(let i=.24;i<l-.2;i+=.29)slab(i,1.13,h,.12,.13,.94,0xf6e3c3)
  }
  return true
 }
 // Horizontal, rounded storage tanks bolted to a low curb, with a screw cap,
 // retaining ribs and a return line. The sun casts their shadow to the SE.
 for(let i=0;i<3;i++)tex(120+i,g=>roofDetails.tankPaint(g,i));
 // The cover has a raised grip and a ridged rim. Use one reusable surface
 // above a short collar so this tiny detail costs two triangles per tank.
 tex(123,g=>{
  const disc=(r,col,x=64,y=64)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,2*pi);g.fill()};
  disc(61,'#323038');disc(58,'#b3c0c5');disc(54,'#dee6e4',62,61);
  disc(49,'#222630');disc(42,'#535a66',62,61);
  const grad=g.createLinearGradient(36,31,86,87);
  grad.addColorStop(0,'#7c8591');grad.addColorStop(1,'#2c313d');disc(35,grad);
  g.fillStyle='#242732';g.fillRect(36,57,58,18);g.fillStyle='#80878d';g.fillRect(34,54,58,13);
  g.fillStyle='#e7e7e2';g.fillRect(35,54,55,4)
 });
 tex(124,g=>{
  g.fillStyle='#eeeae5';g.fillRect(0,0,128,128);
  for(let i=0;i<380;i++){
   const k=hash(i+44);
   g.fillStyle=k<.2?'#242839a3':k<.42?'#8465577f':'#ffffffdd';
   g.fillRect(hash(i+811)*128,hash(i+91)*128,4+hash(i+51)*11,4+hash(i+29)*8)
  }
 });
 function serbatoio(x,y,z,a,l,d,i){
  const c=cos(a),s=sin(a),at=(u,v,h)=>[x+c*u-s*v,y+s*u+c*v,z+h];
  const rect=(u,v,w,b,h,col)=>{
   quad(at(u,v,h),at(u+w,v,h),at(u+w,v+b,h),at(u,v+b,h),C(col))
  };
  const bottom=.15,center=bottom+d*.5,top=bottom+d;
  const shade=C(0x5d534a);
  const corners=[at(-l*.48,-d*.53,.018),at(l*.45,-d*.53,.018),at(l*.52,-d*.35,.018),at(l*.52,d*.36,.018),at(l*.45,d*.53,.018),at(-l*.49,d*.53,.018)];
  for(const p of corners){p[0]+=.29*d;p[1]+=.395*d}
  for(let j=2;j<corners.length;j++)tri(corners[0],corners[j-1],corners[j],shade);
  box(x,y,z+.016,l+.14,d+.16,.12,C(0xafa08b),a);
  rect(-l*.48,-d*.46,l*.96,d*.92,.144,0x443938);
  for(const u of [-.3,.3])rect(u*l-.115,-d*.52,.23,d*1.04,.31,0x6d6456);
  // Loft the curved top, carrying the moulded seams over the shoulder.
  let previous;
  for(const [f,r] of [[-.5,.64],[-.405,1],[.405,1],[.5,.64]]){
   const ring=[];
   for(let j=0;j<=6;j++){
    const t=-2.08+j*(4.16/6);
    ring.push([...at(f*l,r*d*.5*sin(t),center+r*d*.5*cos(t)),64+f*124,2+j*123/6]);
    if(j&&previous)quad(previous[j-1],ring[j-1],ring[j],previous[j],white,120+i)
   }
   if(Math.abs(f)===.5){
    const base=at(f*l,0,center);
    for(let j=1;j<ring.length;j++)tri(base,ring[j-1],ring[j],C([0x576473,0x827c73,0x1e537c][i]))
   }
   previous=ring
  }
  prism(x,y,z+top-.068,.227,.19,8,C(0xabafb1));
  const cap=(u,v)=>at(u,v,top+.128);
  patch(cap(-.263,-.263),cap(.263,-.263),cap(.263,.263),cap(-.263,.263),white,128+123);
  const u=l*.5+.086;
  rect(l*.44,-.047,u-l*.44,.094,center+.25,0x23252e);
  box(...at(u,0,.145),.09,.09,center+.13,C(0x384853),a);
  rect(u-.05,0,.1,.59*d,.168,0x222836);
  rect(u-.048,0,.032,.59*d,.177,0xb4c6ce);
  rect(u-l*.29,d*.59-.04,l*.29+.05,.086,.173,0x2a2a32);
  rect(u-l*.29,d*.59-.04,l*.29,.037,.179,0xc3c7c0)
 }
 // Irregular pieces of limestone and lava stone rest on the actual slope.
 // The lower edge catches the sun, the downslope edge is in its own shadow.
 function pietra(roof,x,y,r,ring,f){
  const tint=C(f<.28?0x625e57:f<.67?0x77736c:0x81796e);
  const base=ring.map(([a,b])=>[a,b,roof(a,b)[2]+.025,62+(a-x)*54/r,62+(b-y)*54/r]);
  const dark=C(0x48322a);
  const shadow=base.map(([a,b])=>[a+.085,b+.11,roof(a+.085,b+.11)[2]+.012]);
  for(let i=2;i<5;i++)tri(shadow[0],shadow[i-1],shadow[i],dark);
  const peak=[x+r*(f*.5-.34),y+r*(.17-.43*f),roof(x,y)[2]+(.63+f*.23)*r,64,61];
  for(let j=0;j<5;j++){
   const A=base[j],B=base[(j+1)%5],dx=B[0]-A[0],dy=B[1]-A[1];
   const lum=clamp(.98+(dx-dy)*.19/r,.58,1.26);
   tri(A,B,peak,tone(tint,lum),124)
  }
 }
 // Chiesa Madre. One registered outline for navigation, separate roof
 // planes in the renderer. The two aisles sit lower than the nave.
 // Visual interpretation of clips 1 (00:27,00:50) and 3 (00:20,03:17).
 // No video pixels are distributed with the game.
 tex(61,g=>{
  g.fillStyle='#242934';g.fillRect(0,0,128,128);
  const gold=['#dc8b37','#efae48','#bd642e','#ffcc6d'];
  for(let y=-2;y<18;y++)for(let x=0;x<16;x++){
   const h=x*8,l=y*8+((x%4===0)?0:x%4===2?8:4),v=hash(y*197+x+6000);
   g.fillStyle=y%2===0?gold[Math.floor(v*3.999)]:v>.5?'#254447':'#3e2e39';
   g.fillRect(h,l,7.8,7.8);g.fillStyle=y%2===0?'#ffe9a587':'#eeeecc3a';g.fillRect(h,l,7,1.2)
  }
  // The dome uses the right-hand half of this map for weathered lime.
  g.fillStyle='#ddcfc0';g.fillRect(64,0,64,128);
  for(let i=0;i<1360;i++){
   const k=hash(2300+i),x=64+64*hash(1702+i),y=hash(16564+i)*128;
   g.fillStyle=i%3?'#443a3630':'#fffced58';
   g.fillRect(x,y,.23+1.6*k,.4+hash(i+398)*2.5);
   if(i%53===1){g.fillStyle='#7255381f';g.beginPath();g.ellipse(x,y,1.4+k*2,3+6*k,.38,0,2*pi);g.fill()}
  }
 });
 function matrice(q,z,lod){
  const angle=-.247,c=cos(angle),s=sin(angle),h=z+2.15;
  const local=(u,v,H)=>[1651.7+c*u-s*v,724.3+s*u+c*v,H];
  const slab=(u,v,H,l,d,e,col)=>{const [x,y]=local(u,v,H);box(x,y,H,l,d,e,C(col),angle)};
  const stone=(a,b,h,g,shade=.87)=>{
   const l=hyp(b[0]-a[0],b[1]-a[1]);
   patch(a,b,[b[0],b[1],g],[a[0],a[1],g],tone(white,shade),54,l*26,(h-g)*25)
  };
  const lower=z-34;
  // Make each pitched panel use its own ridge direction and tile courses.
  function plane(u,v,U,V,a,b,high,low,brightness,k){
   const face=(x,y,H,p,w)=>[...local(x,y,H),p,w];
   const span=hyp(U-u,V-v),slope=hyp(a,b,high-low),length=span*17.4;
   const A=face(u,v,high,0,0),B=face(U,V,high,length,0);
   const D=face(u+a,v+b,low,0,slope*16.8),E=face(U+a,V+b,low,length,slope*16.8);
   quad(A,B,E,D,tone(white,brightness),k);
   stone(D,E,low,lower,b>0?.73:.97);
   const edge=(q,w)=>quad([q[0],q[1],q[2]],[w[0],w[1],w[2]],[w[0],w[1],w[2]-.16],[q[0],q[1],q[2]-.16],C(0x513728));
   edge(D,E);
   for(const [m,n] of [[A,D],[B,E]]){
    const t=[m[0],m[1],low];stone(t,n,low,lower,.88);
    tri([...m.slice(0,3),0,0],[...t,0,60],[...n.slice(0,3),122,60],tone(white,.88),54)
   }
  }
  const ridge=(u,v,U,V,H)=>{
   const [x,y]=local((u+U)/2,(v+V)/2,H);
   const a=angle+Math.atan2(V-v,U-u),l=hyp(U-u,V-v);
   box(x,y,H-.04,l,.29,.08,C(0x6a4537),a);
   const p=(j,d)=>[x+j*cos(a)-d*sin(a),y+j*sin(a)+d*cos(a),H+.07];
   patch(p(-l/2,-.12),p(l/2,-.12),p(l/2,.12),p(-l/2,.12),tone(white,1.15),29,l*39,127)
  };
  // Side aisles and clerestory. Keep the cross vault distinct from the main ridge.
  plane(0,-4,24.51,-4,0,-4.88,z-2.8,z-4.34,1.03,19);
  plane(0,3.54,24.38,3.54,0,4.87,z-2.8,z-4.34,.83,19);
  for(const [a,b] of [[0,24.46],[32.6,41.02]]){
   plane(a,-.42,b,-.42,0,-4.1,h,z,1.20,18);
   plane(a,-.42,b,-.42,0,4.13,h,z,1.025,18);
   ridge(a,-.42,b,-.42,h);
  }
  plane(28.55,-11.43,28.55,10.75,-4.27,0,h-.05,z,1.13,17);
  plane(28.55,-11.43,28.55,10.75,4.29,0,h-.05,z,.95,17);
  ridge(28.55,-11.43,28.55,10.75,h);
  for(const v of [-4.56,3.75]){
   slab(12.13,v,z-.30,24.4,.32,.27,0xddb780);
   slab(12.13,v,z-2.98,24.4,.21,.19,0xc0a37b);
   for(let j=0;j<5;j++){
    const u=3.12+j*4.54;
    slab(u,v,z-2.43,1.76,.18,1.72,0xeccba3);
    slab(u,v+.04,z-2.29,1.47,.22,1.49,0x3a3031);
    slab(u,v+.16,z-2.41,1.85,.29,.16,0xd4b489)
   }
  }
  for(const v of [-8.87,8.4]){
   slab(12.14,v,z-4.53,24.35,.27,.15,0xdac29a);
   slab(12.14,v,z-4.79,24.35,.27,.26,0x71503e);
   for(let j=0;j<6;j++)slab(.25+j*4.74,v,lower,.51,.38,z-4.6-lower,0xba9468)
  }
  for(const u of [24.55,32.52])slab(u,10.73,lower,.54,.42,z-.16-lower,0xa88762);
  slab(28.55,10.78,z-.29,8.76,.43,.22,0xe2c194);
  // West portal and its raised threshold.
  const floor=Z(1651.7,724.3)+1.55;
  slab(-.02,0,floor, .32,3.54,3.31,0xc8ad89);
  slab(-.13,0,floor,.2,2.77,3.43,0x282433);
  const curve=(a,r)=>local(-.26,r*cos(a),floor+3.26+r*sin(a));
  for(let j=0;j<14;j++){
   const a=j*pi/14,b=(j+1)*pi/14;
   tri(curve(a,1.45),curve(b,1.45),curve(0,0),ink);
   quad(curve(a,1.45),curve(b,1.45),curve(b,1.87),curve(a,1.87),C(j%2?0xc1aa97:0xe9d4b8))
  }
  slab(-.1,-.28,z-3.78,.22,1.65,2.93,0x353544);
  // South door opening onto Piazza Baldi Centellis.
  const street=Z(1669,729);
  slab(15.7,8.54,street-.24,3.33,.4,4.3,0xe4c89e);
  slab(15.7,8.71,street-.24,2.38,.21,3.81,0x493227);
  slab(15.7,8.66,street+4.03,3.69,.75,.32,0xc5a77d);
  // The cupola is weathered masonry. Vary daylight and surface texture
  // continuously across the shell, ending in an open, capped lantern.
  const [x,y,r]=D.wahrzeichen[q.w].kuppel,base=h-.32;
  prism(x,y,base-1.42,r+.09,1.76,24,C(0xb9a687));
  const ring=(i,j)=>{
   const az=j*pi/12,t=i*pi/18,d=r*cos(t),dx=d*cos(az),dy=d*sin(az);
   return [x+dx,y+dy,base+.30+sin(t)*r*.93,96+dx*6.48,63+dy*13.9]
  };
  for(let i=0;i<8;i++)for(let j=0;j<24;j++){
   const a=(j+.5)*pi/12,t=(i+.5)*pi/18;
   const light=.64+.29*sin(t)-(.19*cos(a)+.21*sin(a))*cos(t);
   quad(ring(i,j),ring(i,j+1),ring(i+1,j+1),ring(i+1,j),tone(C(0x837e76),light+.014*hash(j*96+i)),61)
  }
  const H=base+.30+.93*r;
  prism(x,y,H-.16,1.03,.22,12,C(0xebd2a7));
  prism(x,y,H+.03,.73,.96,8,C(0x453533));
  for(let j=0;j<8;j++){
   const a=j*pi/4;
   box(x+.74*cos(a),y+.74*sin(a),H+.04,.25,.23,1.09,C(0xe4be80),a)
  }
  prism(x,y,H+1.08,1.03,.16,12,C(0xa88056));
  prism(x,y,H+1.24,.99,.78,12,C(0xffcd83),.17);
  prism(x,y,H+2.02,.13,.43,6,ink,.065);
  // Square bell chamber and polychrome ceramic spire. The scaffold
  // visible in the reference is temporary and intentionally omitted.
  const [tx,ty,w,ang]=belfry[q.i],deck=h+6.84;
  const ledge=(l,H,e,k)=>box(tx,ty,H,l,l,e,C(k),ang);
  ledge(w,lower,deck-lower,0xb38a5b);
  for(const [a,L,t,K] of [[-5.22,w+.12,.33,0x775538],[-4.94,w+.26,.25,0xe6bf8c],[-.52,w+.24,.38,0xcaa571],[-.16,w+.51,.27,0x755039],[.11,w+.56,.15,0xf6d8a4]])ledge(L,deck+a,t,K);
  for(let i=0;i<4;i++){
   const a=ang+i*pi/2,u=cos(a),v=sin(a);
   const P=(d,l,H)=>[tx+d*u-l*v,ty+d*v+l*u,deck+H];
   const d=w/2+.011;
   patch(P(d,-2.62,-.52),P(d,2.62,-.52),P(d,2.62,-4.68),P(d,-2.62,-4.68),tone(white,.76-.09*v),60);
   for(const k of [-1,1]){
    const [x,y]=P(d,k*2.39,0);box(x,y,deck-4.62,.28,.46,4.1,C(0xd9b47c),a)
   }
  }
  ledge(w+.2,deck+.26,.035,0x806344);
  ledge(w-.02,deck+.295,.035,0xb39c7c);
  for(const a of [-1,1])for(const b of [-1,1]){
   const X=tx+(a*c-b*s)*2.55,Y=ty+(a*s+b*c)*2.55;
   box(X,Y,deck+.29,.66,.66,.22,C(0x554634),ang);
   box(X,Y,deck+.51,.57,.57,.33,C(0xc8a872),ang);
   prism(X,Y,deck+.84,.31,.52,8,C(0xf6d492),.11)
  }
  prism(tx,ty,deck+.33,w*.51,.32,8,C(0x59432e),w*.48,ang+pi/8);
  prism(tx,ty,deck+.58,w*.48,.18,8,C(0xd2a675),w*.48,ang+pi/8);
  const peak=deck+7.61;
  const side=(i,f,d=0)=>{
   const t=ang+pi/8+i*pi/4,rad=w*.46*f+d;
   return [tx+cos(t)*rad,ty+sin(t)*rad,peak-6.86*f]
  };
  for(let i=0;i<8;i++){
   const t=ang+(i+1)*pi/4;
   const to=(j,f)=>[...side(j,f),31+(j===i?-1:1)*30*f,126*f];
   tri(to(i,1),to(i+1,1),to(i,.001),tone(white,1.04-.23*cos(t)-.18*sin(t)),61);
   quad(side(i-.036,1,.04),side(i+.036,1,.04),side(i+.036,.025,.04),side(i-.036,.025,.04),C(0xe2b25f))
  }
  prism(tx,ty,peak-.22,.21,.36,8,C(0xca9f4f),.13);
  box(tx,ty,peak,.12,.12,1.26,ink);box(tx,ty,peak+.78,.82,.11,.13,ink,ang);
  duomoStairs(q,z,lod)
 }

 // Piazza Duomo. Local u grows downhill from the west portal. The broad
 // masonry stands above the cross-slope, with the original steps path below.
 function duomoStairs(q,z,lod){
  const a=-.2062,c=cos(a),s=sin(a),top=Z(1651.7,724.3)+1.55;
  const P=(u,v,h)=>[1651.7-u*c-v*s,724.3-u*s+v*c,h];
  const block=(u,v,h,w,d,r,t)=>{const [x,y]=P(u,v);box(x,y,h,w,d,r,t,a)};
  function slab(u,v,b,d,h,col){
   quad(P(u,v,h),P(b,v,h),P(b,d,h),P(u,d,h),col)
  }
  const stone=C(0xdac0a0),lip=C(0xffedcd),shadow=C(0x765c48),iron=C(0x302a2a);
  // Two flights, a deep landing and a slightly oblique join to the facade.
  const path=[[-.17,top],[1.68,top],[7.38,top-1.68],[9.78,top-1.68],[16.62,top-3.78]];
  let index=0;
  for(let j=0;j<4;j++){
   const [u,h]=path[j],[b,k]=path[j+1],n=[3,10,4,12][j],w=(b-u)/n;
   for(let i=0;i<n;i++,index++){
    const t=u+i*w,H=h+(k-h)*i/n,shade=.92+.11*hash(index+520);
    block(t+w/2,0,H-3.6,w+.005,5.94,3.6,tone(j%2?stone:C(0xc8ac90),shade));
    const step=j%2||(!i&&j===2);
    if(step)slab(t+.075,-2.77,t+.14,2.77,H+.008,tone(stone,.83));
    slab(t,-2.77,t+(step?.076:.025),2.77,H+.009,tone(shadow,step?.78:1.26));
    if(j%2||i===n-1)slab(t+w-.07,-2.77,t+w,2.77,H+.009,tone(lip,shade));
    slab(t,-2.77,t+w,-2.57,H+.012,tone(stone,.76));
    slab(t,2.67,t+w,2.78,H+.012,tone(stone,.88));
    if(lod>0)for(let f=-2.69+(index%2)*.62;f<2.74;f+=1.36){
     slab(t+.04,f,t+w-.07,f+.023,H+.009,tone(shadow,1.34))
    }
   }
   for(const side of [-1,1]){
    const v=side*2.88,N=Math.ceil((b-u)/1.8);
    // Solid stone piers and thin wrought iron between them.
    for(let i=0;i<=N;i++){
     if(j&&i===0)continue;
     const t=u+(b-u)*i/N,H=h+(k-h)*i/N;
     block(t,v,H-.12,.31,.31,1.08,C(0xb69b7a));
     block(t,v,H+.93,.37,.37,.095,lip);
     if(!i||!lod)continue;
     for(let m=1;m<6;m++){
      const d=(i-m/6)/N;
      block(u+(b-u)*d,v,h+(k-h)*d,.052,.052,.92,iron)
     }
    }
    for(const [w,r,col] of [[.33,.205,C(0xb0977d)],[.24,.225,stone],[.105,.94,iron],[.035,.953,C(0x847267)]]){
     quad(P(u,v-w/2,h+r),P(b,v-w/2,k+r),P(b,v+w/2,k+r),P(u,v+w/2,h+r),col)
    }
   }
  }
  // Small south-side seat and ornamental pot, clear of the street and steps.
  const [x,y]=P(11.2,4.37),[X,Y]=P(9.44,4.42);
  if(!lod||roadSide(x,y)>0||roadSide(X,Y)>0)return;
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
   const t=7.15+i*.83,v=2.86+j*.83;
   const stoneAt=(u,d)=>{const [a,b]=P(u,d);return ground(a,b,.12)};
   const A=stoneAt(t,v),B=stoneAt(t+.81,v),D=stoneAt(t,v+.81),E=stoneAt(t+.81,v+.81);
   if([A,B,D,E].every(p=>roadSide(p[0],p[1])<9))quad(A,B,E,D,tone(stone,.86+.13*hash(40+i*6+j)))
  }
  const H=Z(x,y)+.77,h=Z(X,Y)+.12;
  for(const u of [10.42,11.98])block(u,4.37,H-1.16,.11,.5,1.17,iron);
  for(let i=0;i<4;i++)block(11.2,4.16+i*.14,H,1.94,.118,.074,i%2?C(0x523e32):C(0x76513a));
  block(11.2,4.1,H,1.94,.09,.49,iron);
  prism(X,Y,h-.18,.29,.58,10,terra,.48);prism(X,Y,h+.38,.5,.1,10,C(0xd89361));
  prism(X,Y,h+.48,.4,.02,10,C(0x443020));
  for(let i=0;i<8;i++){
   const t=i*pi/4;
   prism(X+.23*cos(t),Y+.23*sin(t),h+.49,.18,.27+.2*hash(i+6),5,i%2?C(0x55713b):C(0x91a646),.07)
  }
 }

 // Additional terrace fittings are illustrative and fixed per roof. Candidate
 // boxes stay clear of coping, drains and the existing utility equipment.
 function roofFurniture(q,z,lod){
  const k=q.visualId,t=hash(k+202),r=q.rahmen,p=q.p;
  if(!lod||q.t!==2||t<.36||sceneIds.has(q.blockId*1000+q.j)||
     q.blockId===1077958533||!['lane','old','modern','corso','avenue'].includes(q.home.kind))return;
  const seed=k*257+19331,roll=hash(seed);
  if(roll>.64)return;
  const w=r.x1-r.x0,d=r.y1-r.y0,a=q.r??q.a,c=cos(a),s=sin(a);
  const stair=roll<.22&&w>=5.2&&d>=4.8&&t>=.62;
  const line=!stair&&roll<.37&&w>=4.45&&d>3.64;
  const pot=!stair&&!line&&roll<.54;
  const A=stair?1.64:line?1.65:pot?1.08:.87,B=stair?1.51:line?.88:pot?.49:.54;
  const margin=w>3.1&&d>3.3&&hash(k+4349)<.69?.96:.32;
  const U=.5*w-A-margin,V=.5*d-B-margin;
  if(U<0||V<0)return;
  const skylight=t<.62&&d>5.4&&w>5.2,antenna=hash(k+440)<.37;
  const dx=(r.x0+r.x1)/2,dy=(r.y0+r.y1)/2;
  let x,y;
  // Separating-axis test on each boundary segment, including re-entrant
  // corners where testing only the four box corners would give false fits.
  function fits(u,v){
   if(skylight&&Math.abs(u-.175*w)<A+1.49&&Math.abs(v)<B+1.3)return false;
   if(antenna&&Math.abs(u-.26*w)<A+.78&&Math.abs(v)<B+.43)return false;
   x=r.cx+u*c-v*s;y=r.cy+u*s+v*c;
   if(!inside(x,y,p))return false;
   const h=A+margin-.015,b=B+margin-.015;
   let X=p[p.length-2]-x,Y=p[p.length-1]-y,L=X*c+Y*s,M=Y*c-X*s;
   for(let i=0;i<p.length;i+=2){
    X=p[i]-x;Y=p[i+1]-y;
    const l=X*c+Y*s,m=Y*c-X*s;
    if(Math.min(l,L)<=h&&Math.max(l,L)>=-h&&Math.min(m,M)<=b&&Math.max(m,M)>=-b&&
      Math.abs(L*m-M*l)<=h*Math.abs(m-M)+b*Math.abs(l-L))return false;
    L=l;M=m
   }
   return true
  }
  const X=U*(hash(seed+1)<.5?-1:1),Y=V*(hash(seed+2)<.5?-1:1);
  if(!fits(dx+X,dy+Y)&&!fits(dx-X,dy+Y)&&!fits(dx+X,dy-Y)&&
     !fits(dx-X,dy-Y)&&!fits(dx-.45*U,dy+.31*V))return;
  const P=(u,v,h)=>[x+u*c-v*s,y+u*s+v*c,z+h];
  const slab=(u,v,h,l,b,e,col)=>box(...P(u,v,h),l,b,e,C(col),a);
  const sheet=(u,v,h,l,b,col)=>quad(P(u,v,h),P(u+l,v,h),P(u+l,v+b,h),P(u,v+b,h),C(col));
  const su=.20*c+.29*s,sv=.29*c-.20*s;
  const shade=(u,v,l,b,e)=>{
   const i=u+su*e-l*.5,j=v+sv*e-b*.5;
   quad(P(i,j,.022),P(i+l,j,.022),P(i+l,j+b,.022),P(i,j+b,.022),C(0x41332d),-2)
  };
  if(stair){
   // Limewashed stair head, hand-set coping, rainwater outlet and service door.
   const h=2.24+.32*hash(seed+3),wall=[0xe6ca98,0xb89c89,0xe1d7c6,0xc0ad92][k%4];
   shade(0,0,2.50,2.09,1.08);
   slab(0,0,0,2.32,1.88,h,wall);
   slab(0,0,h-.05,2.43,2,.08,0x645648);
   slab(0,0,h+.03,2.52,2.09,.13,0xe3d5ba);
   patch(P(-1.18,-.97,h+.17),P(1.18,-.97,h+.17),P(1.18,.97,h+.17),P(-1.18,.97,h+.17),tone(white,.88),26+k%3,86,74);
   const v=c>=0?1:-1;
   patch(P(-.94,.946*v,2.12),P(.23,.946*v,2.12),P(.23,.946*v,.02),P(-.94,.946*v,.02),white,62+k%6);
   slab(.89,v*1.01,0,.117,.127,h+.2,0x74736b);
   slab(.89,v*1.01,h+.2,.19,.18,.08,0xb0a484);
   sheet(-1.12,-.91,h+.182,2.24,.051,0x967f6d);
   sheet(-.72,-.53,h+.19,.57,.45,0x897566);
   slab(-.42,-.33,h+.19,.32,.30,.34,0xb69b77);
   slab(-.42,-.33,h+.53,.42,.4,.09,0xead6b4);
   return 'stairs'
  }
  if(line){
   // Lightweight steel drying frame with draped, individually pinned linen.
   const frame=0x5e6362,cloth=[0xfff5dc,0x99cad0,0xebe4d2,0xc9543e,0xd4e4e6,0x3e6479];
   shade(0,0,2.53,.61,1.21);
   for(const u of [-1.34,1.34]){
    slab(u,0,.04,.14,.53,.105,0xaf9270);
    slab(u,0,.14,.062,.062,1.45,frame);
    slab(u,0,1.55,.055,.59,.056,frame)
   }
   for(const v of [-.22,.22])sheet(-1.35,v,1.61,2.7,.036,frame);
   for(let i=0;i<4;i++){
    const u=-1.24+.62*i,l=.42+.14*hash(seed+8+i),v=(i===1||i===2)?.22:-.22;
    const col=C(cloth[(i+k)%cloth.length]),end=v+.18+.13*hash(seed+22+i);
    const top=P(u,v,1.62),corner=P(u+l,v,1.62);
    quad(top,corner,P(u+l,v-.16,1.12),P(u,v-.16,1.14),tone(col,.76));
    const hem=P(u+l+.03,end,.84),hem2=P(u+.03,end+.03,.87);
    const mid=P(u+l*.68,v,1.62),fold=P(u+l*.69+.03,end+.04,.81);
    quad(top,mid,fold,hem2,col);
    quad(mid,corner,hem,fold,tone(col,.84));
    if(i===2)quad(P(u+.024,end-.019,.98),P(u+l+.024,end-.048,.94),P(u+l+.02,end-.083,1.04),P(u+.02,end-.054,1.08),tone(col,.72));
    sheet(u+.07,v-.06,1.63,.045,.12,0xd6ac63);
    sheet(u+l-.1,v-.06,1.63,.045,.12,0xe5ca84)
   }
   return 'laundry'
  }
  if(pot){
   // Two or three earthenware pots with irregular foliage, kept low.
   for(let i=0;i<2+k%2;i++){
    const u=(k%2?-.69:-.39)+.67*i,v=(hash(seed+8+i)-.5)*.11,h=.31+.23*hash(seed+i+4);
    shade(u,v,.44,.47,.59);
    prism(...P(u,v,0),.159,h,6,C(0xde8650),.255);
    prism(...P(u,v,h),.218,.014,6,C(0x49382b),.218);
    const pt=(j,H,r)=>P(u+r*cos(j*2.4),v+r*sin(j*2.4),h+H);
    for(let j=0;j<7;j++){
     const tip=pt(j,.15+hash(seed+j+25)*.21,.31);
     const leaf=(j+i)%2?C(0x638445):C(0x91a157);
     tri(P(u,v,h+.04),pt(j-.16,.21,.17),tip,tone(leaf,.65));
     tri(P(u,v,h+.04),pt(j+.16,.21,.17),tip,leaf)
    }
    if(i===1)tri(P(u-.114,v,h+.43),P(u+.08,v-.08,h+.445),P(u,v+.1,h+.45),C(0xf77243))
   }
   return 'pots'
  }
  // Rendered flue stack with a paired ceramic chimney cap.
  shade(0,0,1.03,.61,.65);
  slab(0,0,0,1.04,.55,.09,0x726057);
  slab(0,0,.09,.91,.44,.59,0xc0a480);
  slab(0,0,.68,1.05,.6,.12,0xe5cfad);
  for(const u of [-.23,.23]){
   prism(...P(u,0,.8),.15,.35,7,C(0xdd8d50),.18);
   prism(...P(u,0,1.15),.12,.01,7,C(0x412b2a))
  }
  return 'flue'
 }

 // Seven quantised parcel contours have short crossing spurs. End them
 // at the local intersection so ear clipping never fills a concavity.
 // Work only on this renderer's copy, keeping the OSM data, collision
 // footprints, parcel IDs and other parts of each block unchanged.
 const roofTrims=new Map([
  [1076361112,[6,4,6,1089.607,993.921]],
  [1076362049,[5,0,2]],
  [1076373789,[8,4,2,921.6,1110.72]],
  [1076497208,[45,8,2]],
  [1077935622,[0,10,2]],
  [1078010516,[13,12,2]],
  [1078123484,[28,0,2]]
 ]);
 function roofOutline(q){
  if(q.sitr)return q.p;
  const edit=roofTrims.get(q.blockId);
  if(!edit||edit[0]!==q.j)return q.p;
  const p=q.p.slice();
  p.splice(...edit.slice(1));
  return p
 }
 // Extrude the surveyed upper outlines separately. A setback must leave the
 // lower terrace visible, including in the low-detail mobile path.
 function rooftopRooms(q,z){
  for(const e of q.equipment){
   if(e.feature)continue;
   const p=e.p,h=e.h,cap=[],top=z+h,door=e.kind==='stair',id=e.sitr??q.sitr;
   let area=0;
   for(let i=0;i<p.length;i+=2){
    const x=p[i],y=p[i+1],j=(i+2)%p.length;
    cap.push([x,y,top,(x-p[0])*16,(y-p[1])*16]);
    area+=(x-p[0])*(p[j+1]-p[1])-(y-p[1])*(p[j]-p[0])
   }
   triangles(cap,(a,b,c)=>tri(a,b,c,tone(white,.87+hash(id)*.15),26+id%3));
   for(let i=0;i<cap.length;i++){
    const [x,y]=cap[i],[X,Y]=cap[(i+1)%cap.length],l=hyp(X-x,Y-y);
    if(l<.005)continue;
    const u=(X-x)/l,v=(Y-y)/l,nx=area>0?v:-v,ny=area>0?-u:u;
    const pt=(t,d,a)=>[x+u*t+nx*d,y+v*t+ny*d,z+a];
    const edge=(t,d)=>[x+u*t+d*.44*h,y+v*t+d*.39*h,z+.03];
    if(.44*nx+.39*ny>0){
     const n=Math.ceil(l/1.35);
     for(let j=0;j<n;j++){
      const a=j*l/n,b=(j+1)*l/n;
      for(let d=1;d>.1;d*=.6){
       if(![edge(a,d),edge(b,d),edge((a+b)*.5,d)].every(([X,Y])=>inside(X,Y,q.p)))continue;
       quad(edge(a,0),edge(b,0),edge(b,d),edge(a,d),C(0x291e23),-2);break
      }
     }
    }
    const toneWall=tone(white,.87-.13*nx),slots=Math.max(1,Math.round(l/3.3));
    for(let j=0;j<slots;j++){
     const a=j*l/slots,b=(j+1)*l/slots;
     const curtain=b-a<1.8||h<2.1||ny<.14;
     patch(pt(a,0,h-.12),pt(b,0,h-.12),pt(b,0,-.04),pt(a,0,-.04),toneWall,
       (curtain?50:j===0&&(door||q.extraStorey)?40:30)+id%8)
    }
    const r=Math.min(.135,l*.19);
    quad(pt(0,0,h-.18),pt(l,0,h-.18),pt(l,0,h+.075),pt(0,0,h+.075),C(ny>0?0xab9170:0x806454));
    quad(pt(0,0,h+.075),pt(l,0,h+.075),pt(l,-r,h+.075),pt(0,-r,h+.075),C(0xeddaba))
   }
  }
 }

 // Small Delfino roof details from the two aerial views. Only explicit
 // items are painted. Vents and hatches are interpretations of their shapes.
 function delfinoDetails(q,z,roof){
  if(!q.equipment)return;
  for(const item of q.equipment){
   const f=item.feature;
   if(!f||!item.point||!item.size||!['step','red','glass','cap','square'].includes(f))continue;
   const [x,y]=item.point,a=item.ang*pi/180,c=cos(a),s=sin(a),p=q.p;
   const base=Number(item.baseRise||0),h=item.rise;
   const holes=Array.isArray(q.holes)?q.holes.filter(r=>Array.isArray(r)&&r.length>=6&&Number.isFinite(r[0])):[];
   if(!inside(x,y,p)||holes.some(r=>inside(x,y,r)))continue;
   // Include re-entrant edges in the fit, both for the item itself and
   // the shadow. A detail over an upper deck must remain on that deck.
   function clearRing(p,w,d,du,dv){
    let u,v;
    for(let i=p.length-2;i>=-2;i-=2){
     const j=i<0?p.length-2:i,dx=p[j]-x,dy=p[j+1]-y;
     const U=c*dx+s*dy-du,V=c*dy-s*dx-dv;
     if(i!==p.length-2&&Math.min(u,U)<=w&&Math.max(u,U)>=-w&&
        Math.min(v,V)<=d&&Math.max(v,V)>=-d&&
        Math.abs(u*V-v*U)<=w*Math.abs(v-V)+d*Math.abs(u-U))return false;
     u=U;v=V
    }
    return true
   }
   function fits(w,d,du=0,dv=0){
    return clearRing(p,w,d,du,dv)&&holes.every(r=>clearRing(r,w,d,du,dv))
   }
   let w=item.size[0]*.493,d=item.size[1]*.493;
   for(let j=0;j<12&&!fits(w,d);j++){w*=.89;d*=.89}
   if(Math.min(w,d)<.14||!fits(w,d))continue;
   const plane=(u,v,t)=>{
    const X=x+u*c-v*s,Y=y+u*s+v*c;
    return [X,Y,(base>0?z+base:roof(X,Y)[2])+t]
   };
   const contact=plane(0,0,0)[2],inclined=q.t!==2&&base===0;
   // Match the glass and metal flashing to the pitch. The little masonry
   // blocks have level tops and feet meeting the actual slope at each end.
   let high=contact;
   if(inclined)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
     high=Math.max(high,plane(i*w,j*d,0)[2]);
   const P=inclined&&f==='step'?(u,v,t)=>[x+u*c-v*s,y+u*s+v*c,high+t]:plane;
   const hue=C(parseInt(item.rgb.slice(1),16)),frame=C(0x413935);
   const area=(u,v,U,V,t,col,mat=-1)=>quad(P(u,v,t),P(U,v,t),P(U,V,t),P(u,V,t),col,mat);
   const inset=(b,t,col)=>area(-w+b,-d+b,w-b,d-b,t,col);
   const sharp=Math.min(.09,.16*w,.16*d);
   const red=f==='red'||(f==='step'&&(hue&255)>(hue>>8&255)*1.32);
   const lip=Math.min(h*.29,.14);
   if(!base&&(item.id!==676365||holes.length)){
    let du=(.31*c+.39*s)*h,dv=(.39*c-.31*s)*h;
    for(let j=0;j<8;j++){
     if(fits(w+Math.abs(du)/2,d+Math.abs(dv)/2,du/2,dv/2)){
      const cast=(u,v)=>plane(u+du,v+dv,.016);
      quad(cast(-w,-d),cast(w,-d),cast(w,d),cast(-w,d),C(0x372a27),-2);
      break
     }
     du*=.62;dv*=.62
    }
   }
   if(f==='cap'){
    const r=Math.min(w,d),H=high+h;
    prism(x,y,contact-.12,r*.8,H-contact+.09,8,tone(hue,.56),r*.7,a);
    prism(x,y,H-.04,r,.064,10,hue,r*.94,a);
    prism(x,y,H+.024,r*.68,.028,8,tone(hue,1.14),r*.61,a);
    continue
   }
   const ends=[[-w,-d],[w,-d],[w,d],[-w,d]];
   for(let i=0;i<4;i++){
    const [u,v]=ends[i],[U,V]=ends[(i+1)%4];
    const dx=U-u,dy=V-v,light=.77+.2*((c+s)*dx+(s-c)*dy)/hyp(dx,dy);
    const L=P(u,v,h-lip),R=P(U,V,h-lip);
    const wall=f==='step'?C(0xdac6a9):tone(hue,.78);
    quad(plane(u,v,-.015),plane(U,V,-.015),R,L,tone(wall,light));
    quad(L,R,P(U,V,h),P(u,v,h),tone(frame,light+.14))
   }
   inset(0,h,f==='glass'?frame:tone(hue,.73));
   if(f==='glass'){
    inset(sharp*.55,h+.018,C(0xd2c7af));
    inset(sharp,h+.03,C(0x20363b));
    const n=Math.max(2,Math.round(w*2/.56)),len=(2*w-2*sharp)/n;
    for(let i=0;i<n;i++){
     const l=-w+sharp+i*len+.028,r=l+len-.056;
     area(l,-d+sharp+.03,r,d-sharp-.03,h+.048,tone(hue,.63+.09*(i%3)));
     area(l,-d+sharp+.03,r,-d+sharp+.087,h+.056,C(0xc8e8ed))
    }
    quad(P(-w*.74,d*.62,h+.06),P(-w*.44,d*.62,h+.06),P(w*.46,-d*.62,h+.06),P(w*.21,-d*.62,h+.06),C(0xcdedf6),-2);
    if(d>.47)area(-w+sharp,-.032,w-sharp,.032,h+.078,C(0x222e30))
   }else if(red){
    inset(sharp*.55,h+.012,tone(hue,1.12));
    const n=Math.max(2,Math.round(d*2/.39)),pitch=(2*d-2*sharp)/n;
    for(let i=0;i<n;i++){
     const v=-d+sharp+i*pitch;
     area(-w+sharp,v,w-sharp,v+pitch,h+.023,tone(hue,.9+.14*((i*7)%3)));
     area(-w+sharp,v,w-sharp,v+.048,h+.036,tone(hue,.55));
     area(-w+sharp,v+.048,w-sharp,v+.082,h+.046,tone(hue,1.38))
    }
   }else if(f==='step'){
    inset(sharp*.42,h+.014,tone(hue,1.14));
    inset(sharp*1.52,h+.023,tone(hue,.64));
    const b=sharp*2.15,W=w-b,D=d-b;
    const tint=RGB((hue&255)*.74,(hue>>8&255)*.8,(hue>>16&255)*.87);
    patch(P(-W,-D,h+.037),P(W,-D,h+.037),P(W,D,h+.037),P(-W,D,h+.037),tint,23,Math.min(127,34*W),Math.min(127,34*D));
    // Fine seams across the coping, with the opening left free of props.
    const n=Math.ceil(w*1.55);
    for(let i=1;i<n;i++){
     const u=w*(2*i/n-1);
     for(const side of [-1,1])area(u-.018,d*side,u+.018,(d-b)*side,h+.05,tone(hue,.61))
    }
   }else{
    inset(sharp*.53,h+.017,tone(hue,1.33));
    inset(sharp*1.5,h+.032,frame);
    inset(sharp*2,h+.044,tone(hue,.94));
    if(w>.26&&d>.26)for(let i=-1;i<=1;i++)area(w*i*.26-.022,-d*.43,w*i*.26+.022,d*.43,h+.05,tone(hue,.52))
   }
  }
 }

 function buildRoof(q,lod){
  const p=roofOutline(q),r=q.rahmen,a=q.r??q.a,k=q.visualId,c=cos(a),s=sin(a),xm=r.cx,ym=r.cy;
  const {kind,levels:baseLevels,paint:style}=q.home;
  const zid=baseHeight(q);
  const special=q.t===undefined,terrace=q.t===2;
  // Per-section atlas, RGB coefficients, estimated rise/run and ridge displacement.
  const [m,red,green,blue,pct,shift]=q.copertura;

  const half=Math.max(.08,(r.y1-r.y0)/2),mid=r.y0+half,halfX=Math.max(.08,(r.x1-r.x0)/2),midX=r.x0+halfX;
  const pent=!terrace&&q.f===1,hip=!terrace&&q.f===2;
  const bias=hip||pent?0:half*shift*.002;
  const top=terrace?0:Math.min(special?3.5:pent?2.16:2.81,
   (hip?Math.min(halfX,half):pent?2*half:half-Math.abs(bias))*pct*.01);
  const xy=[],heights=[];
  for(let i=0;i<p.length;i+=2)heights.push(Z(p[i],p[i+1]));
  const z=Math.max(zid+q.eave-q.baseZ,Math.max(...heights)+2.25),lowest=Math.min(...heights)-1.4;
  if(q.i===238096302)return matrice(q,z,lod);
  if(kind==='poste')return ufficio(q,z);
  const ridge=Math.max(.045,Math.min(halfX,half));
  const offU=hash(k+531)*128,offV=hash(k+737)*128;
  const along=terrace?16.8:16.55+.58*hash(k+78);
  const across=terrace?16.5:16.53*Math.hypot(1,pct*.01);
  const hipEnd=hip?Math.max(.09,Math.min(half,halfX)):half;
  function roof(x,y){
   const u=(x-xm)*c+(y-ym)*s-midX,w=(y-ym)*c-(x-xm)*s-mid;
   const lift=terrace?0:pent?.5-w*q.s/(2*half):hip?Math.min(half-Math.abs(w),halfX-Math.abs(u))/ridge:1-Math.abs(w-bias)/(w>bias?half-bias:half+bias);
   return [x,y,z+top*clamp(lift,0,1),u*along+offU,(terrace?w:pent?w*q.s:Math.abs(w-bias))*across+offV,w-bias,u]
  }
  for(let i=0;i<p.length;i+=2)xy.push(roof(p[i],p[i+1]));
  const light=(side)=>{
   const lum=clamp(1.015+side*Math.min(1.27,pct/32)+(hash(700+k)-.5)*.045,.65,1.36);
   // Sky reflection cools the shaded pitch while keeping the sunlit clay warm.
   return RGB(Math.min(255,red*lum),Math.min(255,green*lum),Math.min(255,blue*(lum+Math.max(0,1-lum)*.235)))
  };
  const planes=terrace?[()=>0]:pent?[t=>half-q.s*t[5]]:[t=>half-t[5],t=>half+t[5]];
  if(hip)planes.push(t=>halfX-t[6],t=>halfX+t[6]);
  const coeff=[terrace?0:(pent?q.s:1)*(s-c)*.19,(c-s)*.19,(-c-s)*.19,(c+s)*.19];
  const tones=coeff.map(light);
  if(q.blockId===114429805)for(let f=0;f<4;f++){
   const k=tones[f];
   tones[f]=RGB(k&255,Math.min(255,(k>>8&255)*1.13),Math.min(255,(k>>16&255)*1.28))
  }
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
    const points=i<2?cut:cut.map(t=>[t[0],t[1],t[2],t[5]*along+offU,(Math.abs(t[6])-halfX+hipEnd)*across+offV]);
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
  let drain=false;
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
   if(!terrace&&!pent){
    // Gables and hips meet the wall on all the actual pitch boundaries.
    for(let a=0;a<planes.length;a++)for(let b=a+1;b<planes.length;b++){
     const l=planes[a](P)-planes[b](P),r=planes[a](Q)-planes[b](Q);
     if(l*r>=0)continue;
     const f=l/(l-r);
     if(f<.001||f>.999||knots.some(v=>Math.abs(v-f)<.001))continue;
     const v=roof(P[0]+f*dx,P[1]+f*dy);
     if(!planes.some(test=>test(v)<planes[a](v)-.002))knots.push(f)
    }
    if(knots.length>2)knots.sort((x,y)=>x-y)
   }
   for(let j=1;j<knots.length;j++){
    const t=knots[j-1],e=knots[j];
    const A=roof(P[0]+dx*t,P[1]+dy*t),B=roof(P[0]+dx*e,P[1]+dy*e);
    const x=A[0],y=A[1],X=B[0],Y=B[1];
    if(top>.01)quad(A,B,[X,Y,z],[x,y,z],tone(C([0xe5bd8d,0xc9885f,0xc5997b,0xe6cc9e][k%4]),illumination));
    const ledge=terrace?.44+hash(k+745)*.47:.10,band=terrace?.165+.085*hash(k+505):.12;
    if(terrace){
     // The same mesh carries the coping joints and the drip edge. The
     // recessed side is in shade, with a short shadow facing south-east.
     const y0=30*Math.floor(hash(k+127)*2.999);
     const start=hash(271+i*17+k)*128,end=start+l*(26+hash(k+209)*12);
     const corner=(x,y,h,d,t,w)=>[x-nx*d,y-ny*d,h,t,w];
     const strip=(h,d,v,H,D,V,col)=>quad(corner(x,y,h,d,start,v),corner(X,Y,h,d,end,v),
      corner(X,Y,H,D,end,V),corner(x,y,H,D,start,V),col,125);
     strip(z+ledge,0,91,z-.16,0,126,tone(white,illumination*.86));
     strip(z+ledge,0,y0+1,z+ledge,band,y0+28,tone(white,.95+hash(k+551)*.13));
     strip(z+ledge,band,91,z,band,126,tone(white,1.51-illumination*.74));
     const reach=.08+Math.max(0,-nx*.31-ny*.39);
     if(l>1.3&&half>.97&&halfX>.97){
      const U=u*(band+reach),V=v*(band+reach),D=band+reach;
      const at=(x,y,d)=>[x-nx*d,y-ny*d,z+.006];
      if(inside((x+X)*.5-nx*D,(y+Y)*.5-ny*D,p)&&inside(x+U-nx*D,y+V-ny*D,p)&&inside(X-U-nx*D,Y-V-ny*D,p))
       quad(at(x+u*band,y+v*band,band),at(X-u*band,Y-v*band,band),at(X-U,Y-V,D),at(x+U,y+V,D),C(0x41332d),-2)
     }
     if(!drain&&l>3&&half>1.65&&halfX>1.55&&hash(k+4349)<.69&&!sceneIds.has(q.blockId*1000+q.j)){
      const offset=1.35+(l-2.7)*hash(k+441);
      const spot=(t,d)=>[x+u*(offset+t)-nx*d,y+v*(offset+t)-ny*d,z+.012];
      const corners=[spot(-.34,.23),spot(.34,.23),spot(.34,.91),spot(-.34,.91)];
      if(corners.every(pt=>inside(pt[0],pt[1],p))){
       patch(...corners,white,255,127,127);drain=true
      }
     }
    }else{
     quad([x,y,A[2]+ledge],[X,Y,B[2]+ledge],[X,Y,B[2]-.16],[x,y,A[2]-.16],tone(C(0x684638),illumination));
     const rim=tone(cap,.79+.13*hash(2500+k));
     quad([x,y,A[2]+ledge],[X,Y,B[2]+ledge],[X-nx*band,Y-ny*band,B[2]+ledge],[x-nx*band,y-ny*band,A[2]+ledge],rim);
     // A shaded drip channel inside the eave on the low side of the roof.
     if(hyp(X-x,Y-y)>1.24&&Math.max(A[2],B[2])<z+.24&&half>1.3&&halfX>1.3){
      const gutter=(T,b,h)=>[T[0]-nx*b,T[1]-ny*b,T[2]+h];
      quad(gutter(A,.021,.12),gutter(B,.021,.12),gutter(B,.098,.12),gutter(A,.098,.12),C(0x513833))
     }
    }
   }
   // The north face is behind its own roof in the fixed projection.
   if(ny<=.008)continue;
   if(streetFront(q,P,u,v,nx,ny,l,z,lowest,kind))continue;
   const palace=kind==='ciaccio'&&nx>.44&&ny>.44&&P[0]+P[1]>2353;
   const frontArpa=kind==='arpa'&&nx<-.44&&ny>.45&&P[0]>1470&&P[0]<1483;
   let levels=baseLevels;
   if(q.fronts){
    const x=P[0]+dx*.5,y=P[1]+dy*.5;
    let nearest=100;
    for(const [a,b,n] of q.fronts){
     const d=(x-a)**2+(y-b)**2;
     if(d<nearest&&(a-x)*nx+(b-y)*ny>0){nearest=d;levels=clamp(n,Math.max(1,baseLevels-1),baseLevels+1)}
    }
   }
   const bays=q.doors&&l>5?q.doors:Math.max(1,Math.round(l/(kind==='corso'?3.6:3.26)));
   const slots=gates?.length?Math.max(1,Math.ceil(l/.29)):bays;
   const width=l/slots,modern=kind==='modern'||kind==='avenue';
   const seed=(q.home.seed??k*97)+i*13;
   const used=[];
   const pan=kind==='panitteri'&&nx<-.5&&l>13&&P[0]<1430;
   const lines=modern&&hash(seed+52)>.25&&l>3.7;
   const floorH=q.sitr?clamp((z-Z(P[0]+dx*.5,P[1]+dy*.5))/levels,2.52,3.8):(z-zid)/levels;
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
    const aged=!modern&&(style===2||style===4||style===7);
    const shutter=q.doors?40+style:shop?82+style:garage?72+style:j===0||hash(seed+j)>.6?40+style:30+style;
    wall(ground,bottom,shutter);
    wall(bottom,Math.min(lowest,bottom-1.6),aged?109:50+style);
    if(open&&ny>.31){
     // Tall, arched wooden cartsheds and their voussoirs occur along the Corso.
     const edge=(t,d,h)=>[mx+t*u+nx*d,my+t*v+ny*d,h];
     if(!shop&&!garage&&!modern&&width>2.36&&ground-bottom>2.61&&hash(seed+j*31)>.51){
      const rad=Math.min(1.16,width*.34),y0=ground-rad-.33;
      patch(edge(-rad,.032,y0),edge(rad,.032,y0),edge(rad,.032,bottom-.08),edge(-rad,.032,bottom-.08),white,111);
      const arch=(a,r)=>edge(Math.cos(a)*r,.042,y0+Math.sin(a)*r);
      for(let f=0;f<11;f++){
       const t=f*pi/11,h=t+pi/11;
       tri(edge(0,.039,y0),arch(t,rad),arch(h,rad),C(0x392824));
       quad(arch(t,rad),arch(h,rad),arch(h,rad+.17),arch(t,rad+.17),C(f%2?0xc99761:0xe9c38b))
      }
      for(const s of [-1,1])box(...edge(s*(rad+.08),.07,bottom-.1),.18,.16,y0-bottom+.11,C(0xc9a071),ang)
     }
     if(j===0&&l>3.1&&hash(seed+106)>.27){
      box(...edge(.18-width*.5,.087,bottom-.1),.092,.147,z-bottom+.14,C(modern?0x635e58:0x7f523e),ang)
     }
     if(aged&&hash(seed+78+j)>.47){
      const f=width*.46;
      patch(edge(-f,.021,bottom+.54),edge(f,.021,bottom+.54),edge(f,.021,bottom-.17),edge(-f,.021,bottom-.17),material,109,128,45)
     }
    }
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
  if(!q.street&&!q.equipment&&half>1.45&&halfX>1.55&&inside(xm,ym,p)&&!special&&kind!=='graffeo'&&kind!=='libasci'){
   const rnd=hash(k+202),h=roof(xm,ym)[2];
   if(terrace&&!sceneIds.has(q.blockId*1000+q.j)){
    if(rnd>=.36&&rnd<.62&&half>2.7&&halfX>2.6){
     const x=xm+.35*c*halfX,y=ym+.35*s*halfX;
     const local=(u,v,h)=>[x+c*u-s*v,y+s*u+c*v,z+h];
     const pane=(u,v,w,d,h,col)=>quad(local(u,v,h),local(u+w,v,h),local(u+w,v+d,h),local(u,v+d,h),C(col));
     if([[-1.28,-1.1],[1.28,-1.1],[1.28,1.1],[-1.28,1.1]].every(([u,v])=>inside(x+c*u-s*v,y+s*u+c*v,p))){
      // Skylights use a single inset slab and painted lapped panes. This
      // replaces the five separate box meshes on the old access hatch.
      const offset=(u,v)=>[x+c*u-s*v+.46,y+s*u+c*v+.59,z+.025];
      const cast=[offset(-1.26,-1.12),offset(1.26,-1.12),offset(1.26,1.12),offset(-1.26,1.12)];
      if(cast.every(pt=>inside(pt[0],pt[1],p)))quad(...cast,C(0x30222b),-2);
      box(x,y,z,2.3,1.96,2.08,C(0xc9ae8a),a);box(x,y,z+2.08,2.52,2.14,.16,C(0xe4cfad),a);
      patch(local(-1.17,-.98,2.26),local(1.17,-.98,2.26),local(1.17,.98,2.26),local(-1.17,.98,2.26),tone(white,.88),26+k%3,48,41);
      pane(-.57,-.39,1.52,1.04,2.267,0x5c4c41);
      box(x,y,z+2.27,1.45,.95,.15,C(0x4c433b),a);
      pane(-.68,-.44,1.36,.87,2.427,0xe3c8a9);
      const glass=hash(k+366)>.35;
      pane(-.63,-.39,1.26,.77,2.44,glass?0x253c45:0x49382c);
      for(let j=0;j<5;j++){
       const u=-.6+j*.25;
       pane(u,-.35,.20,.69,2.45,glass?[0x668694,0x526d7d,0x415767][j%3]:0x8c8272);
       pane(u,-.35,.2,.08,2.46,glass?0xaac7d3:0xc2b09c)
      }
      if(glass)quad(local(-.56,.32,2.47),local(-.35,.32,2.47),local(.32,-.35,2.47),local(.11,-.35,2.47),C(0xe9faff),-2);
      pane(-.66,-.045,1.32,.06,2.485,0x312d29)
     }
    }
    if(rnd>=.36&&hash(k+440)<.37){
     const x=xm+halfX*.52*c,y=ym+halfX*.52*s;
     box(x,y,z,.095,.095,3.8,ink);box(x,y,z+3.68,1.26,.084,.08,ink,a);
     for(const j of [-.47,-.24,0,.24,.47])box(x+j*c,y+j*s,z+3.72,.05,.54,.064,C(0x544e4c),a)
    }
   }else if(!terrace){
    if(q.blockId===114429805){
     // Small raised stairwell visible on the slope beside the fork.
     const x=xm+c*3.48-s*.35,y=ym+s*3.48+c*.35;
     box(x,y,z+.08,2.38,3.8,2.18,C(0xcfba97),a);
     box(x,y,z+2.25,2.62,4.01,.17,C(0xebe0c1),a);
     const local=(u,v)=>[x+u*c-v*s,y+u*s+v*c,z+2.44];
     patch(local(-1.19,-1.88),local(1.19,-1.88),local(1.19,1.88),local(-1.19,1.88),tone(white,1.1),26,60,98);
     box(x-.8*c-.95*s,y-.8*s+.95*c,z+2.46,.21,.21,.36,C(0x73645c),a);
     box(x-.8*c-.95*s,y-.8*s+.95*c,z+2.82,.33,.31,.05,C(0xade0df),a)
    }else if(k%3===0){
     box(xm,ym,h-.38,.56,.54,.99,C(0xbb8b62),a);box(xm,ym,h+.61,.72,.69,.14,C(0xefd2a6),a);box(xm,ym,h+.75,.32,.32,.025,ink,a)
    }
   }
  }
  roofDetails(q,(x,y,a,l,d,i)=>serbatoio(x,y,z,a,l,d,i),(x,y,r,p,f)=>pietra(roof,x,y,r,p,f));
  if(!q.street&&!q.equipment){if(terrace)roofFurniture(q,z,lod);}
  if(q.equipment){rooftopRooms(q,z);delfinoDetails(q,z,roof)}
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
 const sceneIds=new Set([...(gateData.dachszenen||[]).map(d=>d.geb*1000+d.j),...VITA.roofs.map(q=>q[4]*1000+q[5])]);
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
 for(const section of roofs){
  if(section.envelope&&section.roofIndex!==section.envelope.primary)continue;
  const q=section.envelope||section;
  const [a,b,x,y]=q.bb,h=baseHeight(q)+(q.eave-q.baseZ);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<q.p.length;i+=2){
   const u=Z(q.p[i],q.p[i+1]);min=Math.min(min,u);max=Math.max(max,u)
  }
  const top=Math.max(h,max+2.25);
  if(q.home.kind==='poste')add(1571,1599,480-shear*(top+1),510,{q});
  else if(q.i===238096302)add(1632,1694,b-shear*(top+22),739-shear*(min-7),{q});
  else add(a-1.6,x+1.6,b-shear*(top+(q.t===undefined?22:q.equipment?10:5)),y-shear*(min-2),{q});
  if(q.blockId===1076567015&&q.j===9)add(1346,1367,991-shear*top,1009-shear*(top-15),{ciaccio:q});
  if(q.t===2)deck.set(q.blockId*1000+q.j,top)
 }
 const terraceY=(x,y,k,j)=>y-shear*(deck.get(k*1000+j)??Z(x,y)+7);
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
 // Signed distance to forecourts and the parking apron is baked into the terrain.

 // Join the unmarked forecourt to Piazza Baldi Centellis in the kerb
 // field only. Keep the routing graph, crossfall and traffic lanes.
 if(streets.baldiSquare)for(let y=688;y<=743;y++)for(let x=1534;x<=1599;x++){
  if(inside(640+x/1.5,260+y/1.5,streets.baldiSquare))sideMap[2048*y+x]=(31<<3)|4
 }

 // Continuous stone pavement under and around the freestanding portal.
 // Keep the drivable centerlines and the traffic graph unchanged.
 if(navarroSquare)for(let y=874;y<=906;y++)for(let x=1306;x<=1343;x++){
  if(inside(640+x/1.5,260+y/1.5,navarroSquare))sideMap[2048*y+x]=(31<<3)|4
 }
 function roadSide(x,y){
  const i=Math.round((x-640)*1.5),j=Math.round((y-260)*1.5);
  return i>=0&&j>=0&&i<2048&&j<2048?sideMap[i+2048*j]>>3:32
 }
 // Park paths and low planting, restricted to the four surveyed footprints.
 // Heights follow the terrain. No changes to routing, traffic or collisions.
 {
  const patches=window.SR_SURVEY.green.patches;
  const M=parts[0],at=(x,y)=>Math.floor(3*(x-640))+4096*Math.floor(3*(y-260));
  let limit,seed=88602;
  const rand=()=>hash(seed++);
  function admit(x,y){return inside(x,y,limit)&&!occupiedAt(x,y)}
  function face(a,b,c,d,col,shadow=false){
   const x=(a[0]+c[0])/2,y=(a[1]+c[1])/2,v=planY(x,y),q=[a,b,c,d,col];
   add(x-2,x+2,v-2,v+2,shadow?{strip:q}:{park:q})
  }
  // Recover flagstone inside the mapped footways. Otherwise the vegetation
  // layer continues across their centres even between the pavement kerbs.
  function pathCover(x0,y0,x1,y1){
   for(let j=3*y0;j<3*y1;j++)for(let i=3*x0;i<3*x1;i++){
    const x=i/3,y=j/3,k=at(x+.01,y+.01),m=M[k]&15;
    if(m<8||m>13||!inside(x,y,limit))continue;
    const r=sideMap[Math.round((x-640)*1.5)+2048*Math.round((y-260)*1.5)];
    if((r>>3)>=15&&(r&7)===2)M[k]=(M[k]&240)|2
   }
  }
  function frame(x,y,u,v){
   return (a,b,h=.1)=>ground(x+a*u-b*v,y+a*v+b*u,h)
  }
  function curb(x,y,X,Y,skip){
   const L=hyp(X-x,Y-y),u=(X-x)/L,v=(Y-y)/L,n=Math.ceil(L/1.26),step=L/n;
   const p=frame(x,y,u,v);
   for(let i=0;i<n;i++){
    const a=step*i,b=a+step,t=(a+b)*.5,A=x+t*u,B=y+t*v;
    if(!admit(A,B)||roadSide(A,B)>8||skip&&skip(A,B,u,v))continue;
    const q=p(a,-.135),r=p(b,.135);
    if(!inside(q[0],q[1],limit)||!inside(r[0],r[1],limit))continue;
    face(p(a,-.24),p(b,-.24),p(b,.31),p(a,.31),ink,true);
    face(q,p(b,-.135),r,p(a,.135),C(0x675243));
    face(p(a+.012,-.12,.21),p(b-.012,-.12,.21),p(b-.012,.1,.21),p(a+.012,.1,.21),tone(C(0xe1caaa),.86+.18*rand()))
   }
  }
  function rim(p,skip,open=[]){
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if(!open.includes(i/2))curb(p[j],p[j+1],p[i],p[i+1],skip)
  }
  function seat(x,y,a){
   if(!admit(x,y)||roadSide(x,y)>10)return;
   const p=frame(x,y,cos(a),sin(a));
   const rail=(s,t,r,b,h,col,shade=false)=>face(p(s,r,h),p(t,r,h),p(t,b,h),p(s,b,h),C(col),shade);
   rail(-.91,1.08,-.29,.57,.11,0x211c23,true);
   rail(-.97,.97,-.33,.33,.32,0x382921);
   for(let i=0;i<3;i++)rail(-.94,.94,-.21+.18*i,-.064+.18*i,.47,i===1?0xad6d3b:0xc08249);
   rail(-.95,.95,-.32,-.22,.84,0x693822);
   for(const s of [-.79,.72])rail(s,s+.077,-.32,.29,.69,0x24352e)
  }
  function shrub(x,y,r){
   if(!admit(x,y)||roadSide(x,y)>7)return;
   const p=frame(x,y,1,0),c=tone(C(0x748736),.78+.4*rand());
   face(p(-r*.64,-r*.55),p(1.22*r,-.42*r),p(r,1.31*r),p(-r*.7,r),ink,true);
   for(let i=0;i<6;i++){
    const point=(k,s,h)=>p(r*s*cos(k*pi/3),r*s*sin(k*pi/3),h);
    face(point(i,1,.19),point(i+1,1,.19),point(i+1,.63,.54),point(i,.63,.54),tone(c,[.58,.51,.78,.94,1.13,.77][i]));
    const mid=p(0,0,.68);
    face(point(i,.63,.54),point(i+1,.63,.54),mid,mid,tone(c,.99+.32*rand()))
   }
  }
  // Tree-shaded paths in the triangular garden. Drop internal edges at forks.
  limit=patches[0].p;
  const alleys=patches.slice(8,11);
  const onPath=(x,y)=>alleys.some(k=>inside(x,y,k.p));
  const junction=(x,y,u,v)=>onPath(x+.25*v,y-.25*u)===onPath(x-.25*v,y+.25*u);
  rim(alleys[0].p,junction,[3]);rim(alleys[1].p,junction,[1,7]);rim(alleys[2].p,junction,[1,3]);
  for(const p of [[947,1321.6,.33],[956,1332.9,-.04],[967.8,1319,1.8],[984,1343.7,.8],[979,1355.9,-.79]])seat(...p);
  // Small dry garden, two diagonal pedestrian walks.
  limit=patches[1].p;
  pathCover(1691,478,1727,510);
  curb(1698.8,506.7,1702.7,506.9);
  curb(1707.1,507.4,1724,508.9);
  curb(1724,508.9,1723.4,494.6);
  seat(1719.5,497.1,-.7);
  for(const p of [[1700.2,505.9],[1701.3,506.1],[1702.3,506.15],[1722.6,495.4],[1722.8,496.5],[1722.8,497.6],[1723,498.7],[1709,506.6],[1710,506.7],[1711,506.8],[1723,505],[1723,504],[1723,503]])shrub(...p,.62);
  // Stone planters along the cross-shaped court.
  limit=patches[3].p;
  for(let i=11;i<=17;i++)rim(patches[i].p);
  for(const p of [[1165,856,1.63],[1168.2,865.3,0],[1174.6,865.1,0],[1182.2,860.3,0],[1188,860.25,0],[1170,843.6,0]])seat(...p);
  for(const [x,y,a,n] of [[1166,844,1.64,6],[1167.3,868,1.62,8],[1173,867,.01,4],[1176.9,869,1.56,6],[1180.5,862.6,-.02,16],[1180,857.5,.015,8]]){
   for(let i=0;i<n;i++)if(rand()>.16)shrub(x+i*1.12*cos(a)+rand()*.32,y+i*1.12*sin(a)+rand()*.27,.42+rand()*.27)
  }
  // Circular terracotta accent visible in both orthophotos. Reproduce the
  // footprint as paving, without assuming any obstacle or height.
  const radial=(k,r)=>ground(1170.3+r*cos(k*pi/12),854.8+r*sin(k*pi/12),.11);
  for(let i=0;i<24;i++){
   const band=(l,h,c)=>face(radial(i,l),radial(i+1,l),radial(i+1,h),radial(i,h),tone(C(c),.9+.15*rand()),true);
   band(0,.65,0xaf593a);band(.65,.84,0x775340);band(.84,2.1,0xb05a3f);band(2.1,2.26,0xfae1af);band(2.26,2.42,0x653628)
  }
  // Upper garden only. The lower half is a separate parking forecourt.
  limit=patches[18].p;
  pathCover(1589,417,1660,465);
  curb(1603.2,464.61,1609.92,463.6);curb(1609.92,463.6,1657.52,444.79);
  for(const p of [[1614,461.3,-.38],[1626,456.6,-.38],[1638.9,451.4,-.38],[1649,447.4,-.38]])seat(...p);
 }



 // Small road details stay in the depth buffer. They cannot overpaint roofs.
 tex(103,g=>{
  const ring=(r,c)=>{g.fillStyle=c;g.beginPath();g.arc(64,64,r,0,2*pi);g.fill()};
  ring(64,'#201e23');ring(59,'#998575');ring(52,'#252326');ring(47,'#544f49');
  g.translate(64,64);g.rotate(.75);g.beginPath();g.arc(0,0,44,0,2*pi);g.clip();
  for(let j=-42;j<48;j+=13){
   g.fillStyle='#24252b';g.fillRect(-50,j,100,6);g.fillRect(j,-50,5,100);
   g.fillStyle='#a09783';g.fillRect(-50,j+6,100,2)
  }
 });
 tex(104,g=>{
  g.fillStyle='#403833';g.fillRect(0,0,128,128);g.fillStyle='#958572';g.fillRect(6,6,116,112);
  g.fillStyle='#201f23';g.fillRect(13,15,102,100);
  for(let j=25;j<116;j+=18){g.fillStyle='#6b6257';g.fillRect(j,12,8,105);g.fillStyle='#b8aa8e';g.fillRect(j,12,3,100)}
 });
 function iron(q){
  const [x,y,a,m]=q,l=m===103?.445:.395,w=m===103?.445:.29;
  const u=l*cos(a),v=l*sin(a),s=-w*sin(a),t=w*cos(a);
  patch(ground(x-u-s,y-v-t,.042),ground(x+u-s,y+v-t,.042),ground(x+u+s,y+v+t,.042),ground(x-u+s,y-v+t,.042),tone(white,.88),m===103?231:104)
 }
 function lamp(q){
  const [x,y]=q,z=Z(x,y);
  const post=C(0x28272a),copper=C(0xb78b4b),dark=C(0x393336);
  quad([x-.07,y+.05,z+.05],[x+.07,y-.05,z+.05],[x+2.01,y+2.84,z+.05],[x+1.85,y+2.94,z+.05],C(0x18152b),-2);
  prism(x,y,z,.225,.36,7,post,.16);prism(x,y,z+.36,.15,.13,7,copper);
  prism(x,y,z+.49,.115,3.39,7,post,.075);prism(x,y,z+3.83,.21,.17,6,dark);
  prism(x,y,z+4,.22,.59,6,C(0xffde9a),.32);prism(x,y,z+4.59,.396,.13,6,post);
  prism(x,y,z+4.72,.34,.31,6,C(0x465147),.085);prism(x,y,z+5.03,.095,.09,6,copper)
 }
 const lamps=new Map(),fixtureCells=new Map();
 function fixtureNear(x,y){
  const a=Math.floor(x/9),b=Math.floor(y/9);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const l=fixtureCells.get(key(i,j));
   if(l&&hyp(l[0]-x,l[1]-y)<8)return true
  }
  fixtureCells.set(key(a,b),[x,y]);return false
 }
 function fittings(t,r){
  if((!t.imOrt&&t.streetId!==446)||r<1.38)return;
  let along=0,next=6+hash(t.p[0]*137+t.p[1])*10,j=0;
  for(let i=2;i<t.p.length;i+=2){
   const x=t.p[i-2],y=t.p[i-1],dx=t.p[i]-x,dy=t.p[i+1]-y,L=hyp(dx,dy);
   while(L>.01&&next<along+L){
    const u=dx/L,v=dy/L,a=x+u*(next-along),b=y+v*(next-along),f=j%2?1:-1;
    const seed=Math.floor(3109*a+817*b),drain=hash(seed+91)>.34;
    const d=drain?r-.34:r*.34,A=a-f*v*d,B=b+f*u*d,py=planY(A,B);
    if(roadSide(A,B)>=15&&!occupiedAt(A,B))
     add(A-1,A+1,py-1,py+1,{iron:[A,B,Math.atan2(v,u),drain?104:103]});
    for(const dir of [f,-f]){
     const px=a-v*dir*(r+.61),qy=b+u*dir*(r+.61),s=planY(px,qy);
     if(hyp(px-D.start[0],qy-D.start[1])<7||roadSide(px,qy)>13||occupiedAt(px,qy)||roofAt(px,qy+.41)||roofAt(px,qy+1.2)||fixtureNear(px,qy))continue;
     const l=[px,qy,s,s-4.34*shear,u*dir,v*dir];
     const k=key(Math.floor(px/span),Math.floor(s/span));
     if(!lamps.has(k))lamps.set(k,[]);lamps.get(k).push(l);
     add(px-.6,px+2.6,s-2,s+3.4,{lamp:l});break
    }
    j++;next+=16+9*hash(seed+7)
   }
   along+=L
  }
 }
 // The evening lights are drawn after the colour pass. Pool and bulb share
 // the same world anchor as the lamp, including the projected height.
 function illuminate(glow){
  for(let i=Math.floor((ox-9)/span);i<=Math.floor((ox+vw/kam.z+9)/span);i++)
  for(let j=Math.floor((oy-9)/span);j<=Math.floor((oy+vh/kam.z+9)/span);j++){
   const a=lamps.get(key(i,j));if(!a)continue;
   for(const [x,y,s,b,u,v] of a){
    glow(x+v*1.12,s-u*1.12,5.7,.74);
    glow(x,b,1.34,.92);
    glow(x,b,.39,1)
   }
  }
 }
 // The slope is visible in the kerb risers and terrain lighting alone.
 function slopeFurniture(t,r){
  if(r<1.6)return;
  for(let i=2;i<t.p.length;i+=2){
   const x=t.p[i-2],y=t.p[i-1],dx=t.p[i]-x,dy=t.p[i+1]-y,L=hyp(dx,dy);
   if(L<.2)continue;
   const X=dx/L,Y=dy/L,angle=Math.atan2(Y,X);
   for(let j=.1;j<L;){
    const trend=climb(x+j*X,y+j*Y,angle);
    const run=clamp(.171/Math.max(.04,Math.abs(trend)),.72,2.38);
    const step=Math.min(run,L-j),sample=j+.5*step;
    const a=x+sample*X,b=y+sample*Y,k=climb(a,b,angle);
    const rise=Math.abs(k),u=k<0?-X:X,v=k<0?-Y:Y;
    j+=step;
    if(rise<.054||step<.34)continue;
    const local=quota(a+u*1.35,b+v*1.35)-quota(a-u*1.35,b-v*1.35);
    if(local<.04)continue;
    for(const f of [-1,1]){
     const mx=a-f*v*(r+.46),my=b+f*u*(r+.46);
     if(roadSide(mx,my)>14||occupiedAt(mx,my))continue;
      const h=planY(mx,my),half=(step-.042)*.5;
      const pts=[[-half,-.39],[half,-.39],[half,.39],[-half,.39]].map(([m,n])=>{
       const A=mx+m*u-n*v,B=my+m*v+n*u;return [A,B,Z(A,B)+.15]
      });
      add(mx-1.6,mx+1.6,h-1.6,h+1.6,{pts})
    }
   }
  }
 }
 for(const t of roads)if(!t.d&&driveable.has(t.c))fittings(t,roadWidth(t));
 for(const t of roads)if(!t.d&&(driveable.has(t.c)||t.c==='footway'))slopeFurniture(t,roadWidth(t));
 // Inlaid street paint and stone nosings follow the road at its true
 // azimuth. Preserve the cadence around bends and across tile boundaries.
 function streetLines(t,step){
  const gap=step?.46:5.5,len=step?.076:2.5,w=step?roadWidth(t)-.085:.067;
  let progress=0;
  for(let i=2;i<t.p.length;i+=2){
   const x=t.p[i-2],y=t.p[i-1],dx=t.p[i]-x,dy=t.p[i+1]-y,L=hyp(dx,dy);
   if(L<.001)continue;
   const u=dx/L,v=dy/L;
   for(let j=-(progress%gap);j<L;j+=gap){
    const l=Math.max(0,j),r=Math.min(j+len,L),mid=(l+r)/2;
    if(r-l<.005)continue;
    const a=x+mid*u,b=y+mid*v;
    if(roadSide(a,b)<15||occupiedAt(a,b))continue;
    const h=planY(a,b),shade=.82+.17*hash(31*a+97*b);
    const paint=(start,end,color)=>{
     const p=(s,d)=>ground(x+u*s-v*d,y+v*s+u*d,.075);
     const strip=[p(start,-w),p(end,-w),p(end,w),p(start,w),color];
     add(a-1.6,a+1.6,h-1.6,h+1.6,{strip})
    };
    if(step){
     const c=(l+r)/2,uphill=Z(x+u*L,y+v*L)>Z(x,y);
     paint(l,c,uphill?ink:sand);paint(c,r,uphill?sand:ink)
    }else paint(l,r,tone(C(0xffedcf),shade))
   }
   progress+=L
  }
 }
 // Wear is fixed to a parking position, not to today's car. Only previously
 // marked streets receive painted dividers. Stone edges align with the strip.
 {
  for(const [index,b] of streets.bays.entries()){
   const {x,y,k,id,p}=b,u=cos(k),v=sin(k),slot=index*23+1213;
   const nearLot=id===230||id===516||id===285&&b.side<0;
   const mark=(a,h,c,d,col,at,z=.078)=>{
    const pts=[at(a,c,z),at(h,c,z),at(h,d,z),at(a,d,z),C(col)];
    const m=planY(x,y);add(x-4,x+4,m-4,m+4,{strip:pts})
   };
   const XY=(s,t,h)=>ground(x+u*s-v*t,y+v*s+u*t,h);
   if(hash(slot)<.64){
    const t=-.85+1.7*hash(slot+1),W=.06+.09*hash(slot+2);
    // Faint broken contact arcs and scuffed stone, clear of the footway.
    for(const side of [-.68,.68]){
     const a=t-.36-.39*hash(slot+side*2),end=t+.15+.45*hash(slot+5);
     mark(a,end,side-W*.56,side+W*.56,nearLot?0x82766c:0x28272a,XY);
     mark(end+.08,end+.19,side-W*.48,side+W*.55,nearLot?0x968679:0x363136,XY)
    }
   }
   if(id!==446&&id!==2&&id!==104)continue;
   const dx=p[4]-p[6],dy=p[5]-p[7],D=hyp(dx,dy);
   if(D<1)continue;
   const X=dx/D,Y=dy/D,B=b.side;
   const at=(s,t,h)=>ground(p[6]+X*s+Y*t*B,p[7]+Y*s-X*t*B,h);
   // At the outer lip: a narrow channel and occasional slotted drain.
   const off=id===104?.27:.08;
   mark(.035,D-.035,off,off+.15,0x231e21,at,.069);
   if(hash(slot+17)<.154){
    const m=D*(.36+.32*hash(slot+8));
    mark(m-.29,m+.29,off-.032,off+.28,0x917d69,at,.094);
    for(let i=0;i<5;i++)mark(m-.235+i*.099,m-.182+i*.099,off+.01,off+.246,0x191920,at,.106)
   }
  }
 }
 // A flush channel on the sports-ground apron. A continuous joint follows
 // the real carriageway tangent even at sub-texel shifts of the road map.
 {
  const way=streets.profiles.get(285),lo=way.near(790.5,1386).h,hi=way.near(854.1,1368).h;
  const n=Math.ceil((hi-lo)/1.46),length=(hi-lo)/n;
  const p=(s,d,h)=>{const a=way.at(s,-way.radius+d);return ground(a.x,a.y,h)};
  for(let i=0;i<n;i++){
   const a=lo+length*i,b=a+length,pt=p((a+b)*.5,0,0),x=pt[0],y=planY(x,pt[1]);
   const panel=(m,l,r,col,z)=>add(x-1,x+1,y-1,y+1,{park:[p(a+m,l,z),p(b-m,l,z),p(b-m,r,z),p(a+m,r,z),col]});
   panel(0,-.394,.381,C(0x5a4c43),.067);
   panel(.017,-.36,.295,tone(C(0xa5917c),.87+.17*hash(432+i)),.081);
   panel(.018,.295,.324,C(0xdac0a2),.098)
  }
 }

 for(const {p,color} of streets.paint){
  const strip=[];
  for(let j=0;j<8;j+=2)strip.push(ground(p[j],p[j+1],.12));
  const x=(p[0]+p[4])/2,y=planY(x,(p[1]+p[5])/2);
  strip.push(C(color));add(x-3.15,x+3.15,y-3.15,y+3.15,{strip})
 }
 for(const t of roads)if(!t.d&&['steps','secondary','tertiary'].includes(t.c))streetLines(t,t.c==='steps');
 // Local limestone, worn corners and joints. Stable world seeds keep the
 // texture and the small changes in tone consistent as the camera moves.
 for(let k=0;k<3;k++)tex(11+k,g=>{
  let seed=54786+507*k;
  const rnd=()=>hash(seed++);
  g.fillStyle=['#c2af97','#cbb9a1','#bfa991'][k];g.fillRect(0,0,128,128);
  for(let i=0;i<560;i++){
   const r=rnd()*rnd()*6+.6;
   g.fillStyle=rnd()>.45?'#79503432':'#fff4d73e';g.fillRect(128*rnd(),128*rnd(),r,r*(.5+rnd()))
  }
  g.fillStyle='#59483891';g.fillRect(0,0,128,4);g.fillRect(0,124,128,4);
  g.fillStyle='#fff4d681';g.fillRect(2,5,124,3);
  for(let j=0;j<20;j++){
   g.fillStyle=rnd()>.32?'#65493460':'#fff0bd66';
   g.fillRect(125*rnd(),rnd()>.5?0:121,2+rnd()*14,rnd()*9)
  }
  if(k===1){
   g.strokeStyle='#65473988';g.lineWidth=1.6;g.beginPath();g.moveTo(98,0);
   g.lineTo(91,16);g.lineTo(95,25);g.lineTo(80,40);g.stroke()
  }
 });
 function stairs(a){
  const inset=(A,B,k)=>A.map((t,i)=>t+k*(B[i]-t));
  const [p,q,r,t]=a;
  // A level tread, narrow lit uphill edge and dark downslope riser.
  const a1=[p[0],p[1],Math.max(p[2],q[2]-.03)],d1=[t[0],t[1],Math.max(t[2],r[2]-.03)];
  quad(p,t,d1,a1,C(0x543a30));
  const m=inset(a1,q,.13),n=inset(d1,r,.13),e=inset(q,a1,.13),f=inset(r,d1,.13);
  const seed=Math.floor(371*p[0]+853*p[1]),mottle=.88+.16*hash(seed+49);
  quad(a1,m,n,d1,tone(C(0x876f5f),mottle));
  patch(m,e,f,n,tone(white,mottle),11+Math.min(2,Math.floor(hash(seed)*3)),126,126);
  quad(e,q,r,f,tone(C(0xfde5bf),mottle))
 }
 let ox,oy,vw,vh,n,pad,side,scale,frame,rgb,tiles=new Map(),maxTiles,last=0;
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
  // Bake at the new close-up density even at speed. A constant scale
  // avoids throwing away the cache on every throttle or camera change.
  const res=clamp(Math.round(Math.min(vw,vh)*dpr*2.07/48),16,fast?30:26);
  const required=(Math.ceil(vw/kam.z/span)+2)*(Math.ceil(vh/kam.z/span)+2);
  if(scale!==res){
   tiles.clear();scale=res;n=span*scale;pending=null;pad=Math.ceil(.3*scale)+2;side=n+pad*2;
   rgb=new Uint8ClampedArray(memory,25*MB,side*side*4);
   frame=new ImageData(rgb,side,side);

  }
  maxTiles=Math.max(required+5,Math.min(62,Math.floor(24*MB/(side*side*5))))
 }
 function commit(g){
  if(frame.data.buffer!==memory)frame.data.set(rgb);
  g.putImageData(frame,0,0)
 }
 // Pré-render the next patch in strips, using exactly the same mesh and
 // depth buffer as an immediate render. Only complete frames enter the cache.
 let pending=null;
 const saved=new Uint32Array(memory,33*MB,1024*1024),pixels=new Uint32Array(memory,25*MB,1024*1024);
 const depth=new Float32Array(memory,29*MB,1024*1024);
 // Moving sprites are composited after the town. Retain the exact facade,
 // balcony and roof silhouettes from each tile's depth pass, in row spans.
 // One shared scratch window, no canvas readbacks or per-frame raster work.
 let beforeWalls;
 function streetMask(){
  const rows=new Uint32Array(n+1),spans=[];
  for(let y=0;y<n;y++){
   const k=(y+pad)*side+pad;
   let a=-1;
   for(let x=0;x<n;x++){
    if(depth[k+x]>beforeWalls[k+x]+.01){if(a<0)a=x}
    else if(a>=0){spans.push(a,x);a=-1}
   }
   if(a>=0)spans.push(a,n);
   rows[y+1]=spans.length
  }
  return spans.length?{rows,spans:new Uint16Array(spans)}:null
 }
 function clipTraffic(x,y){
  const r=3.4;let dirty=false;
  for(let i=Math.floor((x-r)/span);i<=Math.floor((x+r)/span);i++){
   const left=i*span,a=(x-r-left)*scale,b=(x+r-left)*scale;
   for(let j=Math.floor((y-r)/span);j<=Math.floor((y+r)/span);j++){
    const wall=tiles.get(key(i,j))?.mask;if(!wall)continue;
    const top=j*span,{rows,spans}=wall;
    const first=Math.max(0,Math.floor((y-r-top)*scale)),last=Math.min(n,Math.ceil((y+r-top)*scale));
    for(let v=first;v<last;v++)for(let p=rows[v];p<rows[v+1];p+=2){
     const u=spans[p],end=spans[p+1];if(u>=b||end<=a)continue;
     if(!dirty){ctx.beginPath();ctx.rect(x-r,y-r,2*r,2*r);dirty=true}
     ctx.rect(left+u/scale,top+v/scale,(end-u)/scale,1/scale)
    }
   }
  }
  if(dirty)ctx.clip('evenodd')
 }
 function* tileWork(i,j){
  const k=key(i,j),objs=index.get(k)||[],x=i*span-pad/scale,y=j*span-pad/scale,w=side/scale;
  const g=buf(side),xs=[x,x+w*.5,x+w],top=Math.min(...xs.map(u=>surface(u,y))),bottom=Math.max(...xs.map(u=>surface(u,y+w)));
  const stride=1.25,portal=objs.some(o=>o.p),walls=objs.some(o=>o.q||o.ciaccio);
  core.camera(side,side,x,y,scale,shear);
  // Shared grid vertices prevent adjacent cells from sampling the DEM four times.
  const west=stride*Math.floor(x/stride),east=x+w+stride;
  let previous=null,rows=0;
  for(let b=stride*Math.floor((top-2.5)/stride);b<bottom+3.75;b+=stride){
   const line=[];
   for(let a=west;a<=east+stride;a+=stride){
    const p=ground(a,b),j=line.push(p)-1;
    if(previous&&j){
     const A=previous[j-1],C=p;
     const f=clamp(1+.34*((C[2]-A[2])+.18*(line[j-1][2]-previous[j][2]))/stride,.70,1.25);
     quad(A,previous[j],C,line[j-1],RGB(133*f,128*f,115*f+13),0)
    }
   }
   previous=line;
   if(++rows%3===0){flush();yield}
  }
  for(const o of objs)if(o.strip)quad(...o.strip,-2);
  for(const o of objs)if(o.park)quad(...o.park);
  for(const o of objs)if(o.pts)stairs(o.pts);else if(o.iron)iron(o.iron);
  flush();
  if(walls){
   if(!beforeWalls||beforeWalls.length!==side*side)beforeWalls=new Float32Array(side*side);
   beforeWalls.set(depth.subarray(0,side*side))
  }
  let under=null;
  if(portal){
   const h=buf(side);commit(h);under=h.canvas
  }else if(walls)saved.set(pixels.subarray(0,side*side));
  yield;
  for(const o of objs)if(o.lamp)lamp(o.lamp);
  let blocks=0;
  for(const o of objs)if(o.q){
   building(o.q);if(++blocks%5===0){flush();yield}
  }
  for(const o of objs)if(o.ciaccio&&!objs.some(t=>t.q===o.ciaccio))building(o.ciaccio);
  flush();core.shade();commit(g);
  yield;
  // A low-resolution ground-only layer is needed solely where a projected
  // roof actually hides the road centre. Portals retain full resolution.
  if(walls&&!portal){
   let overlap=false;
   for(let r=pad;r<side-pad&&!overlap;r+=scale){
    const b=y+r/scale;
    for(let a=pad;a<side-pad;a+=scale){
     const z=depth[r*side+a]-512,u=x+a/scale;
     if(z<Z(u,b+z*shear)+2.35)continue;
     const t=surface(u,b);
     if(roadSide(u,t)>=16&&!occupiedAt(u,t)){overlap=true;break}
    }
   }
   if(overlap){
    const size=side/2,h=buf(size),frame=h.createImageData(size,size),data=new Uint32Array(frame.data.buffer);
    for(let p=0,j=0;j<side;j+=2)for(let k=j*side;k<(j+1)*side;k+=2)data[p++]=saved[k];
    h.putImageData(frame,0,0);under=h.canvas
   }
  }
  for(const o of objs){
   if(o.tree)drawTree(g,o.tree,scale,x,y+o.tree[1]-o.s);
   if(o.d)roofScene(g,o.d,scale,x,y+o.d.c[1]-o.s)
  }
  if(cityEdge)cityEdge(g,x,y,w,scale,planY);
  const tile={canvas:g.canvas,under,levels:roadLevels(x,y),mask:walls?streetMask():null};tiles.set(k,tile);
  while(tiles.size>maxTiles)tiles.delete(tiles.keys().next().value);
  return tile
 }
 // The depth buffer reveals the actual projected street, including the shadow
 // of the buildings. Cache one elevation per half metre while each tile bakes.
 // Walls, roofs and non-road surfaces do not take part in the colour wash.
 const samples=2*span;
 function roadLevels(x,y){
  const levels=new Float32Array(samples*samples);
  for(let b=0;b<samples;b++){
   const j=pad+Math.floor((b+.5)*scale/2);
   for(let a=0;a<samples;a++){
    const i=pad+Math.floor((a+.5)*scale/2);
    const z=depth[j*side+i]-512,u=x+i/scale,v=y+j/scale+z*shear;
    const sideValue=roadSide(u,v);
    if(sideValue<15||sideValue>31||Math.abs(z-Z(u,v))>.64)continue;
    levels[b*samples+a]=quota(u,v)
   }
  }
  return levels
 }
 // A sunlit uphill stretch and cooler shadow below the rider. Only a tiny
 // texture is updated when altitude changes, never the detailed town mesh.
 const relief=buf(1);
 let field=null,anchor=null;
 function streetLight(i0,j0,i1,j1){
  const height=Math.round(quota(R.x,R.y)*25)/25;
  const w=(i1-i0+1)*samples,h=(j1-j0+1)*samples;
  if(!field||field.width!==w||field.height!==h){
   relief.canvas.width=w;relief.canvas.height=h;
   field=relief.createImageData(w,h);anchor=null
  }
  if(!anchor||anchor.x!==i0||anchor.y!==j0||anchor.height!==height){
   const data=field.data;
   for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    const levels=tiles.get(key(i,j)).levels;
    let at=0;
    for(let b=0;b<samples;b++){
     let k=((i-i0)*samples+((j-j0)*samples+b)*w)*4;
     for(let a=0;a<samples;a++,k+=4){
      const meters=levels[at++];
      if(!meters){data[k+3]=0;continue}
      const up=meters>height;
      data[k]=up?255:8;data[k+1]=up?210:34;data[k+2]=up?130:77;
      data[k+3]=Math.min(up?58:99,(Math.abs(meters-height)-.19)*(up?25:42))
     }
    }
   }
   relief.putImageData(field,0,0);anchor={x:i0,y:j0,height}
  }
  ctx.drawImage(relief.canvas,i0*span,j0*span,w/2,h/2)
 }
 function progress(deadline){
  do{
   const r=pending.work.next();
   if(r.done){pending=null;last++;return r.value}
  }while(performance.now()<deadline)
 }
 function fetch(i,j){
  const k=key(i,j),tile=tiles.get(k);
  if(!tile){
   if(pending?.key!==k)pending={key:k,work:tileWork(i,j)};
   return progress(Infinity)
  }
  tiles.delete(k);tiles.set(k,tile);return tile
 }
 // A building south of the rider can obscure the lane even if neither
 // wheel is inside its footprint. Keep north fixed and fade that area only.
 function overlapAt(x,y){
  const py=planY(x,y);let top=0;
  for(let s=.38;s<4.2;s+=.47){
   const q=roofAt(x,y+s);if(!q)continue;
   const height=baseHeight(q)+q.eave-q.baseZ;
   top=Math.max(top,py-(y+s-shear*height)+.38)
  }
  return clamp(top*1.35,0,1)
 }
 let clearance=0;
 const aperture=buf(288);
 function paint(g,canvas,x,y){
  const k=1/scale;
  const r=canvas.width/side;g.drawImage(canvas,(pad-1)*r,(pad-1)*r,(n+2)*r,(n+2)*r,x-k,y-k,span+2*k,span+2*k)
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
  const target=portal?0:Math.max(overlapAt(R.x,R.y),overlapAt(R.x+.28,R.y),overlapAt(R.x-.28,R.y));
  clearance+=(target-clearance)*(1-Math.exp(-dt*(target>clearance?29:9)));
  if(clearance<.01&&target===0)clearance=0;
  opacity=Math.max(opacity,clearance*.83);
  const cutouts=[];
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const t=fetch(i,j);paint(ctx,t.canvas,i*span,j*span);
   if(t.under&&opacity>0&&Math.abs(R.x-(i+.5)*span)<14&&Math.abs(planY(R.x,R.y)-(j+.5)*span)<14)cutouts.push([t.under,i*span,j*span])
  }
  streetLight(i0,j0,i1,j1);
  if(cutouts.length)reveal(cutouts,opacity);
  const requested=last;
  if(!last&&performance.now()-begin<6){
   const vx=R.vx*.48,vy=R.vy*.48;
   let best=Infinity,ii,jj;
   for(let i=i0-1;i<=i1+1;i++)for(let j=j0-1;j<=j1+1;j++){
    if(tiles.has(key(i,j)))continue;
    const dx=Math.abs((i+.5)*span-kam.x-vx)-w/2,dy=Math.abs((j+.5)*span-oy-h/2-vy)-h/2;
    const score=Math.max(dx,dy)+.01*(dx+dy);
    if(score<best){best=score;ii=i;jj=j}
   }
   if(!pending&&best<span*.89&&(tiles.size<maxTiles||best<span*.54))
    pending={key:key(ii,jj),work:tileWork(ii,jj)};
   if(pending)progress(begin+(best<span*.28?6.6:4.7))
  }
  spiel.view3D={fast,yaw:-pi/2,tilt:Math.atan(1/shear),triangles:total,ms:performance.now()-begin,w:W,h:H,texelsPerMetre:scale,tiles:tiles.size,requested,baked:last,cache:occupied,clearance};
  return {ox,oy,z,under:!!portal}
 }
 function reset(){count=0;pending=null;clearance=0}
 return {render:draw,project,reset,planY,terraceY,illuminate,clipTraffic}
};
