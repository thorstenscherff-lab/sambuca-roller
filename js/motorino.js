// Motorino S1 · Kanten, Kontrastnähte und LED nach der Entwurfstafel.
(()=>{
'use strict';
const colors=[
 ['Himmelblau','#4cadde','#ade8ff','#225278','#ca562b'],
 ['Rot','#e34b35','#ffad72','#761e24','#e18137'],
 ['Mint','#67c7ad','#c2f4d0','#215854','#d85c32'],
 ['Anthrazit','#454957','#979d9c','#191e2c','#ff7928']
];
const paths=new Map(),plates=new Map(),coal='#141520',milk='#ffedc9';
function s1(g,paint,turn,rider,bank=0,braking=false){
 const [,sky,hi,low,rust]=colors[paint],kit=['#f4792a','#972e43','#238e88'][rider];
 const p=(d,c,l,w=3)=>{
  let v=paths.get(d);if(!v){v=new Path2D(d);paths.set(d,v)}
  if(c){g.fillStyle=c;g.fill(v)}
  if(l){g.strokeStyle=l;g.lineWidth=w;g.stroke(v)}
 };
 const disc=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=c;g.fill()};
 const pair=fn=>{for(let side of [-1,1]){g.save();g.scale(side,1);fn(side);g.restore()}};
 g.save();g.rotate(Math.PI/2);g.scale(.0105,.0105);
 g.lineCap='round';g.lineJoin='round';
 p('M-10 55H10V99Q10 106 0 106Q-10 106-10 99Z',coal);
 p('M-4 86V100M3 86V100',null,'#3b3b40',3);
 p('M-25 34L-18 83L-10 91H12L21 80L28 30Z','#11151c',coal);
 p('M-19 53L-15 76L-10 82M18 45L15 77',null,'#464344',3);
 // Rubber tread, shielded exhaust on the right, dark open tip facing back.
 p('M-9 90l9 5 9-5M-9 97l9 5 9-5',null,'#717273',1.45);
 p('M23 27L33 39L31 76L25 81L19 72Z','#343139',coal,3);
 p('M24 33L31 44L30 70L25 72Z','#a39c90');
 p('M29 43V58M24 74H30',null,'#fff2d6',2);
 disc(27.5,65,1.8,coal);
 p('M0-94L28-80L26-23L31 28L24 75L14 86H-14L-24 75L-31 28L-26-23L-28-80Z',sky,coal,5);
 p('M0-84L25-75L16-26L-16-26L-25-75Z',low);
 p('M-16-63L0-56L16-63L10-24H-10Z',sky);
 pair(()=>{
  p('M28-78L23-15L30 33L23 68L16 76L19 37L15 10L11-32L18-47Z',milk,'#683b32',2);
  p('M25-77L15-43L10-29V-45L21-80Z',rust);
  p('M28-65L24-11L29 32L19 10L20-10Z',rust);
  p('M23-16L16-5V1L23 6Z',low);
  p('M28 34L22 64L20 62L25 25Z',hi);
 });
 p('M-25 16L-22 60L-18 67L-21 25L-20 14Z',hi);
 p('M19-50L18-10L26 60L22 74L19 43L12-18Z','#411f273f');
 p('M-20 66L0 71L20 66L16 84L0 88L-16 84Z',low,coal);
 p('M-15 76L0 79L15 76L13 82H-13Z','#ff4727');p('M-9 78H9',null,'#ffb569',2);
 p('M-12-26Q0-34 12-26L22 21L18 60L12 69H-12L-18 60L-22 21Z','#4a3330',coal);
 p('M-10-24Q0-30 10-24L19 21L15 58Q14 65 7 65H-7Q-14 65-15 58L-19 21Z',milk,'#b48258',2);
 p('M-15 58L-18 21L-10-21L-12 24Z','#fffbe1');
 p('M4-24L17 21L13 55L9 62L10 22Z','#a8673b42');
 p('M-16 27L0 30L16 27M-11 60H11',null,'#b48868',1.8);
 // Two-tone stitched vinyl, amber lens edges and curved passenger grab rail.
 p('M-17 30Q0 36 17 30L14 56L10 62H-10L-14 56Z','#ecba7936');
 p('M-11 56L-14 35Q0 39 14 35L11 56',null,'#b6804b',1.2);
 p('M-9 55L-12 37Q0 41 12 37L9 55',null,'#fffbe1',1.6);
 p('M-14 68Q0 77 14 68',null,coal,4);
 p('M-14 68Q0 74 14 68',null,'#dcd7c9',1.6);
 p('M-18 74L-13 76L-16 79ZM18 74L13 76L16 79Z','#ffd772');
 g.save();g.translate(0,-75);g.rotate(turn);
 p('M-10-10V-38Q-9-44 0-44Q9-44 10-38V-10Z',coal);
 p('M-14 1L-10-34Q0-43 10-34L14 1Z',sky,coal);
 p('M-7-13L-5-32L3-34L0-23Z',hi);
 pair(()=>{
  p('M15-3L34-27',null,coal,4);
  p('M31-31L45-34L48-25L33-22Z','#b5bbba',coal,3.8);
  p('M34-30L43-31L36-25H34Z','#fffdde');
  p('M39-25L44-31L46-26Z','#597888');
  p('M28-13L39-11L46-7',null,'#a9a7a5',1.7);
  p('M16-12L47-3M20-2L42 6',null,coal,6);
  p('M25-6L47 0',null,coal,9);
  p('M29-7L45-2',null,'#505158',2);
 });
 p('M-28-16L-13-26H13L28-16L23 0L10 15H-10L-23 0Z',sky,coal,4);
 p('M-22-16L-12-23H12L22-16L12-18H-11Z',hi);
 p('M-20-15H20L14 5L0 10L-14 5Z',coal);
 p('M-12-11H12L9-1H-9Z','#65707b');p('M-10-9H0L-6-4H-11Z','#b7dfec');
 p('M-20-17H20',null,'#fdfde2',4.5);
 p('M-12-10H11L9-2H-9Z','#28637b');
 p('M-9-5Q-4-12 1-5M5-7H8',null,'#d4ffff',1.6);
 disc(-14,-4,1.7,'#ffb14d');disc(14,-4,1.7,'#86ffc1');
 p('M-21-19L-12-24H8',null,'#fffcd9',2.2);
 g.restore();
 if(rider>=0){
  // Shift shoulders and helmet toward the inside of a bend. Hands stay on the rotating grips.
  const dx=bank*11,dy=braking?-2:0;
  pair(side=>{
   p('M3 8L22-25L28-17L15 27L0 33Z','#152539',coal,4);
   p('M14 4L24-19',null,'#4c6877',4);
   let X=36*Math.cos(turn)+side*3*Math.sin(turn),Y=-75-3*Math.cos(turn)+side*36*Math.sin(turn);
   g.beginPath();g.moveTo(15+side*dx*.4,-3);g.quadraticCurveTo(40+side*dx*.6,-18,32+side*dx*.5,-40);g.lineTo(X,Y);
   for(let [c,w] of [[coal,21],['#5e2a29',16],[kit,13],['#ffe2a455',4]]){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
   // Shoulder patch and gathered fabric. Rotate the glove and cuff with the grip.
   g.save();g.translate(32+side*dx*.5,-40);
   p('M-6 2l9-4-4 5 6-1-8 5Z','#54263085');
   p('M-5-2L3-6',null,'#ffedbe92',1.8);g.restore();
   g.save();g.translate(X,Y);g.rotate(turn*side);
   p('M-7 12L5 13L5 17L-8 16Z',milk);
   p('M-7 9L6 10L5 13L-7 12Z',coal);
   disc(0,1,8.5,coal);
   p('M-6 0L-3-5L4-4L6 0L2 6H-4Z','#4a4543');
   p('M-4-2L3-1M-5 2L2 3',null,'#908a81',1.6);g.restore();
  });
  g.save();g.translate(dx*.55,dy);g.rotate(bank*.115);
  p('M-21-26Q0-40 21-26L24-7L15 19L-15 19L-24-7Z',kit,coal,4);
  p('M-17-23L0-28L17-23L14 15H-14Z','#193148',coal);
  p('M-11-18L-6 10L11 7L13-16Z','#2e4e6d');p('M-9 7H8',null,'#89aca9',2);
  p('M-12 2H10V6H-12Z','#f3ac53');p('M-15-9L-13 9M13-9L12 9',null,'#332732',2.6);
  p('M-12 1H10V12H-10Z','#182e40','#0e1929',1.5);
  p('M-12 2H11V6H-12Z','#ffba58');
  p('M-6 7H5M-14-10L-17-1M14-10L17-1',null,'#92c4d2',2);
  p('M8 3V9',null,milk,2);
  g.translate(dx*.4,-35);g.rotate(.26*turn);g.translate(0,35);
  disc(2,-28,24,'#17101c65');disc(1,-34,24,coal);disc(0,-36,20,low);disc(-2,-39,17,sky);
  p('M-17-40Q-11-25 7-26L-4-22Q-18-25-17-40Z',hi);
  p('M15-38Q14-23 4-21L11-20Q22-27 15-38Z',low);
  p('M-19-43Q0-58 19-43L15-56Q0-64-15-56Z',coal);
  p('M-14-52L6-57L-7-51Z','#adf0ff');
  disc(-9,-42,6,hi);disc(-10,-44,3,'#fffceb');
  p('M-14-35L-11-32M-7-31L-5-30',null,'#b7dff8',2.1);
  // High-gloss visor and recessed vents. Keep a bold outline at phone scale.
  p('M-17-45Q-12-54 9-56Q-4-55-12-45Z','#e7fbff');
  p('M-4-51L9-56L15-47Z','#41718a');
  p('M9-42L16-36L11-33L5-37Z',low);
  p('M-13-27Q0-17 14-30',null,'#17324f',2.5);
  p('M-6-22Q0-20 6-22',null,milk,1.8);
  p('M-6-47L4-46M-4-44H3',null,'#12304a9c',1.6);
  p('M-14-28Q-4-20 11-27Q16-33 13-38Q9-26-14-28Z','#16315462');
  g.restore()
 }
 g.restore();
 if(braking)flash(g,-.835,0,.148,.34)
}
function plate(i){
 if(!plates.has(i)){
  const cv=document.createElement('canvas');cv.width=248;cv.height=510;
  const g=cv.getContext('2d');g.translate(124,267);g.rotate(-Math.PI/2);g.scale(200,200);
  s1(g,i,0,-1);plates.set(i,cv)
 }
 return plates.get(i)
}
// Road traffic uses cached, hand-drawn silhouettes. Sizes match the gameplay footprints.
// All textures are made on demand. A colour/model pair shares its canvas across traffic.
const fleet=new Map();
function sprite(ref,w,h,paint){
 let image=fleet.get(ref);
 if(!image){
  // About 69 samples per metre. Retain one master per finish for all zoom levels.
  const scale=w>64?1.375:1;
  image=document.createElement('canvas');image.width=Math.round(w*scale);image.height=Math.round(h*scale);
  const g=image.getContext('2d');g.scale(image.width/w,image.height/h);g.translate(w/2,h/2);g.lineJoin=g.lineCap='round';
  function path(d,c,out,line=1.5){
   const p=new Path2D(d);
   if(c){g.fillStyle=c;g.fill(p)}
   if(out){g.strokeStyle=out;g.lineWidth=line;g.stroke(p)}
  }
  function box(x,y,a,b,r,c,o,l=1.5){
   g.beginPath();if(g.roundRect)g.roundRect(x,y,a,b,r);else g.rect(x,y,a,b);
   g.fillStyle=c;g.fill();if(o){g.lineWidth=l;g.strokeStyle=o;g.stroke()}
  }
  function disk(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  function grad(x,y,u,v,...stops){
   const q=g.createLinearGradient(x,y,u,v);
   stops.forEach((s,i)=>q.addColorStop(i/(stops.length-1),s));return q
  }
  function sides(fn){for(let j of [-1,1]){g.save();g.scale(1,j);fn(j);g.restore()}}
  paint(g,path,box,disk,grad,sides);fleet.set(ref,image)
 }
 return image
}
function cast(g,heading,w,h,reach){
 // The dominant sun comes from the same world direction as for buildings and people.
 const c=Math.cos(heading),s=Math.sin(heading),x=(.71*c+s)*reach,y=(c-.71*s)*reach;
 const shade=(u,v,a,b,col)=>{
  g.fillStyle=col;g.beginPath();
  if(g.roundRect)g.roundRect(u-a*.5,v-b*.5,a,b,Math.min(.4,b*.42));
  else g.ellipse(u,v,a*.5,b*.5,0,0,7);
  g.fill()
 };
 if(w<3){
  // Separate tire, machine and upper rider silhouette incl. head and handlebars.
  shade(0,0,w*1.08,h*.56,'#131020cd');
  shade(x*.36,y*.36,w*.93,h*.88,'#17101ec8');
  // A single cast silhouette prevents dark rings where the projections meet.
  const a=x*.76,b=y*.76;
  g.fillStyle='#160f237c';g.beginPath();
  g.moveTo(a-.24,b-.22);
  g.quadraticCurveTo(a+.09,b-.46,a+.64,b-.31);
  g.quadraticCurveTo(a+.76,b-.54,a+.84,b-.32);
  g.quadraticCurveTo(a+1.04,b,a+.84,b+.32);
  g.quadraticCurveTo(a+.76,b+.54,a+.64,b+.31);
  g.quadraticCurveTo(a+.09,b+.46,a-.24,b+.22);
  g.quadraticCurveTo(a-.7,b,a-.24,b-.22);g.closePath();
  g.moveTo(x+.61,y);g.arc(x+.33,y,.28,0,Math.PI*2);g.fill();
  return
 }
 shade(x,y,w*.947,h*.92,'#160f235e');
 shade(x*.52,y*.52,w*.987,h*.973,'#20141f62');
 shade(0,0,w*1.024,h*1.062,'#161622be');
 shade(0,0,w*.986,h*1.036,'#0e1114d2')
}
function flash(g,x,y,w,h,amber=false){
 const r=amber?.45:.54;
 const img=sprite(amber?'blinker':'brake',64,64,(ctx)=>{
  const grad=ctx.createRadialGradient(0,0,1,0,0,32),color=amber?'#ff971a':'#ff2b11';
  grad.addColorStop(0,color+'ee');grad.addColorStop(.4,color+'77');grad.addColorStop(1,color+'00');
  ctx.fillStyle=grad;ctx.fillRect(-32,-32,64,64)
 });
 g.drawImage(img,x-r,y-r,2*r,2*r);
 g.fillStyle=amber?'#ff9825':'#ff371a';g.fillRect(x-w*.5,y-h*.5,w,h);
 g.fillStyle=amber?'#fff885':'#fff4c4';g.fillRect(x-w*.26,y-h*.36,w*.52,h*.72)
}
function automobile(g,a,kind,t){
 const paint=a.farbe,van=kind===2,retro=kind===0;
 const car=sprite('car'+paint+kind,212,112,(c,p,r,d,grad,sides)=>{
  const rim='#15171e',trim='#443b37',bright='#fff9de',shade='#151523',rubber='#0e101a';
  const sheen=grad(0,-42,0,42,'#fffde36e','#ffc78b26','#ffebc607','#3323350d','#39203e27','#16132296');
  const glass=grad(0,-33,0,33,'#627e89','#243a48','#304960','#132232','#12202e');
  const skin=van?'M-95-33Q-95-41-86-41H70Q94-41 96-27V27Q94 41 70 41H-86Q-95 41-95 33Z':
   retro?'M-95-16Q-95-39-69-41H64Q88-41 93-23Q99 0 93 23Q88 41 64 41H-69Q-95 39-95 16Z':
   'M-95-22Q-95-37-74-40L-25-42L65-40Q91-40 95-22Q98 0 95 22Q91 40 65 40L-25 42L-74 40Q-95 37-95 22Z';
  sides(()=>{
   r(-71,34,32,8,2,rubber);r(40,34,32,8,2,rubber)
  });
  p(skin,paint,rim,4);p(skin,sheen);
  p('M-80-37L-34-40L69-37L77-34L-34-35Z','#fff7cb9e');
  p('M-70 33L60 32L78 37L43 40L-61 40Z','#27132468');
  p('M44-29L80-26Q87 0 80 26L44 29Z','#fff5d81a','#2e15264f',2);
  p('M49-25L78-23L56-20L51 14Z','#fff9de40');
  // Pressed hood lines, chrome grille trim and inset lower valance.
  p('M58-22L80-19Q83 0 80 19L58 23',null,'#fff8dd73',1.3);
  p('M59 20L80 18M58-24L78-21',null,'#4e28388d',1.1);
  p('M83-18L89-14V14L83 18Q88 0 83-18Z','#23212b');
  p('M84-14Q89 0 84 14',null,'#bdc9ca',1.1);
  r(85,-3,3,6,1.4,'#fcf2ce','#433a33',.8);
  p('M-90-15V15M-90-33L-83-37M-90 33L-83 37',null,'#20131d80',1.8);
  p('M-93-14V12',null,'#ffeecc88',1.8);
  p('M89-15L93-13V13L89 15Z',rim);
  p('M91-12V12',null,'#87949a',1.8);
  r(94,-6,2,12,1,bright);r(-96,-7,2,14,1,'#e1d7bc');
  // Rear glass and door cut lines differ between the three vehicle bodies.
  if(van){
   r(-90,-32,98,64,6,paint,trim,2);
   r(-88,-31,95,62,5,sheen);
   for(let j=-2;j<=2;j++){
    r(-81,j*11-1.6,80,3.8,1.9,'#43283b55');
    r(-80,j*11-1.6,79,1.45,.7,'#fffbd989')
   }
   p('M-89 0H-96M-73-34H10V34H-73',null,'#2613239c',1.7)
  }else{
   p(retro?'M-78-24Q-81-29-64-31H-35V31H-64Q-81 29-78 24Z':'M-75-26Q-75-29-66-30L-25-33V33L-66 30Q-75 29-75 26Z',glass,rim,3);
   p('M-70-26L-49-25L-64 4H-71Z','#d4e4dc39');
   for(let j=0;j<4;j++)p('M'+(-73+j*5)+'-24v48',null,'#fadbaf3b',1.2);
   p('M-77-27L-83-24V26L-77 28',null,'#2b1f26aa');
   p('M-78 20l5-25',null,shade,2);
   r(-78,-10,3.4,20,1.6,'#861d23')
  }
  // Driver cabin with a dark rim, reflected skylight, dash and wipers.
  const wind=van?'M31-31L55-32Q65-31 65 0T55 32L31 31Z':'M14-31L41-32Q56-31 56 0T41 32L14 31Z';
  p(wind,glass,shade,3);
  c.save();c.clip(new Path2D(wind));
  const xStart=van?34:22;
  sides(j=>{
   r(xStart,6,14,18,4,'#132431bb','#80919b55',1);
   r(xStart+1,8,7,14,3,'#9cc0bf33');
  });
  // Steering wheel, sunlit dashboard and the reflected outline of a narrow street.
  d(xStart+13,-14,7.4,'#131922');d(xStart+13,-14,5.6,'#68869878');
  p('M20-32H48L44-27L40-27L36-24L35-26L27-24L24-15L20-17Z','#b4dee7a8');
  p('M27 29L34 16L37 19L43 9L49 11L48 16L61 15L56 32H27Z','#141c2c75');
  p('M25-31L49-31L24 15L14 18Z','#d4f1f324');
  p('M27-34L56-33L19 36L7 36Z','#c7efff38');p('M60-35L63-35L37 36L27 36Z','#e7f9ff26');
  c.restore();
  const x=van?61:52;
  p('M'+(x-1)+'-26q5 27 0 52',null,'#101620',3.3);
  p('M'+(x-4)+'-22l-5 18m10 3l-5 20',null,'#141422',1.7);
  sides(j=>{
   // Window trim, joint between doors, recessed handles and mirrors.
   p(van?'M11 28H40L53 36H11Z':'M-61 35L-42 26H21L43 36Z',glass,rim,2.4);
   p(van?'M17 33L29 32L37 36H20Z':'M-50 35L-36 29L-12 30L-27 35Z',j===1?'#465969':'#b4d7de');
   if(!van){
    p('M-16 29H-11V36H-16Z',paint,rim,1);
    p('M-14 35V41',null,'#2a171d9e',2);
    r(-31,37,8,2.3,.8,trim)
   }
   r(van?15:-8,37,8,2.3,.8,trim);
   p('M29 36L33 46',null,rim,5);
   r(28,41,10,7,3,paint,rim,2);
   p('M30 43L36 42',null,'#fffdd5b0',1.4);
   if(retro){d(83,26,7.6,trim);d(83,26,5.7,'#d7c391');d(82,25,4.7,bright)}
   else{
    p('M79 34L88 18L92 19L89 33Z',bright,trim,2);
    p('M83 31L89 22',null,'#fffff8',2.4)
   }
   d(82,34,2.5,'#ffb341');r(-94,17,7,17,2,'#9b1d1b',rim,1.7);
   r(-93,18,3.2,11,1.3,'#fd6854');r(-93,30,4.5,4,1.3,'#ffaf3d')
  });
  const a=van?10:retro?-51:-43,l=van?24:retro?72:62;
  r(a,-29,l,58,6,paint,'#2f222e',2.4);
  r(a+1.6,-27,l-3.2,54,5,sheen);
  r(a+4,-27,l-8,3,1.5,'#fff7ca80');
  p('M'+(a+5)+' 25h'+(l-10),null,'#36283d55',1.35);
  p('M'+(a+7)+'-24h'+(l-18),null,'#fff5cd85',1.22);
  if(!van){
   p('M-92-11Q-86 0-92 11',null,'#20192299',1.25);
   r(-87,-3,3.2,6,1.6,'#ccd5ca',rim,1);
   sides(j=>{
    p('M-77 31L-66 37L-44 39M50 39L67 37L77 33',null,j===1?'#2011188f':'#ffebbf9d',1.8);
    r(-7,37,5.2,.9,.45,'#f5ededc9')
   })
  }
  if(retro){
   // Folded fabric roof on the old compact.
   r(-42,-21,52,42,6,'#191721','#d8c099',2);
   r(-40,-20,48,38,5,'#393339');
   for(let i=0;i<5;i++){r(-37+i*9,-19,1.5,36,.7,'#1b1822');r(-35+i*9,-19,1.2,36,.5,'#51474a')}
   r(-41,-18,3,35,1,'#958778')
   p('M-40-18L-21-19L-31 16L-40 16Z','#ffd6ab1d');
   p('M-36 17H6M-36-17H6',null,'#bbaa8e8a',1.2)
  }else if(!van){
   r(-13,-21,24,42,4,glass,rim,2);p('M-9-19H7L-11 13Z','#c1efff44');
   p('M-11-7L-4-20H2L-11 8ZM9-5V1L-2 17H-6Z','#e7f8ff52');
   p('M-11 11L8 4V19H-10Z','#10202f55');
   p('M-41-22H14M-41 22H14',null,'#56493159',1.2);
   p('M-34 0L-49 1',null,'#111522',2.5);d(-34,0,2.8,trim)
  }
 });
 g.drawImage(car,-2.12,-1.12,4.24,2.24);
 if(a.geparkt)return;
 if(a.braking)for(const j of [-1,1])flash(g,-1.82,j*.465,.125,.23);
 if(a.turn&&t% .66<.34){
  flash(g,1.64,a.turn*.67,.12,.12,true);
  flash(g,-1.81,a.turn*.65,.095,.105,true)
 }
}
function roadBike(g,t,police,intercept,traffic){
 const body=police?(intercept?'#d64434':'#1774c5'):traffic.farbe,ink='#101521';
 const bike=sprite('bike'+(police?'cop':'civ')+body,132,72,(c,p,r,d,grad,sides)=>{
  const kit=police?'#19374f':['#4f6c5a','#78473b','#426882','#c38f48'][parseInt(body.slice(3,5),16)%4];
  const finish=grad(0,-17,0,17,'#ffffcd7e','#ffedc70d','#2d1f3166');
  r(-51,-5,107,10,4,ink);r(-44,-16,75,32,14,body,ink,3);r(-42,-15,69,30,12,finish);
  r(-33,-12,43,24,10,'#4e3732',ink);r(34,-7,22,14,6,body,ink,2.4);
  r(47,-5,5,10,2,milk);
  p('M27-17L38-19Q49 0 38 19L27 17Z',body,ink,3);
  p('M33-14L38-14L40-1L37-6Z','#f4f3d9bd');
  p('M32-25V25',null,ink,5);
  sides(j=>{
   p('M35 14L47 21',null,ink,3);r(43,18,8,7,3,'#c7c4c0',ink,2);
   p('M-16 9L12 14L-5 18Z','#232732',ink,4);
   p('M-12 9L7 18L32 18',null,ink,11);
   p('M-12 9L7 18L32 18',null,kit,6.6);
   d(32,18,4,ink);
   if(police){
    r(-41,11,18,9,3,'#e1e9d8',ink,1.9);r(-37,14,10,3,1,body)
   }
  });
  r(-21,-15,24,30,9,kit,ink,3);r(-21,-14,23,26,8,finish);
  if(police)r(-16,-14,4,28,2,'#f1e7a2');
  d(6,0,14.4,ink);d(6,0,11.8,'#918d84');d(6,-1.7,10.6,milk);
  if(police)r(-4,-2,18,4,2,body);
  p('M10-11Q17 0 10 11L16 8Q21 0 15-10Z',ink);
  d(4,-6,3,'#fff');
  p('M11-7L15-6L17 2Z','#80bcd9');
  p('M-1 7Q5 12 10 5',null,'#59493e',1.4);
  p('M-17-10H-10M-17 10H-10',null,'#efddb286',1.7);
  p('M-38-9Q-41 0-38 9M-34-8V8',null,'#dbc5a486',1.5);
  sides(j=>{r(27,15,2,6,1,'#ece3cd');d(33,17,1.7,'#756c5b')});
  r(-46,-7,5,14,2,'#eb3529',ink)
 });
 g.drawImage(bike,-1.32,-.72,2.64,1.44);
 if(!police){
  if(traffic.braking)flash(g,-.875,0,.1,.25);
  if(traffic.turn&&t%.66<.34)flash(g,-.777,.263*traffic.turn,.12,.12,true);
  return
 }
 const j=t%.5<.25?1:-1,color=intercept?'#ff4331':'#158aff';
 const beam=sprite('beam'+color,110,110,(c)=>{
  const aura=c.createRadialGradient(0,0,3,0,0,55);
  aura.addColorStop(0,'#ffffff');aura.addColorStop(.12,color+'ef');aura.addColorStop(.35,color+'83');aura.addColorStop(1,color+'00');
  c.fillStyle=aura;c.fillRect(-55,-55,110,110)
 });
 g.fillStyle=ink;g.fillRect(-.788,-.33,.25,.66);
 g.fillStyle=color;g.fillRect(-.77,-.29,.21,.58);
 g.fillStyle='#132031';g.fillRect(-.77,-.038,.21,.076);
 g.drawImage(beam,-2.16,-1.5+j*.23,3,3);
 g.fillStyle='#fcfffa';g.fillRect(-.729,j*.173-.077,.14,.154)
}
window.S1={colors,draw:s1,plate,automobile,cast,roadBike};
})();
