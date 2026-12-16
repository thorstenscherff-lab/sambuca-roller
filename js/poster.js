// Titelillustration [A] – eigene Vektorzeichnung. Keine externe Grafik.
(()=>{
const icons={
audio:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',
mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
cup:'M6 3h12v5c0 11-12 11-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 4v5m-5 0h10',
play:'M5 3L21 12L5 21Z',pause:'M6 4h3v16H6zM15 4h3v16h-3z',
compass:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M16.5 7.5 14 14l-6.5 2.5L10 10Z',
rev:'M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6 M5 10l1 1 M11 6v1M19 13h-1',
heart:'M12 21C10 19 2 14 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 6-8 11-10 13z',
map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17'};
window.icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" fill="'+(['play','pause','heart'].includes(n)?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" d="'+icons[n]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
function paint(view){
const cv=view||document.getElementById('art'),g=cv.getContext('2d',{alpha:false});
let seed=31526,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
let W=view?660:innerWidth,H=view?480:innerHeight,dp=Math.min(2,devicePixelRatio,2400/Math.max(W,H)),port=W/H<=.9;
if(!view)return gangPoster(cv,W,H,dp);
cv.width=W*dp;cv.height=H*dp;g.scale(dp,dp);g.lineCap=g.lineJoin='round';
const ink='#102a35',cream='#fff0c7',dark='#132d35',red='#e93f21',rust='#9a261d',mint='#46817c';
function p(d,c,s,l=1){let z=new Path2D(d);if(c){g.fillStyle=c;g.fill(z)}if(s){g.lineWidth=l;g.strokeStyle=s;g.stroke(z)}}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function oval(x,y,w,h,c,a=0,s,l=1){g.beginPath();g.ellipse(x,y,w,h,a,0,7);g.fillStyle=c;g.fill();if(s){g.lineWidth=l;g.strokeStyle=s;g.stroke()}}
function grad(y,h,...cs){let f=g.createLinearGradient(0,y,0,y+h);cs.forEach((v,i)=>f.addColorStop(i/(cs.length-1),v));return f}
const line=(x,y,X,Y,c,l=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=l;g.strokeStyle=c;g.stroke()};
const at=(x,y,s,a=0)=>{g.save();g.translate(x,y);g.rotate(a);g.scale(s,s)};
const land=H*(port?.595:.515), ground=H*(port?.71:.82);
box(0,0,W,H,grad(0,land,'#207e99','#5fbfc2','#ffd58f'));
let sunX=W*(port?.335:.566),sunY=land-H*(port?.162:.257),r=Math.min(W*.175,H*(port?.118:.158));
let glow=g.createRadialGradient(sunX,sunY,0,sunX,sunY,2.1*r);glow.addColorStop(0,'#fff691ee');glow.addColorStop(1,'#ffee8b00');
box(0,0,W,H,glow);oval(sunX,sunY,r,r,'#fff4be');
for(let i=0;i<19;i++){at(rand()*W,land*(.14+.79*rand()),H*(.00035+.0013*rand()));g.globalAlpha=.42+rand()*.45;p('M-115 0Q-95-4-78-5Q-69-13-59-10Q-38-33-14-19Q-2-26 20-9L43-8L66-4L146 0Z','#ffedc8');g.restore()}
for(let i=0;i<6;i++){at((port?.16:.555)*W+(rand()-.42)*.24*W,land*(port?.73:.51)+rand()*.1*H,Math.min(W,H)*(.00024+rand()*.00046),rand()-.5);p('M-27-12Q-10-10 0 2Q7-10 27-9Q13-6 5 6L1 9L-4 8Q-12-5-27-12',ink);g.restore()}
// Largo San Michele. Plakatzeichnung nach den Ortsansichten, mit dem Portal des Palazzo rechts.
const S=view?1.27:Math.min(W*(port?.00178:.00145),H*(port?.00096:.00178)),cx=W*(view?.452:port?.493:.67),cy=H*(view?.76:port?.602:.578);
at(cx,cy,S);
const stone='#ffe0a2',terra='#a95435',pale='#fff2c3',bronze='#79433c',slate='#3c3440';
box(-2400,-22,4800,1380,grad(-12,311,'#e1a261','#bd714c','#713e43','#292d37'));
for(let i=0;i<17;i++){
 let y=i*5+1.86*i*i,h=4+3.72*i,step=h*2.35;
 for(let j=-Math.ceil(1220/step);j<Math.ceil(1220/step);j++){
 let x=j*step+(i%2?.5:0)*step,l=x*.0017;
 g.save();g.translate(x,y);g.transform(1,-.04,l,1,0,0);
 box(0,0,step-1,h-1,['#82463d','#ad6146','#7c4842','#995346','#663a39'][rand()*5|0]);
 box(1,0,step-3,1.3,'#fec87b');g.restore()
 }}
p('M-150-150L-217-138L-218-124L-302-121L-302 15L-142 1Z','#ce7b42',bronze);
// Angeschnittener Mauerzug am linken Bildrand
p('M-2200-1710L-227-187L-222-170L-224 24L-2200 810Z','#733931',ink);
p('M-2200-1698L-232-183L-231-76L-2190-357Z','#a95339',bronze);
p('M-2200-1460L-232-152L-231-129L-2190-1120Z','#532e31',bronze);
line(-2200,-1714,-226,-188,pale,9);
for(let i=0;i<165;i++){
 let x=rand()*560,y=rand()*(x*.86+187)-x*.63-164;
 box(-237-x,y,-rand()*29-3,3+rand()*5,'#ffc1772c')
}
p('M-238 23L-1600 478L-1510 237L-229-22Z','#301f2988');
p('M-226 22L-696 245L-846 183L-330 49Z','#28253466');
box(-216,-135,27,135,'#ac5934');box(-207,-88,15,32,slate);
for(let i=0;i<170;i++)box(-217+rand()*65,-124+rand()*116,2+rand()*8,rand()*4,'#ffe39866');
box(-150,-191,302,191,grad(-195,197,'#efa752','#ffd487','#a75637'));
box(-150,-90,300,90,'#65353c45');
box(144,-204,49,204,stone);
box(155,-157,30,53,bronze);
p('M69-187L69-225L102-225L105-187Z',stone,bronze);
p('M76-189V-207A9 10 0 0 1 94-207V-189Z',ink);
p('M79-195Q82-197 81-205Q85-210 89-205Q88-198 92-195Z','#ce8545');
line(85,-225,85,-240,ink,1.8);line(80,-236,90,-236,ink,1.7);
for(let y of [-193,-182,-95,-89]){
 box(-153,y,306,5,terra);box(-155,y-3,310,4,pale)
}
for(let side of [-1,1]){
 g.save();g.scale(side,1);
 for(let x of [49,133]){
  box(x,-184,12,181,'#d58b49');box(x,-180,5,177,stone);
  for(let y of [-183,-96,-12]){box(x-3,y,18,7,bronze);box(x-4,y-2,20,5,pale)}
 }
 for(let y of [-149,-62]){
  box(83,y-3,31,56,stone);box(87,y,22,49,slate);
  box(89,y+2,18,42,'#26606a');box(91,y+2,6,42,'#478888');box(98,y,2,46,ink);box(88,y+19,21,2,ink);
  p('M79 '+(y-4)+'q19-19 39 0Z',stone,terra,2);box(79,y-4,38,4,bronze);box(78,y-6,40,3,pale)
 }
 for(let j=0;j<3;j++){box(75-j*4,-12+j*4,45+8*j,4,bronze);box(75-j*4,-12+j*4,45+8*j,1.6,stone)}
 g.restore()
}
box(-54,-226,108,226,grad(-223,245,'#e7a24f','#f4be71','#facf86','#b15b3e'));
for(let i=0;i<195;i++)box(rand()*102-51,-218+rand()*123,rand()*7+2,rand()*2.6,'#a4523725');
for(let x of [-60,48]){
 box(x,-225,12,126,'#a55939');box(x+1,-225,7,126,'#f8cb84');
 for(let y of [-221,-207,-103]){
 box(x-3,y,19,6,terra);box(x-4,y-2,21,4,pale);oval(x+6,y+5,4,3,stone)
 }}
for(let i=-6;i<=6;i++){oval(i*7,-202,3,4,terra);oval(i*7-1,-204,2.4,2.5,stone)}
p('M-65-226L0-254L65-226L60-217H-60Z',stone,bronze,2);
p('M-49-228L0-248L49-228Z','#bb723d',terra);
p('M-39-228L1-245L43-228Z','#efb15d');
line(-66,-226,0,-255,pale,4);line(0,-255,66,-226,pale,4);
for(let i=-13;i<=13;i++)box(i*4.5-1,-222,2,4,bronze);
line(0,-255,0,-275,ink,2.1);line(-6,-268,6,-268,ink,2.1);
for(let [r,c] of [[26,terra],[24,pale],[22,bronze],[19,stone],[17,slate],[15,'#46838b']])oval(0,-156,r,r,c);
for(let i=0;i<12;i++){
 let a=Math.PI*i/6;line(0,-156,17*Math.cos(a),-156+17*Math.sin(a),ink,1.6)
}
oval(0,-156,8,8,stone,0,ink,2);
box(-10,-121,20,27,pale);box(-7,-119,14,24,bronze);
oval(0,-113,3,4,stone);p('M-3-109L-5-96H5L3-111Z',stone);
box(-45,-91,90,90,'#c37942');
p('M-24-5V-50A24 24 0 0 1 24-50V-5Z',slate,stone,6);
p('M-21-5V-48A21 23 0 0 1 21-48V-5Z','#272939',bronze,3);
for(let x=-15;x<=15;x+=5)line(x,-62,x,-5,'#4e3240',1.3);
oval(0,-37,4,4,ink,0,'#ffb643',1.6);
for(let s of [-1,1]){
 g.save();g.scale(s,1);
 p('M14-103L44-90H12L20-97Z',terra,stone,3);
 for(let x of [27,38]){
  box(x,-85,8,70,bronze);box(x,-83,5,60,stone);
  for(let y of [-82,-31,-13]){box(x-2,y,12,6,terra);box(x-2,y-2,12,4,pale)}
 }
 g.restore()
}
box(-45,-91,90,5,bronze);box(-46,-93,92,3,pale);
for(let j=0;j<4;j++){box(-30-j*4,-10+j*3,60+8*j,4,slate);box(-30-j*4,-10+j*3,60+8*j,1.5,stone)}
// Geschnittene Bäume links und rechts am Kirchenportal
function tree(x,y,r){
 at(x,y,r);
 oval(9,0,33,5,'#1c1b2b88');box(-10,-4,20,5,stone);
 p('M-3-4L-4-36L-22-60L-16-57L-1-42L7-63L13-65L2-34L3-4Z',bronze,ink);
 for(let j=0;j<95;j++){
  let a=rand()*6.28,d=Math.sqrt(rand()),u=Math.cos(a)*d*42,v=Math.sin(a)*d*22;
  oval(u,v-60,8+rand()*6,9, v>5?ink:v<-10?'#60813e':'#18493f')
 }
 for(let j=0;j<115;j++){let a=rand()*6.28,d=Math.sqrt(rand());oval(-4+Math.cos(a)*d*46,-66+Math.sin(a)*d*20,rand()*4,rand()*3,rand()<.52?'#afad47':'#497f44')}
 g.restore()
}
tree(-79,13,1.11);tree(97,4,.98);
// Palazzo Panitteri, Blick bergauf, steinerner Torbogen, Konsolen, Schmiedeeisen
p('M149-202L735-790L1250-790V520L149-2Z',grad(-325,430,'#f3a955','#ffc474','#be6440'),bronze,3);
p('M149-202L740-790L740-718L149-181Z',bronze);
line(148,-200,740,-790,pale,10);
for(let i=0;i<365;i++){let x=rand()*550+153,y=rand()*(x*.96+42)-x-28;box(x,y,rand()*15,rand()*4,'#77342d30')}
p('M185 16V-94C185-163 287-207 287-111V69Z',bronze,stone,13);
p('M194 20V-93C194-157 278-187 278-107V59Z','#392f39',terra,7);
line(230,-145,230,33,ink,4);
for(let j=0;j<8;j++){
 line(181,-83+j*13,189,-83+j*13,bronze,1.5);
 line(278,-93+j*19,296,-93+j*19,bronze,2)
}
p('M193-164L193-238L271-304L271-197Z','#234151',bronze,7);
for(let x=198;x<275;x+=12)line(x,-242-(x-198)*.81,x,-164-(x-198)*.4,ink,3);
for(let j=0;j<5;j++){
 let x=178+j*28,y=-149-j*11;
 p('M'+x+' '+y+'q-5 24 11 23l8-29Z',terra,bronze,2)
}
p('M168-161L313-222L313-202L168-147Z',terra,bronze,3);
line(168,-161,313,-222,pale,6);
for(let i=0;i<=14;i++){let x=169+10*i,y=-161-i*4.25;line(x,y,x,y-27-i*1.6,ink,2.8)}
line(168,-188,312,-273,ink,4);
for(let [x,y,r] of [[169,-95,.79],[297,-110,1.41]]){
 at(x,y,r);let l=g.createRadialGradient(0,0,0,0,0,65);l.addColorStop(0,'#fff8a4');l.addColorStop(1,'#ff9b0a00');box(-65,-65,130,130,l);
 p('M26-3Q21-33 0-22V-11M24-12Q4-8 9-22',null,ink,2.6);
 p('M-10-9L0-16L10-9Z',ink);p('M-8-8L-5 7L5 7L8-8Z',pale,ink,2);oval(0,10,3,3,ink);
 g.restore()
}
p('M149-3L830 296L830 386L149 4Z','#572f35');
line(149,4,830,386,stone,6);
g.restore();
// Feine Körnung wie bei einem gedruckten Plakat
let n=document.createElement('canvas');n.width=n.height=220;let u=n.getContext('2d'),img=u.createImageData(220,220);
for(let i=0;i<img.data.length;i+=4){img.data[i]=img.data[i+1]=img.data[i+2]=rand()<.5?255:0;img.data[i+3]=rand()*25}
u.putImageData(img,0,0);box(0,0,W,H,g.createPattern(n,'repeat'))
}
paint();let timer;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(document.body.classList.contains('home'))paint()},90)});window.poster=paint;
})();
