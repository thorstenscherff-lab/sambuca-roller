// Built from tools/collina/raster.ts with portable.cjs
window.SR_PORTABLE=function(){
'use strict';
const buffer=new ArrayBuffer(47.5*1048576),u=new Uint8Array(buffer),i=new Int32Array(buffer),v=new Float32Array(buffer);
const memory={buffer,fill:(a,val,n)=>u.fill(val,a,a+n),copy:(a,b,n)=>u.copyWithin(a,b,b+n)};
const {min,max}=Math,i32=x=>x|0,u32=x=>x>>>0,f32=x=>x;
const load_i32=x=>i[x>>>2],load_f32=x=>v[x>>>2],load_u8=x=>u[x];
const store_i32=(x,c)=>i[x>>>2]=c,store_f32=(x,c)=>v[x>>>2]=c;
// Sambuca Roller · software depth buffer. All positions are in world metres.
// Boxes: 16 MB material map, 8 MB surfaces, <= 1 Mpx colour/depth/occlusion, 60000 triangles, 4 MB road distances, 2.5 MB for ten close-up materials.
const MB=1048576, HD=45*MB, MAP=MB, TEX=17*MB, RGB=25*MB, Z=29*MB, SAVE=33*MB, GEO=37*MB, ROAD=41*MB;
let width=0,height=0;
let cx,cy,scale,pitch;
function rgba(r,g,b){return r|(g<<8)|(b<<16)|0xff000000}
function mix(a,b,f){
 let g=256-f;
 return 0xff000000|(((((a&0xff00ff)*g+(b&0xff00ff)*f)>>>8)&0xff00ff))|(((((a&0xff00)*g+(b&0xff00)*f)>>>8)&0xff00))
}
// Orthographic projection along parallel rays. North remains up.
function camera(w,h,x,y,s,shear){
 width=w;height=h;cx=x;cy=y;scale=s;pitch=shear;
 memory.fill(Z,0,w*h*4);
 memory.fill(RGB,0,w*h*4)
}
// Soften contacts between walls and streets within each tile's gutter.
function shade(){
 let r=4*max(1,i32(.18*scale)),v=r*width,n=width*height*4;
 for(let k=v;k<n-v;k+=4){
  const z=load_f32(Z+k)+1.55;
  let m=0;
  if(load_f32(Z+k-r)>z)m+=12;
  if(load_f32(Z+k+r)>z)m+=12;
  if(load_f32(Z+k-v)>z)m+=18;
  if(load_f32(Z+k+v)>z)m+=9;
  if(m>0)store_i32(RGB+k,mix(load_i32(RGB+k),0xff29201e,m))
 }
}
function texel(t,u,v){
 return load_i32(TEX+(t<<16)+((v&127)<<9)+((u&127)<<2))
}
function filter(t,u,v){
 // Large, often seen surfaces keep twice the detail per axis. The other
 // materials retain their compact 128-pixel pages and cutout semantics.
 if((t>=2&&t<=5)||t===8||(t>=16&&t<=20)){
  const layer=t>=16?t-11:t===8?4:t-2;
  const start=HD+(layer<<18);
  let U=u*2,V=v*2,X=i32(Math.floor(U)),Y=i32(Math.floor(V));
  let a=i32((U-f32(X))*256),b=i32((V-f32(Y))*256);
  const x0=(X&255)<<2,x1=((X+1)&255)<<2,p=start+((Y&255)<<10),q=start+(((Y+1)&255)<<10);
  return mix(mix(load_i32(p+x0),load_i32(p+x1),a),mix(load_i32(q+x0),load_i32(q+x1),a),b)
 }
 let x=i32(Math.floor(u)),y=i32(Math.floor(v));
 let a=i32((u-f32(x))*256),b=i32((v-f32(y))*256);
 return mix(mix(texel(t,x,y),texel(t,x+1,y),a),mix(texel(t,x,y+1),texel(t,x+1,y+1),a),b)
}
// Sample both ground covers across the narrow boundary of a planting bed.
// The sampler is never used on the asphalt, curb or painted road.
function garden(t,x,y){
 if(t<8||t>13)return filter(t,x,y);
 const u=x*.91+y*.39,v=y*.91-x*.39;
 let c=filter(1,u,v);
 if(t===11||t===10)c=mix(c,filter(7,u*.79,v*.79),t===11?159:92);
 let r=c&255,g=(c>>8)&255,b=(c>>16)&255;
 if(t===11)return rgba(min(255,r+7),min(255,g+3),b);
 if(t===10)return rgba((r*11)>>4,(g*12)>>4,(b*10)>>4);
 if(t===12)return rgba((r*5)>>4,(g*7)>>4,(b*6)>>4);
 if(t===9)return rgba((r*10)>>4,(g*10)>>4,(b*9)>>4);
 if(t===8)return rgba((r*10)>>4,(g*12)>>4,(b*11)>>4);
 return rgba((r*9)>>4,(g*12)>>4,(b*10)>>4)
}
function boundary(t,x,y,where,fu,fv){
 const n=i32(load_u8(where+1))&15,s=i32(load_u8(where+4096))&15,d=i32(load_u8(where+4097))&15;
 const a=garden(t,x,y);
 if(t===n&&s===t&&d===t)return a;
 const b=n===t?a:garden(n,x,y),c=s===t?a:s===n?b:garden(s,x,y),z=d===t?a:d===n?b:d===s?c:garden(d,x,y);
 const k=i32(Math.min(1,Math.max(0,(fu-.22)*1.8))*256),j=i32(Math.min(1,Math.max(0,(fv-.22)*1.8))*256);
 return mix(mix(a,b,k),mix(c,z,k),j)
}
// Screen space triangle interpolation. Depth increases with altitude.
function triangle(x,y,q,u,v, x1,y1,q1,u1,v1, x2,y2,q2,u2,v2, ty,tint){
 if(y2<=0||y>=f32(height))return;
 let dx1=x1-x,dy1=y1-y,dx2=x2-x,dy2=y2-y,det=dx1*dy2-dx2*dy1;
 if(Math.abs(det)<.09)return;
 let inv=1/det;
 let l=dx2/dy2,b=dy1>0?dx1/dy1:0,c=y2>y1?(x2-x1)/(y2-y1):0;
 let dq=((q1-q)*dy2-(q2-q)*dy1)*inv,nu=(q2-q-l*dy2*dq)/dy2;

 let du=((u1-u)*dy2-(u2-u)*dy1)*inv,dv=((v1-v)*dy2-(v2-v)*dy1)*inv;
 let nv=(v2-v-l*dy2*dv)/dy2,mu=(u2-u-l*dy2*du)/dy2;
 const cut=ty>=128;
 const red=tint&255,green=(tint>>8)&255,blue=(tint>>16)&255;
 const solid=tint;
 let stop=min(height,i32(Math.ceil(y2)));
 for(let j=max(0,i32(Math.ceil(y)));j<stop;++j){
  let t=f32(j)-y,xa=x+t*l,xb=f32(j)<y1?x+t*b:x1+(f32(j)-y1)*c;
  let i=max(0,i32(Math.ceil(min(xa,xb)))),right=min(width,i32(Math.ceil(max(xa,xb))));
  let offset=f32(i)-x;
  let iz=q+nu*t+dq*offset,a=u+mu*t+du*offset,h=v+nv*t+dv*offset;
  for(let k=(j*width+i)*4;i<right;i++,iz+=dq,a+=du,h+=dv,k+=4){
   if(iz<=load_f32(Z+k))continue;
   let color=solid;
   if(ty>=0){
    let uu=a,vv=h;
    let m=ty&127,light=128,land=0,baseTex=0;
    if(!ty){
     const sx=(uu-640)*3,sy=(vv-260)*3;
     const X=i32(sx),Y=i32(sy),where=MAP+X+(Y<<12);
     const index=u32(X)<4096&&u32(Y)<4096?i32(load_u8(where)):1;
     m=index&15;
     if(m>=8&&m<=13){land=m;m=1}
     // Keep the material ID discrete. Only the intensity crosses texel
     // boundaries, so cast shadows do not staircase along diagonal streets.
     let shadow=index>>4;
     if(u32(X)<4095&&u32(Y)<4095){
      const b0=i32(load_u8(where+1))>>4,b1=i32(load_u8(where+4096))>>4,b2=i32(load_u8(where+4097))>>4;
      if((shadow^b0)|(shadow^b1)|(shadow^b2)){
       const fu=sx-f32(X),fv=sy-f32(Y);
       shadow=i32(f32(4)*((f32(shadow)+f32(b0-shadow)*fu)*(1-fv)+(f32(b1)+f32(b2-b1)*fu)*fv)+.5)
      }else shadow=shadow<<2
     }else shadow=shadow<<2;
     light=128-shadow;
     if(u32(X)<4093 && u32(Y)<4093 && (m<8||m===14||m===15)){
      const U=(uu-640)*1.5,V=(vv-260)*1.5;
      const r=ROAD+i32(U)+2048*i32(V);
      const cu=U-f32(i32(U)),cv=V-f32(i32(V));
      const nearest=i32(load_u8(r+i32(cu+.5)+(i32(cv+.5)<<11)));
      if(nearest>=216)m=nearest&7;
      else if(nearest>0){
       const left=f32(load_u8(r)>>3),right=f32(load_u8(r+1)>>3);
       const top=f32(load_u8(r+2048)>>3),bottom=f32(load_u8(r+2049)>>3);
       const edge=(left+(right-left)*cu)*(1-cv)+(top+(bottom-top)*cu)*cv;
       if(edge>=15.5){m=nearest&7;if(edge<17.4)light=light*85>>7;
        else if(edge<20.6)light=light*i32(f32(105)+f32(7)*(edge-17.4))>>7;}
       else if(edge>=14.75){m=9;light=light*84>>7;}
       else if(edge>=12.5)m=8;
       else if(edge>=12)m=9;
      }
      if(m>=3&&m<=7){
       const nw=i32(load_u8(r))&7,ne=i32(load_u8(r+1))&7,sw=i32(load_u8(r+2048))&7,se=i32(load_u8(r+2049))&7;
       if(nw!==ne||nw!==sw||nw!==se){
        const topWeight=(nw===3?f32(1)-cu:f32(0))+(ne===3?cu:f32(0));
        const bottomWeight=(sw===3?f32(1)-cu:f32(0))+(se===3?cu:f32(0));
        if(topWeight*(f32(1)-cv)+bottomWeight*cv>=.5)m=3;
        else if(m===3)m=nw>3?nw:ne>3?ne:sw>3?sw:se>3?se:3;
       }
      }
     }
     uu=(uu-640)*19.2;vv=(vv-260)*19.2;
     if(u32(X)<4095&&u32(Y)<4095&&(m===1||m===2||m>=14)){
      baseTex=boundary(land?land:m,uu,vv,where,sx-f32(X),sy-f32(Y))
     }
    }
    const px=baseTex?baseTex:!cut?filter(m,uu,vv):texel(m,i32(uu),i32(vv));
    if(cut&&(px>>>24)<115)continue;
    let rr=min(255,((px&255)*red*light)>>14);
    let gg=min(255,(((px>>8)&255)*green*light)>>14);
    let bb=min(255,(((px>>16)&255)*blue*light)>>14);
    if(ty===0&&light<128){
     // Cool light reflected by the sky on the shaded side of the street.
     const dim=128-light;
     rr=max(0,rr-((rr*dim)>>10));bb=min(255,bb+((dim*17)>>7))
    }
    color=rgba(rr,gg,bb)
   }
   if(ty===-2){store_i32(RGB+k,mix(load_i32(RGB+k),solid,119));continue}
   store_i32(RGB+k,color|0xff000000);store_f32(Z+k,iz)
  }
 }
}
function draw(n){
 for(let p=GEO;p<GEO+68*n;p+=68){
  let h=load_f32(p+8),h1=load_f32(p+28),h2=load_f32(p+48);
  let q=h+512,q1=h1+512,q2=h2+512;
  let a=(load_f32(p)-cx)*scale,b=(load_f32(p+4)-cy-pitch*h)*scale;
  let a1=(load_f32(p+20)-cx)*scale,b1=(load_f32(p+24)-cy-pitch*h1)*scale;
  let a2=(load_f32(p+40)-cx)*scale,b2=(load_f32(p+44)-cy-pitch*h2)*scale;
  if(max(max(a,a1),a2)<=0||min(min(a,a1),a2)>=f32(width)||max(max(b,b1),b2)<=0||min(min(b,b1),b2)>=f32(height))continue;
  let o=p,j=p+20,k=p+40;
  if(b>b1){let u=a;a=a1;a1=u;u=b;b=b1;b1=u;u=q;q=q1;q1=u;let t0=o;o=j;j=t0}
  if(b1>b2){let u=a1;a1=a2;a2=u;u=b1;b1=b2;b2=u;u=q1;q1=q2;q2=u;let t0=j;j=k;k=t0}
  if(b>b1){let u=a;a=a1;a1=u;u=b;b=b1;b1=u;u=q;q=q1;q1=u;let t0=o;o=j;j=t0}
  triangle(a,b,q,load_f32(o+12),load_f32(o+16),a1,b1,q1,load_f32(j+12),load_f32(j+16),a2,b2,q2,load_f32(k+12),load_f32(k+16),load_i32(p+60),load_i32(p+64) )
 }
}

return {memory,camera,shade,draw}
};
