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
function s1(g,paint,turn,rider){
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
 p('M-20 66L0 71L20 66L16 84L0 88L-16 84Z',low,coal);
 p('M-15 76L0 79L15 76L13 82H-13Z','#ff4727');p('M-9 78H9',null,'#ffb569',2);
 p('M-12-26Q0-34 12-26L22 21L18 60L12 69H-12L-18 60L-22 21Z','#4a3330',coal);
 p('M-10-24Q0-30 10-24L19 21L15 58Q14 65 7 65H-7Q-14 65-15 58L-19 21Z',milk,'#b48258',2);
 p('M-15 58L-18 21L-10-21L-12 24Z','#fffbe1');
 p('M-16 27L0 30L16 27M-11 60H11',null,'#b48868',1.8);
 g.save();g.translate(0,-75);g.rotate(turn);
 p('M-10-10V-38Q-9-44 0-44Q9-44 10-38V-10Z',coal);
 p('M-14 1L-10-34Q0-43 10-34L14 1Z',sky,coal);
 p('M-7-13L-5-32L3-34L0-23Z',hi);
 pair(()=>{
  p('M15-3L34-27',null,coal,4);
  p('M31-31L45-34L48-25L33-22Z','#b5bbba',coal,3.8);
  p('M16-12L47-3M20-2L42 6',null,coal,6);
  p('M25-6L47 0',null,coal,9);
  p('M29-7L45-2',null,'#505158',2);
 });
 p('M-28-16L-13-26H13L28-16L23 0L10 15H-10L-23 0Z',sky,coal,4);
 p('M-22-16L-12-23H12L22-16L12-18H-11Z',hi);
 p('M-20-15H20L14 5L0 10L-14 5Z',coal);
 p('M-12-11H12L9-1H-9Z','#65707b');p('M-10-9H0L-6-4H-11Z','#b7dfec');
 p('M-20-17H20',null,'#ffffdf',3);
 g.restore();
 if(rider>=0){
  pair(side=>{
   p('M3 8L22-25L28-17L15 27L0 33Z','#152539',coal,4);
   p('M14 4L24-19',null,'#4c6877',4);
   let X=36*Math.cos(turn),Y=-78+side*36*Math.sin(turn);
   g.beginPath();g.moveTo(15,-3);g.quadraticCurveTo(41,-18,32,-40);g.lineTo(X,Y);
   for(let [c,w] of [[coal,20],[kit,13],['#ffe2a455',4]]){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
   disc(X,Y+1,8.5,coal);disc(X-2,Y,4,'#423439');
  });
  p('M-21-26Q0-40 21-26L24-7L15 19L-15 19L-24-7Z',kit,coal,4);
  p('M-17-23L0-28L17-23L14 15H-14Z','#193148',coal);
  p('M-11-18L-6 10L11 7L13-16Z','#2e4e6d');p('M-9 7H8',null,'#89aca9',2);
  disc(1,-34,24,coal);disc(0,-36,20,low);disc(-2,-39,17,sky);
  p('M-19-43Q0-58 19-43L15-56Q0-64-15-56Z',coal);
  p('M-14-52L6-57L-7-51Z','#adf0ff');
  disc(-9,-42,6,hi);disc(-10,-44,3,'#fffceb');
 }
 g.restore()
}
function plate(i){
 if(!plates.has(i)){
  const cv=document.createElement('canvas');cv.width=248;cv.height=510;
  const g=cv.getContext('2d');g.translate(124,267);g.rotate(-Math.PI/2);g.scale(200,200);
  s1(g,i,0,-1);plates.set(i,cv)
 }
 return plates.get(i)
}
window.S1={colors,draw:s1,plate};
})();
