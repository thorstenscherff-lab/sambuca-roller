// Terrazzo Belvedere, die Crew und die Übergaben. Eigene Vektorpfade.
(()=>{
'use strict';
const night='#19162e',black='#121323',white='#ffefcb',sun='#ffce6b',rim='#ff945d',blue='#6be5dc';
function brush(g){
 g.lineJoin=g.lineCap='round';
 const at=(x,y,s=1,a=0,flip=1)=>{g.save();g.translate(x,y);g.rotate(a);g.scale(s*flip,s)};
 const p=(d,c,l,w=1.6)=>{const a=new Path2D(d);if(c){g.fillStyle=c;g.fill(a)}if(l){g.strokeStyle=l;g.lineWidth=w;g.stroke(a)}};
 const ln=(d,c,w)=>p(d,null,c,w);
 const oval=(x,y,w,h,c,l,t=1.8,a=0)=>{g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);if(c){g.fillStyle=c;g.fill()}if(l){g.lineWidth=t;g.strokeStyle=l;g.stroke()}};
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const grad=(y,h,...cs)=>{let v=g.createLinearGradient(0,y,0,y+h);cs.forEach((c,i)=>v.addColorStop(i/(cs.length-1),c));return v};
 return {at,p,ln,oval,box,grad}
}
const crew=window.CREW=[
 ['Nino','Denim','Ci siamo!'],['Giulia','Navigatorin','Andiamo!'],['Totò','Schrauber','Perfetto!'],['Zio Peppe','Bäcker','Bravo!'],
 ['Salvo','Il Conte','Bene.'],['Zara','La Volpe','Ottimo!'],['Rocco','Il Pilota','Grande!'],['Rosa','La Madrina','Grazie!'],
 ['Bruno','Il Toro','A posto!'],['Lia','La Notte','Grazie!'],['Turi','Il Vecchio','Salute!'],['Viola','La Rossa','Evviva!']
].map(([n,alias,say],i)=>[n,i===6?'#ad5d37':'#f0974c','#713626',alias,['#264861','#fcce96','#46492a','#f7dec5','#21182a','#9f1c1c','#165c67','#155545','#201e23','#341632','#795231','#195042'][i],'#ffa249',say]);
const portraits=new Map();
function person(g,i,x,y,w,flip=1,angle=0){
 if(!window.RITRATTI?.[i])return;
 if(!portraits.has(i)){
  const cv=document.createElement('canvas');cv.width=cv.height=600;
  const u=cv.getContext('2d');u.scale(600/362,600/362);
  u.lineJoin='round';u.lineWidth=.85;
  for(const [color,d] of RITRATTI[i]){
   const p=new Path2D(d);u.strokeStyle=u.fillStyle=color;u.stroke(p);u.fill(p,'evenodd')
  }
  portraits.set(i,cv);
  if(portraits.size>7)portraits.delete(portraits.keys().next().value)
 }
 g.save();g.translate(x,y);g.rotate(angle);g.scale(flip,1);
 g.drawImage(portraits.get(i),-w/2,0,w,w);g.restore()
}
function landscape(g,W,H,X,Y,S,evening=0){
 const {at,p,ln,oval,box,grad}=brush(g);
 let seed=741;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 box(0,0,W,H,grad(0,Y+18,...(evening?['#172657','#764978','#ef6880','#ffaf63']:['#205184','#84517b','#ff756f','#ffbe6e','#ffdf91'])));
 const sx=X-102*S,sy=Y-83*S;
 let glow=g.createRadialGradient(sx,sy,0,sx,sy,210*S);glow.addColorStop(0,'#ffec92ef');glow.addColorStop(1,'#ff824200');
 box(0,0,W,H,glow);oval(sx,sy,61*S,61*S,'#fff9cc');
 for(let i=0;i<37;i++){
  at(rnd()*W,Y-S*(48+rnd()*236),(.24+rnd()*.8)*S);
  p('M-123 0L-49-5L-28-14L9-13L25-18L44-13L50-6L113-5L127-2L18 0Z',i%3?'#ffe89a62':'#6c436f35');g.restore()
 }
 at(X,Y,S);
 for(let j=0;j<4;j++){
  g.fillStyle=['#dd7170','#ad4c65','#783957','#42294d'][j];g.beginPath();g.moveTo(-1800,300);
  for(let t=-1800;t<=1800;t+=9){
   let v=-76+j*23+10*Math.sin(t*.028+j*4)+13*Math.cos(t*.012+j*.7)+7*Math.sin(t*.043+j)-rnd()*6;
   if(j===0)v-=Math.max(0,42-Math.abs(t+252)*.47);
   g.lineTo(t,v)
  }
  g.lineTo(1800,300);g.fill()
 }
 for(let i=0;i<165;i++){
  let x=rnd()*1900-950,y=-45+40*rnd()+12*Math.sin(x*.038);
  box(x,y,1+rnd()*16,.5+rnd()*2,'#ffb06574')
 }
 box(-2000,-6,4000,1600,grad(0,310,'#d78966','#9b4c5c','#372541','#211c34'));
 for(let i=0;i<19;i++){let y=i*3+i*i*.97,w=8+i*3;
  for(let x=-940+(i%2)*w*.5;x<940;x+=w){
   g.save();g.translate(x,y);g.transform(1,0,x*.0025,1,0,0);box(0,0,w-1,2+1.93*i,'#361b3c44');box(0,0,w-2,.65,'#fbab7970');g.restore()
  }}
 box(-1600,-30,3200,33,'#80384a');box(-1600,-25,3200,5,'#4d2641');box(-1600,-31,3200,5,'#ffc079');
 for(let j=-38;j<=38;j++)box(j*42,-19,41,20,j%2?'#b35b51':'#ad5154');
 at(102,-9,1);
 for(let k=0;k<6;k++){box(-85-k*3,-24+k*6,170+k*6,6,'#673342');box(-85-k*3,-24+k*6,170+k*6,2.4,'#fed177')}
 for(let f of [-1,1]){
  g.save();g.scale(f,1);
  p('M80-32H98L112 16H96Z','#ffcb79','#8c4649');
  p('M98-32V9L112 16Z','#49233b');
  for(const [x,w] of [[22,13],[71,22]]){
   box(x,-160,w,136,'#a04a47');box(x,-160,w*.63,136,'#ffc574');box(x,-160,2,136,'#ffeba0');box(x+w-4,-160,5,136,'#5b283f');
   for(let j=0;j<7;j++){box(x,-142+j*18,w,.9,'#76304490');box(x+rnd()*5,-141+j*18,3,rnd()*12,'#8e484726')}
   for(let y of [-154,-36]){box(x-3,y,w+6,10,'#773448');box(x-3,y,w+4,3,'#ffdb85');box(x-2,y+5,w,2,'#d67550')}
  }
  g.restore()
 }
 for(let [y,w,h,c] of [[-176,96,23,'#783345'],[-175,97,14,'#dc794d'],[-177,100,5,'#ffd882'],[-170,98,3,'#893544'],[-158,96,3,'#ffc26b'],[-153,94,5,'#522442']])box(-w,y,2*w,h,c);
 for(let j=0;j<15;j++)box(j*13-92,-175,1.3,15,'#69304669');
 g.restore();
 for(let i=0;i<8;i++){at(-189+60*rnd(),-193-rnd()*53,.4+rnd()*.7,rnd()-.5);p('M-12-5Q-4-5 0 0Q5-5 14-4Q5-3 0 3Z',night);g.restore()}
 g.restore()
}
function grain(g,W,H){
 let n=document.createElement('canvas');n.width=n.height=180;
 let u=n.getContext('2d'),img=u.createImageData(180,180),s=843;
 for(let i=0;i<img.data.length;i+=4){s=Math.imul(s,16807);img.data[i]=img.data[i+1]=img.data[i+2]=s>0?255:0;img.data[i+3]=s&23}
 u.putImageData(img,0,0);g.fillStyle=g.createPattern(n,'repeat');g.fillRect(0,0,W,H)
}
function handle(g,x,y,s,a,paint=0){
 const {at,p,ln,box,grad}=brush(g),[,body,shine,low,orange]=S1.colors[paint];
 at(x,y,s,a);
 for(let f of [-1,1]){
  g.save();g.scale(f,1);
  ln('M50-6L86-73L98-74',black,8);ln('M49-6L86-73L98-74',white,2);
  p('M86-85L121-92L127-69L93-66Z',grad(-96,32,white,'#8dcfdc','#444769'),black,5);
  ln('M94-82L112-85',white,3);
  p('M53 7L120 10L145 24L144 34L75 28Z','#9fb5bb',night,4);
  p('M69-12L153-8L155 9L55 7Z',night,black,4);for(let n=0;n<11;n++)ln('M'+(92+n*5)+'-6l1 11','#4e3a58',2);
  p('M0 26L64 53L85 146L73 172L49 230H0Z',grad(25,193,low,body,low),black,5);
  p('M0 28L50 49L29 141L0 175Z',white,night,3);
  p('M50 49L62 55L38 141L29 141Z',orange);
  p('M69 68L79 112L71 109Z',shine);
  g.restore()
 }
 p('M-54-37H54L82-19L76 9L44 25L30 47H-30L-44 25L-76 9L-82-19Z',grad(-34,88,shine,body,low),black,5);
 p('M-37-35H37L18 20H-18Z',white,orange,5);
 ln('M-72-16L-48-30H-41M44-30H50L71-16',shine,3);
 p('M-71 126L71 126L66 154L-66 154Z',night,black,4);
 ln('M-56 140H56','#88deff',14);ln('M-57 139H57','#ffffed',8);
 p('M-49 167L49 167L35 208H-35Z',black);ln('M-30 179H30','#554d54',4);
 g.restore()
}
window.gangPoster=(cv,W,H,dp,card=false)=>{
 const g=cv.getContext('2d');cv.width=W*dp;cv.height=H*dp;g.scale(dp,dp);
 const port=W/H<=.9;
 const cx=card?W*.5:W*(port?.5:.704),cy=H*(card?.55:port?.525:.48),s=card?W/615:Math.min(W/(port?467:835),H/(port?810:444));
 landscape(g,W,H,cx,cy,s,card);
 const {at,p,ln,oval,box,grad}=brush(g);
 at(cx,cy,s);
 // Die drei Jugendlichen Nino, Giulia und Totò am Belvedere.
 person(g,1,-139,-86,204,1,-.04);person(g,2,144,-86,209,1,.025);
 handle(g,-193,120,.72,-.1,2);handle(g,184,121,.73,.11,1);
 person(g,0,-12,-111,277,1,-.041);
 handle(g,-9,145,.98,-.063,window.motorinoPaint||0);
 for(let f of [-1,1]){
  at(-9+f*124,138-f*8,1,f*.06,f);
  p('M-29 1L-14-14L12-18L31-9L36 3L29 16L11 19L-5 14L-14 3L-25 12L-33 10Z','#202237',black,3.8);
  p('M-23-1L-13-11L12-15L25-7L5-8L-11-3Z','#594364');
  ln('M-24-2L-15-13L6-17L15-15',rim,3);
  for(let j=0;j<4;j++)ln('M'+(-7+j*10)+' -3l3 13',black,3);
  g.restore()
 }
 g.restore();
 if(!card){
  if(port)box(0,H*.625,W,H*.38,grad(H*.63,H*.29,'#15132600','#161429c9','#130f27'));
  else{let v=g.createLinearGradient(0,0,W*.56,0);v.addColorStop(0,'#170f32da');v.addColorStop(1,'#1c112900');box(0,0,W,H,v)}
 }
 grain(g,W,H)
};
const facade=['#c4402d','#246376','#067572','#c15b22','#982d4b','#345791','#195453','#874268','#a27a23','#b33e31','#33502b'];
function glass(g,x,y,w,h,tone){
 const {box,ln,grad,oval}=brush(g);
 box(x-3,y-2,w+6,h+5,'#301d2b');box(x,y,w,h,grad(y,h,'#201427','#644044','#fb8c42'));box(x,y,w,3,tone);
 for(let j=1;j<4;j++)box(x+j*w/4,y,1,h,'#1c1a2a90');
 for(let j=0;j<4;j++){let a=x+6+j*(w-11)/3;box(a,y,1,7+j%2*4,night);oval(a,y+8+j%2*4,2.4,3,'#ffec9b')}
 box(x+3,y,3,h,'#ffffff27');box(x+9,y,1,h,'#ffffff55')
}
function front(g,q,art){
 const {box,p,ln,grad,at,oval}=brush(g);
 const id=art,kind=q.kind||'Officina',shade=facade[(id*7+Math.floor(id/8))%11];
 let state=2419+id*761,rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const nightShop=id%4===0,food=id<33,garage=id>=51;
 const sunlit=['#fed087','#ed9662','#ffe5b8','#efc790','#eaae91','#f3d9b1'][id%6];
 box(0,0,360,158,grad(0,158,...(nightShop?['#243364','#9f4f71','#f69162']:['#207c97','#ffba7d','#ff733c'])));
 oval(266,58,32,32,nightShop?'#ffdba2':'#ffedab');
 for(let j=0;j<16;j++){
  const h=rnd()*60+18,x=165+j*14;
  box(x,143-h,19,h,'#39243d');box(x,143-h,10,h,nightShop?'#764368':'#bb655a');
  for(let k=0;k<4;k++)box(x+3,148-h+k*11,3,6,rnd()<.42?'#ffc068':night)
 }
 box(0,126,360,32,'#33243a');
 at(110,75,1,((id%7)-3)*.016);
 g.translate(-110,-75);
 g.transform(1,-.04-(id%4)*.03,0,1,0,16);
 const width=207+(id%5)*6;
 if(id%5===1||id%5===2)g.transform(1,.125,0,1,0,-13);
 box(-14,-12,width+25,156,'#38243a');box(-6,-10,width+6,150,sunlit);
 box(0,0,width,143,grad(0,130,nightShop?'#7b3447ac':'#f9602228','#89392a1f','#431a37a0'));
 for(let i=0;i<150;i++){let x=rnd()*width,y=rnd()*132;box(x,y,1+rnd()*17,.35+rnd()*2.2,i%2?'#611b212a':'#ffeeb036')}
 for(let a=22;a<width;a+=62){
  box(a-3,-20,32,39,night);box(a,-20,23,36,shade);
  for(let j=0;j<7;j++)box(a,1+j*2,22,1,night);
  box(a+10,-20,2,37,night);
  box(a-7,14,39,4,'#ffe497');box(a-7,18,40,2,'#763435')
 }
 box(0,22,width+1,3,'#65353e');
 let text=q.name;
 const plate=id%2?night:shade;
 box(10,28,185,26,night);box(12,29,181,23,plate);box(13,30,179,.8,sun);box(13,50,179,.75,sun);
 g.textAlign='center';g.fillStyle=white;g.font='italic 1000 16px system-ui';g.fillText(text.toUpperCase(),103,46,171);
 const pillar=id%3===0?102:125;
 glass(g,17,64,pillar-22,62,shade);glass(g,pillar+7,63,188-pillar,73,shade);
 for(let i=0;i<10;i++){
  const x=19+i*(pillar-26)/10;
  if(garage){if(i%3===0){oval(x+5,108,11,13,night);oval(x+5,108,7,9,'#767584');oval(x+5,108,5,7,'#141727')}continue}
  for(let j=0;j<2;j++){
   let y=99+j*15;
   if(id<9||id===16||id===17||id===35||id===36){
    box(x,y-8,5,8,i%2?'#183943':'#7c331f');box(x+1.6,y-11,2,6,'#233a39');box(x,y-5,5,3,rnd()<.45?sun:white)
   }else if(food){
    const fruit=['#f35c25','#c38d28','#d7b727','#88a24c'][Math.floor(rnd()*4)];
    oval(x+3,y-3,4,4,id>=23&&id<27?'#f89b32':fruit,night,.7,-.5);
    oval(x+1,y-4,1.4,.8,white)
   }else{
    box(x,y-7-rnd()*4,7,11,[sun,shade,'#65c4bd','#ffc69e'][Math.floor(rnd()*4)])
   }
   box(x,y,12,2,night)
  }
 }
 // Auslagen nach Branche. Figuren und Auslagen sind Teil der fiktiven Handlung.
 if(id<9||id===16||id===17){
  box(24,93,61,24,night);box(25,94,59,19,'#9b251e');box(28,94,53,4,'#ed5f36');
  box(29,102,50,12,'#321f29');
  for(let i=0;i<3;i++){box(33+16*i,99,10,5,'#c7c9b8');oval(38+16*i,111,5,3,white);box(35+16*i,105,6,6,'#f8deb4')}
 }else if(id===9||id===14||id===15){
  oval(68,111,33,28,'#462737',night,2);oval(68,111,25,20,night,white,2);
  for(let i=0;i<6;i++)oval(50+7*i,109,4,6+rnd()*6,i%2?sun:'#dd4321');
  box(27,113,80,5,'#a45232')
 }else if(id===20||id===21){
  for(let j=0;j<4;j++){let x=35+j*18;p('M'+(x-6)+' 99h13l-6 15Z',sun,night);oval(x,97,8,8,[white,'#ae4935','#91bf80','#feac60'][j],night)}
 }else if(id>=23&&id<27){
  for(let i=0;i<7;i++){oval(29+i*10,105,5,13,'#ec9036',night,1,-.38);for(let n=0;n<3;n++)box(23+i*10+2*n,98+n*5,5,2,'#ffdea2')}
 }else if(id>=33&&id<=34){
  for(let i=0;i<6;i++){box(26+i*13,77,1,16,white);oval(26+i*13,96,5,10,'#c03926',night,1,-.18)}
 }else if(id>=42&&id<=44){
  box(21,83,74,2,'#ffe7a9');
  for(let i=0;i<3;i++){at(35+i*24,86,1);p('M-3 0L-12 5L-9 12L-7 11L-8 29H8L7 11L9 12L12 5L3 0Q0 6-3 0Z',[white,shade,'#da4826'][i],night,1);g.restore()}
 }else if(id>=45&&id<=46){
  box(20,83,74,32,'#223041');for(let i=0;i<6;i++){let x=26+i*12;box(x,89,3,20,white);box(x-1,102,5,9,i%2?sun:'#d73222');box(x-2,89,7,5,'#b3c3cf')}
 }else if(id===47||id===48){
  for(let i=0;i<2;i++){let x=23+i*38;box(x,85,32,31,night);box(x+2,87,28,27,'#f7b672');box(x+4,89,24,23,'#2d7f94');oval(x+11,97,5,5,'#ffc643');p('M'+(x+4)+' 110l12-11 12 11Z',shade)}
 }else if(id===49){
  for(let j=0;j<3;j++){let x=33+j*24;oval(x,102,10,12,white,night,1.8);box(x-6,86,12,9,'#238590');box(x-8,86,16,3,white);for(let l=-1;l<=1;l++)oval(x+l*5,102,2,4,l?'#234993':'#ecaa26')}
 }else if(id===50){
  box(33,79,47,51,night);box(36,81,41,46,'#eb4a38');box(39,87,34,13,white);box(42,91,28,5,night);ln('M79 91Q98 90 91 120T81 123V104',night,4);box(55,109,4,12,white);box(51,113,12,4,white)
 }else if(id>=10&&id<=13){
  ln('M21 87H99',white,1.6);
  for(let i=0;i<4;i++){let x=34+i*17;box(x,86,1,11,white);oval(x,97,6,4,'#e6b24d',night,1.2);oval(x,100,2.4,2.5,'#fff2be')}
 }
 for(let x of [6,pillar,198]){
  box(x-2,57,6,78,'#3b2536');box(x-2,57,4,76,'#e1aa75');
  for(let y=71;y<136;y+=9)box(x-2,y,4,1,'#674449')
 }
 // Individuell gefärbte Markise über den Schaufenstern.
 for(let i=0;i<16;i++){
  const a=i*12.7,b=a+12.9,c=i%2&&id%5!==3?white:shade;
  p('M'+a+' 55H'+b+'l-6 14H'+(a-6)+'Z',c,night,.45);
  box(a-6,68,12.9,6,c);oval(a+.3,73,6.35,4,c,night,.6);
  box(a-6,68,12.9,4,c);box(a-6,69,12.6,2,'#40173345')
 }
 box(-7,54,213,2.3,night);box(-5,56,207,.7,sun);
 if(id>=37&&id<=39){box(177,78,9,25,'#30fbae');box(169,86,25,9,'#30fbae')}
 if(id>=40&&id<=41){box(10,81,8,35,white);for(let l=0;l<4;l++)box(10,83+8*l,8,4,'#d63720')}
 for(let x of [5,178]){
  box(x,118,16,16,'#9b3422');box(x-2,116,20,5,'#ed9354');
  for(let i=0;i<19;i++){const a=rnd()*6;oval(x+7+6*Math.cos(a),109+9*Math.sin(a),5,8,['#10302e','#1f5744','#729546'][i%3],null,1,a)}
  for(let i=0;i<8;i++)oval(x+rnd()*20-2,100+16*rnd(),2,2,i%2?'#ff4468':'#ffbe41')
 }
 if(garage){
  oval(82,119,23,23,'#161525');oval(82,119,15,15,'#cbccd0');oval(82,119,8,8,night);
  ln('M58 120L79 95H114L120 119L129 122',shade,9);oval(122,119,15,15,night);oval(122,119,8,8,'#b1b8c2')
 }else if(id<23){
  for(let x of [50,123]){
   box(x,122,3,22,night);box(x-10,140,23,3,night);
   oval(x+1,122,23,4,'#ffdfa2',night,2);
   oval(x-2,120,7,2,night);box(x-6,114,8,5,white)
  }
 }
 g.restore();
 // Ersatz bei Ladefehlern: Nur bekannte Rollen aus der Crew zur Fassade
 // stellen, wenn der Beruf passt (Totò als Mechaniker, Zio Peppe als Bäcker).
 if(garage||id>=23&&id<27)person(g,garage?2:3,265+(id%3)*6,-1,180+id%5*7,id%2?1:-1);
 box(0,124,360,34,grad(124,34,'#0e132000','#0f1729d9'));
 grain(g,360,158)
}
// Die Lokale benutzen ihre feste Bild-ID (0–50 ohne 8), auch in
// gefilterten und nach Entfernung sortierten Listen. Nur das geöffnete Bild laden.
const shopArt=new WeakMap();
window.ladenPoster=(cv,q)=>{
 if(!cv)return;
 const id=q.type==='secret'?53:q.type==='garage'?(q.name==='Techno Moto'?52:51):q.id;
 const fallback=()=>{
  if(typeof Path2D==='undefined')return;
  cv.width=900;cv.height=395;
  const g=cv.getContext('2d');g.scale(2.5,2.5);front(g,q,id)
 };
 if(typeof Image==='undefined')return fallback();
 const img=new Image();
 shopArt.set(cv,img);
 cv.width=756;cv.height=332;
 // Bei schnellem Wechsel zwischen Läden keine alte Antwort einblenden.
 img.onload=()=>{
  if(shopArt.get(cv)!==img)return;
  shopArt.delete(cv);
  cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
 };
 img.onerror=()=>{
  if(shopArt.get(cv)!==img)return;
  shopArt.delete(cv);fallback()
 };
 img.src='daten/botteghe/'+String(id).padStart(2,'0')+'.webp'
};

window.crewArt=(cv,id,won)=>{
 cv.width=1032;cv.height=432;
 const g=cv.getContext('2d'),{box,grad,p,ln}=brush(g);
 g.scale(3,3);landscape(g,344,144,122,76,.43,true);
 box(0,0,344,145,grad(0,145,'#08082572','#ca513477','#060e23'));
 p('M0 0H120L77 145H0Z','#bd3d2c');p('M257 0H344V144H216Z','#207671');
 for(let i=0;i<8;i++){ln('M'+(-17+i*52)+' 0l-51 144','#ffd66a35',8)}
 person(g,id?0:1,72,1,166,1);person(g,id||2,271,1,166,-1);
 handle(g,57,128,.48,.12,id?window.motorinoPaint:2);handle(g,286,128,.48,-.12,id===1?2:1);
 p('M102 57H249L240 90H94Z',night,black,2);
 g.textAlign='center';g.fillStyle='#ffcb54';g.font='italic 1000 17px system-ui';g.fillText(!id?'DELFINO':won?'BRAVO!':'RIVINCITA?',172,80);
 for(let i=0;i<12;i++)for(let j=0;j<2;j++)box(143+i*5-j*2,36+j*5,5,5,(i+j)%2?white:night);
 grain(g,344,144)
};
window.dropPoster=(cv,i,job)=>{
 if(!cv||!cv.getContext||!cv.getContext('2d')?.createLinearGradient(0,0,0,1))return;
 cv.width=1032;cv.height=513;
 const g=cv.getContext('2d'),{box,grad,p,ln,at,oval}=brush(g);
 g.scale(3,3);landscape(g,344,171,100,110,.48,i%2);
 box(0,0,344,171,grad(0,180,'#0c10204d','#180e2700','#160e26aa'));
 const risky=job?.risk;
 if(risky){
   box(0,0,344,171,grad(0,167,'#16142766','#fc205166','#19132f'));
   for(let j=0;j<16;j++)ln('M'+(j*26)+' 0l-96 171',j%3?'#1918314b':'#e1205d3b',j%3?7:13)
 }
 p('M227 0H344V171H142Z',risky?'#43182f':'#163b48');ln('M227 0L142 171','#ffe196',3.2);
 person(g,i,242,0,198,i===1||i===0||i===6||i===11?-1:1);
 box(0,0,143,21,'#161329');g.fillStyle='#ffcb6b';g.font='italic 900 10px sans-serif';g.fillText(risky?'NOTTE  /  SAMBUCA':'SICILIA  /  SAMBUCA',10,14);

 grain(g,344,171)
};
})();
