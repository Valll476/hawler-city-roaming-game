// Shared uniforms and the patched materials that draw ground, roads and buildings.
import * as T from '../lib/three.module.min.js';

const noise = () => { const n = 256, d = new Uint8Array(n * n); let a = 20241; for (let i = 0; i < d.length; i++) { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = t >>> 17; } const x = new T.DataTexture(d, n, n, T.RedFormat); x.wrapS = x.wrapT = T.RepeatWrapping; x.magFilter = x.minFilter = T.LinearFilter; x.needsUpdate = true; return x; };
export const U = {
  uNo: { value: noise() }, uTown: { value: null }, uWall: { value: new T.Vector4(0, 0, 0, 0) }, uBlock: { value: new T.Vector4() },
  uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 }, uCar: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uCut: { value: 1 }, uWarm: { value: 0 }, uSun: { value: new T.Vector3(-.5, .8, .4) }, uFar: { value: 0 }, uEdge: { value: new T.Vector4(-1e9, -1e9, 1e9, 1e9) }, // how open the view is once the city lies behind you; where the flat ground stops
  uSkyA: { value: new T.Color(.5, .6, .65) }, uSkyB: { value: new T.Color(.1, .25, .5) }, uGlow: { value: new T.Color(0, 0, 0) }, // the sky at the horizon, overhead, and round the sun
  uWx: { value: new T.Vector4() }, uCap: { value: 0 } // the weather: how wet, how snowed in, how dusty, how overcast; and whether the mountains wear their winter snow
};

const NOISE = `
uniform sampler2D uTown;
uniform vec4 uBlock,uWall;
float streetFade(vec2 p){return 1.-smoothstep(94.,141.,length(p-uBlock.zw));}
vec4 street(vec2 p,float blur){return textureLod(uTown,(p-uBlock.xy)/384.+.5,blur);}
vec3 bounce(vec4 t){return (vec3(1.,.68,.39)*t.g+vec3(1.,.78,.51)*t.b)*uNight;}
vec3 shadeStreet(vec3 c,vec3 w){
  float wt=streetFade(w.xz); if(wt<=0.) return c;
  vec4 n=street(w.xz,.0), b=street(w.xz,2.75);
  float oc=min(.57,b.r*.78+n.r*.25+n.a*.43);
  return c*(1.-oc*wt)+(c+.06)*bounce(n)*wt*.12;
}
uniform vec4 uWx;uniform float uCap;uniform sampler2D uNo;
float h21(vec2 p){p=fract(mod(p,913.)*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(uNo,fract(i*.00390625)+(f+.5)*.00390625).r;}
#ifdef LOW
float fb(vec2 p){return vn(p)*.7+vn(p*3.1+7.)*.3;}
#else
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+19.)*.15;}
#endif
// clouds drifting over the city, seen only as their shadows
float cloud(vec2 p){float n=vn(p*.0062+uTime*vec2(.021,.013))*.68+vn(p*.019-uTime*.006)*.32;return 1.-.34*smoothstep(.5,.7,n)*(1.-uNight)*(1.-uWx.w);}
float snowAt(vec3 w){return max(uWx.y,uCap>0.?uCap*smoothstep(930.,1240.,w.y+vn(w.xz*.006)*190.):0.);} // everywhere when it snows, on the tops all winter
const vec3 SNOW=vec3(.80,.845,.90);
vec3 white(vec3 c,vec3 w,float up,float hold){ float s=snowAt(w); if(s<.004) return c; float n=fb(w.xz*.16)*.55+vn(w.xz*1.9)*.45; return mix(c,SNOW*(.93+.10*n),smoothstep(0.,.34,s*1.24-n*.86)*smoothstep(.45,.80,up)*hold); }
`;
// a bush in bloom: flower heads of colour c between green leaves
const BLOOM = `
vec3 bloom(vec3 c,vec3 o,vec3 n,float a){ n=abs(n); vec2 q=(n.y>.55?o.xz:n.x>n.z?o.zy:o.xy)/.126; vec3 g=vec3(.085,.165,.035)*(.45+1.1*vn(q*1.7)); float near=1.-smoothstep(.035,.11,a); vec3 far=mix(g,c,.18+.62*vn(q*.45)); if(near<=0.) return far;
  vec2 i=floor(q), f=fract(q)-.5; float h=h21(i); f-=(vec2(h,fract(h*7.7))-.5)*.3; float d=length(f), t=atan(f.y,f.x), r=.43*(.72+.28*abs(cos(t*2.5+h*9.)))*(.75+.35*fract(h*3.3)), on=step(.43,h)*(1.-smoothstep(r-.05,r,d)); vec3 p=c*(.72+.55*smoothstep(.05,.4,d)+.2*(fract(h*17.)-.5)); p=mix(p,vec3(.75,.50,.06),1.-smoothstep(.06,.10,d)); return mix(far,mix(g,p,on),near); }
`;
// what a pane of glass or a ripple of water sees when it looks along r
const RAIN = `
vec2 rings(vec2 p){ // where the drops land
  vec2 o=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(i==0?1.9:2.7)+float(i)*7.3, g=floor(q), f=fract(q)-.5; float h=h21(g+float(i)*31.), t=uTime*1.15+h, k=fract(t); f-=(vec2(h21(g+floor(t)*3.1),h21(g+floor(t)*5.7+9.))-.5)*.5; float d=length(f)+1e-4, e=d-k*.42; o+=f/d*sin(e*52.)*smoothstep(.075,0.,abs(e))*(1.-k)*(1.-k); } return o; }
vec3 soak(vec3 c,vec2 p,float hold,out vec3 m){ // wet ground: darker, puddles in the hollows, the sky lying in both
  float fw=fwidth(p.x)+fwidth(p.y), near=1.-smoothstep(.10,.34,fw), pd=smoothstep(.50,.66,vn(p*.17+3.)*.62+vn(p*.83+11.)*.38)*uWx.x*hold; vec3 V=normalize(vW-uCam); vec2 rp=near>0.&&uWx.x>.6?rings(p)*near:vec2(0.);
  float rough=.036+.101*(1.-pd); vec2 chop=(vec2(vn(p*2.2),vn(p*2.2+9.))-.5)*rough;
  vec3 N=normalize(vec3(rp.x*.53+chop.x,1.,rp.y*.53+chop.y)), R=reflect(V,N); R.y=abs(R.y);
  float f=pow(1.-clamp(dot(-V,N),0.,1.),3.2), k=uWx.x*mix(.062+.52*f,.23+.68*f,pd);
  m=mirrorStreet(p,R,skyc(R),.28+1.06*(1.-pd))*k;
  return c*mix(1.,mix(.57,.36,pd),uWx.x); }
`;
// Sunlit dust at the horizon and the blue sky above it, also seen in glass and rain.
export const HORIZON = `
vec3 airColour(vec3 r){
  float h=max(r.y,0.), g=max(dot(r,uSun),0.), warm=smoothstep(.38,.96,uGlow.r), night=smoothstep(.50,1.,uNight);
  vec3 c=mix(uSkyA,uSkyB,1.-exp(-h*(4.45+1.3*warm)));
  float veil=exp(-h*10.)*smoothstep(-.035,.045,r.y);
  c+=veil*(vec3(.125,.071,.031)*warm+vec3(.049,.020,.009)*night);
  c+=uGlow*(pow(g,5.)*.27+pow(g,26.)*.54+pow(g,116.)*.36)*smoothstep(-.03,.10,r.y);
  return c;
}`;
const SKY = HORIZON + `
vec3 skyc(vec3 r){ float y=max(r.y,0.),g=max(dot(r,uSun),0.); vec3 c=airColour(r);
#ifndef LOW
  float n=vn(r.xz/(y+.17)*1.5+uTime*.007)*.65+vn(r.xz/(y+.17)*4.2)*.35;
  c=mix(c,uSkyA*1.25+.10*(1.-uNight),smoothstep(.5,.78,n)*.55*smoothstep(.02,.2,y));
#endif
  return c+uGlow*pow(g,90.)*1.8; }
// Sample the street behind a reflection at two heights (three up close).
// The rougher the surface, the wider the sample. No second camera.
vec3 mirrorStreet(vec2 p,vec3 r,vec3 sky,float blur){
  float wt=streetFade(p); if(wt<=0.) return sky;
  vec2 d=r.xz/max(.145,r.y);
  vec4 low=street(p+d*2.35,blur), high=street(p+d*7.4,blur+.38);
  float wall=max(smoothstep(.13,.31,low.r),smoothstep(.31,.51,high.r));
#ifndef LOW
  wall=max(wall,smoothstep(.59,.82,street(p+d*13.,blur+.84).r));
#endif
  float tree=max(low.a,high.a), light=high.g*high.g;
  vec3 tone=mix(vec3(.24,.209,.183),vec3(.064,.099,.044),smoothstep(.04,.49,tree));
  sky=mix(sky,tone*(.80-.73*uNight),max(wall,smoothstep(.07,.54,tree))*wt);
  return sky+wt*uNight*(vec3(1.,.65,.34)*light*light*.46+vec3(1.,.81,.54)*low.b*low.b*.92);
}
vec3 water(vec3 c,vec2 p,out vec3 m) {
  float a=fwidth(p.x)+fwidth(p.y), near=1.-smoothstep(.10,.38,a), t=uTime*.63;
  // Long wind ripples, with much smaller cross waves. Let the far water settle.
  vec2 q=vec2(p.x+.27*p.y,p.y*2.9)+t*vec2(.55,.62);
  vec2 gr=vec2(vn(q+vec2(.34,0.))-vn(q-vec2(.34,0.)),vn(q+vec2(0.,.34))-vn(q-vec2(0.,.34)));
  if(near>0.) {
    vec2 r=vec2(p.x*3.2-p.y,p.y*6.3+p.x*1.4)-t*vec2(1.4,1.7);
    gr+=near*vec2(vn(r+vec2(.4,0.))-vn(r-vec2(.4,0.)),vn(r+vec2(0.,.4))-vn(r-vec2(0.,.4)))*(.63+.64*uWx.x);
  }
  vec3 V=normalize(vW-uCam), N=normalize(vec3(-gr.x*.127,1.,-gr.y*.181)), R=reflect(V,N);
  R.y=max(.024,R.y);
  float f=pow(1.-clamp(dot(-V,N),0.,1.),4.);
  vec3 sky=skyc(R);
  if(R.y<.89) sky=mix(sky,mirrorStreet(p,R,sky,1.21),.84);
  m=sky*(.078+.60*f);
  float sun=pow(max(0.,dot(N,normalize(uSun-V))),530.)*(1.-uWx.w);
  m+=sun*(uGlow+vec3(.92,.91,.86)*(1.-uNight))*2.2;
  return mix(c*vec3(.92,.64,.45),vec3(.067,.195,.171),.42)*(.77+.32*fb(p*.14)+.13*gr.y)*(1.-.47*f);
}
`;
// what each kind of shop is full of: two colours of its goods and how they stand (0 packets, 1 clothes on rails, 2 shoes, 3 books, 4 a room with tables, 5 cakes and bread, 6 rugs, 7 a clean room with cases, 8 tyres, 9 flowers, 10 mirrors, 11 a waiting room); in the order of SHOPS in detail.js, then cold drinks
const WARES = [['#c98a3a', '#e3b56a', 5], ['#e8f0ee', '#3fa878', 0], ['#7a3a22', '#c98a4a', 4], ['#7a2a1c', '#c9a06a', 4], ['#5d1a2c', '#caa46a', 4], ['#d8452e', '#f0c63a', 0], ['#c8502a', '#7fae3a', 5], ['#e88ab0', '#f4e2c4', 5],
  ['#e2b03a', '#f4dc8a', 7], ['#2f7fd8', '#e8ecf0', 7], ['#33507a', '#c9b8a4', 1], ['#4a2c1c', '#c9c4ba', 2], ['#8a2f2a', '#3f6a8a', 3], ['#b8c4c8', '#7a2a2a', 10], ['#e06a9a', '#f4d24a', 9], ['#8c1f28', '#b57a2a', 6],
  ['#a83a34', '#e8b4a4', 5], ['#3a2a20', '#d0a878', 4], ['#4fb8c8', '#f4c8d4', 4], ['#0c5a3a', '#e0d8b8', 11], ['#4a5668', '#b03a2a', 0], ['#1c1c1e', '#2c2c30', 8], ['#4a9ac8', '#eef4f6', 11], ['#5ab4c0', '#f2f6f6', 11],
  ['#f0b02a', '#3a8ad0', 0], ['#b06ac0', '#d8d4cc', 0], ['#a8781c', '#e8c878', 4], ['#8a2a20', '#e0b07a', 4], ['#5f8ea4', '#cfdce2', 5], ['#b8541e', '#d8a83a', 0], ['#d88a1a', '#f2cc5a', 0], ['#1f56b0', '#c83a5a', 1], ['#d02a2a', '#3a9a4a', 0]];
const gv = h => { const c = new T.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(3)).join()})`; };
const SHOP = `
const vec3 SA[33]=vec3[33](${WARES.map(w => gv(w[0])).join()});
const vec3 SB[33]=vec3[33](${WARES.map(w => gv(w[1])).join()});
const float SK[33]=float[33](${WARES.map(w => w[2] + '.').join()});
float sA(float d,float a){ return 1.-smoothstep(-a,a,d); }
float sL(float d,float w,float a){ return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4)); }
vec3 wares(vec2 u,int t,float sd,float a){ // a wall of goods, u in metres
  vec3 A=SA[t], B=SB[t], wood=mix(vec3(.30,.18,.09),vec3(.58,.56,.52),step(.45,fract(sd*3.7))); float k=SK[t], g=1.-smoothstep(.05,.15,a); u.y=max(u.y,0.);
  if(k>3.5&&k<4.5){ vec3 c=mix(wood*.8,mix(A,vec3(.62,.52,.38),.45),sA(1.-u.y,a)); c*=1.-.3*sL(abs(u.y-1.),.02,a); float i=floor(u.x/1.15), h=h21(vec2(i,sd*9.)); vec2 q=vec2((fract(u.x/1.15)-.5)*1.15,u.y-1.62); float d=max(abs(q.x)-.26-.12*h,abs(q.y)-.24); c=mix(c,vec3(.10,.07,.05),sA(d-.035,a)); return mix(c,mix(B,vec3(.75,.72,.62),.5+.5*sin(q.x*19.+h*30.)*sin(q.y*23.+h*9.)),sA(d,a)*(.5+.5*g)); }
  if(k>6.5&&k<7.5||k>9.5){ vec3 c=mix(vec3(.66,.67,.66),B,.25); c*=1.-.12*sL(abs(fract(u.x/1.2)-.5)*1.2,.012,a); float i=floor(u.x/.95), h=h21(vec2(i,sd*5.)); vec2 q=vec2((fract(u.x/.95)-.5)*.95,u.y); if(k>10.5){ float e=max(abs(q.x)-.30,abs(q.y-1.62)-.40); c=mix(c,mix(A,B,.35+.4*h),sA(1.0-u.y,a)*0.+sL(abs(u.y-1.02),.05,a)); c=mix(c,vec3(.80,.81,.80),sA(e-.02,a)); vec3 po=mix(mix(A,vec3(.75),.35),mix(B,A,.6),step(q.y,1.58+.2*h)); po=mix(po,vec3(.86),sL(abs(fract(q.y*11.)-.5)/11.,.014,a)*step(q.y,1.5)*step(abs(q.x),.2)); po=mix(po,vec3(.85,.88,.88),sA(length(q-vec2(0.,1.80))-.12,a)); return mix(c,po,sA(e,a)); }
    if(k>9.5){ float d=max(abs(q.x)-.33,abs(q.y-1.5)-.45); c=mix(c,vec3(.88,.80,.60),sA(d-.05,a)); c=mix(c,mix(vec3(.24,.31,.34),vec3(.55,.62,.64),smoothstep(-.4,.4,q.x+q.y-1.5)),sA(d,a)); return mix(c,wood*.6,sL(abs(q.y-.92),.03,a)); }
    float d=max(abs(q.x)-.40,abs(q.y-1.45)-.62); c=mix(c,A*.55,sA(d-.03,a)); vec2 s=vec2(q.x/.16,(q.y-.83)/.31), f=fract(s)-.5; float e=h21(floor(s)+i*7.+sd); vec3 it=mix(mix(vec3(.05),A*.25,.6),mix(A,B,e)*(.7+.7*e),sA(t==9?max(abs(f.x)*1.1-.30,abs(f.y)-.36):length(f*vec2(1.,.8))-.28,a*4.)); return mix(c,mix(mix(A,B,.5)*.55,it,g),sA(d,a)); }
  if(g<=0.) return mix(A,B,.45)*.52+wood*.10;
  float P=k<.5?.42:k<1.5?1.22:k<2.5?.34:k<3.5?.36:k<5.5?.46:k<6.5?1.45:k<8.5?.72:.62, W=k<.5?.125:k<1.5?.12:k<2.5?.27:k<3.5?.058:k<5.5?.25:k<6.5?.98:k<8.5?.70:.34;
  float r=floor(u.y/P), y=u.y-r*P, x0=u.x/W+h21(vec2(r,sd*13.))*3.; vec2 id=vec2(floor(x0),r); float x=(fract(x0)-.5)*W, h=h21(id+sd*17.), h2=fract(h*7.31), h3=fract(h*17.7); vec3 col=mix(A,B,step(.5,h2)*.7+.3*h3)*(.55+.75*h3), bg=wood*(.16+.20*y/P); if(t==5||t==24||t==25) col=mix(col,(.42+.40*cos(6.283*(h2*1.7+vec3(0.,.33,.67))))*(.6+.6*h3),.72);
  if(k<.5||k>2.5&&k<3.5){ float H=P*(.50+.34*h); vec3 m=mix(col,mix(col*.4,vec3(.8),step(.5,h2)),k<.5?step(abs(y-.03-H*.5),H*.14):step(abs(y-H*.8),.012)); bg=mix(bg,m*(.8+.35*smoothstep(-.5,.5,-x/W)),sA(max(abs(x)-W*.43,y-.03-H),a)); }
  else if(k<1.5){ float top=1.10, bt=.18+.34*h, w=W*.36+.02*smoothstep(top,bt,y); bg=mix(vec3(.10,.09,.085),wood*.35,.4); bg=mix(bg,col*(.75+.35*sin(x*90.+h*9.)),sA(max(abs(x)-w,max(bt-y,y-top)),a)); return mix(bg,vec3(.45),sL(abs(y-1.13),.014,a)); }
  else if(k<2.5){ vec2 q=vec2(abs(x)-.062,y-.085); col=mix(col,mix(vec3(.75,.74,.72),vec3(.55,.07,.06),step(.5,h3)),step(.72,h)); bg=mix(bg,col*(y<.045?.4:1.25),sA((length(q/vec2(.055,.075))-1.)*.06,a)); }
  else if(k<5.5) bg=mix(bg,col*(1.15-.5*length(vec2(x*5.,(y-.12)*6.))),sA((length(vec2(x/.105,(y-.115)/.088))-1.)*.09,a));
  else if(k<6.5){ vec2 q=vec2(x/.43,(y-.76)/.64), z=abs(q); float e=max(z.x,z.y), d=z.x+z.y; col=mix(vec3(.30,.02,.03),mix(vec3(.03,.06,.18),vec3(.42,.17,.04),h2),step(.4,h3)); vec3 m=col; m=mix(m,vec3(.62,.50,.32),step(.86,e)-step(.92,e)+step(d,.62)-step(d,.52)); m=mix(m,col.bgr,step(d,.3)); return mix(bg,m,sA((e-1.)*.43,a)); }
  else if(k<8.5){ float l=length(vec2(x,y-.36)); bg=mix(bg,vec3(.028)*(1.+.8*step(.5,fract(atan(y-.36,x)*6.))),sA(abs(l-.235)-.095,a)); return mix(bg,vec3(.4),sL(y,.02,a)); }
  else { bg=mix(bg,vec3(.30,.16,.10),sA(max(abs(x)-.07-.05*y,y-.22),a)); float n=vn(vec2(x,y)*34.+h*50.); bg=mix(bg,mix(vec3(.07,.16,.04),col*1.2,step(.42,n)),sA((length(vec2(x/.165,(y-.37)/.17))-1.)*.16,a)); return mix(bg,wood*.8,sL(y,.02,a)); }
  bg=mix(bg,wood,sA(y-.028,a)); return mix(mix(A,B,.45)*.52+wood*.10,bg,g); }
vec3 shopE; float shopG; // light from inside; how much is glass
vec3 shop(vec2 p,float hw,int t,float sd,float shut,vec3 V,float a){ // the front of a shop: p in metres from its middle and from the ground, V the way you look, z going in
  shopE=vec3(0.); shopG=0.; float k=SK[t], q=fract(sd*5.13), q2=fract(sd*11.7), day=1.-uNight; vec3 fr=q<.35?vec3(.52,.53,.54):q<.62?vec3(.055,.057,.062):q<.82?vec3(.22,.12,.06):SA[t]*.55, pl=q2<.4?vec3(.30,.28,.26):q2<.7?vec3(.12,.12,.13):vec3(.42,.36,.29); float xa=abs(p.x);
  if(shut>.5){ vec3 c=q2<.45?vec3(.42,.44,.45):q2<.7?vec3(.20,.30,.36):q2<.85?vec3(.36,.20,.13):vec3(.16,.28,.20); float y=fract(p.y/.105)-.5, f=1.-smoothstep(.02,.07,a); c*=1.+f*(.34*y-.45*sL(abs(y+.42),.10,a/.105)); c*=.86+.25*vn(p*vec2(1.3,.5)+sd*40.); c=mix(c,vec3(.25,.15,.08),.35*smoothstep(.55,.9,vn(p*vec2(3.,.8)+sd*9.))*smoothstep(1.4,.1,p.y)); c=mix(c,vec3(.30,.31,.32),sA(2.62-p.y,a)); c*=1.-.5*sL(abs(p.y-2.60),.02,a); c=mix(c,vec3(.10),sA(max(xa-.16,abs(p.y-.42)-.025),a)+sA(max(xa-.05,abs(p.y-.12)-.06),a)); return mix(c,fr*.7,sA(hw-.09-xa,a)); }
  float dx=hw<1.6?0.:q2<.34?0.:q2<.67?hw-.72:.72-hw, dd=abs(p.x-dx), door=sA(max(dd-.52,p.y-2.24),a), base=k>3.5&&k<4.5||q>.6?.34:.16; float n=max(1.,floor(hw*2./1.35)), mx=abs(fract((p.x+hw)/(hw*2.)*n+.5)-.5)*hw*2./n;
  float f=max(max(sA(hw-.07-xa,a),sA(2.76-p.y,a)),sL(abs(p.y-2.28),.032,a)); f=max(f,sL(mx,.028,a)*(1.-door)*step(.66,dd)); f=max(f,sL(abs(dd-.54),.04,a)*step(p.y,2.28)); f=max(f,sA(max(dd-.52,p.y-.12),a)); float bs=sA(p.y-base,a)*step(.56,dd);
  // what stands inside
  V.z=max(V.z,.05); float D=2.5+1.2*fract(sd*23.), tz=D/V.z, tx=((V.x>0.?hw:-hw)-p.x)/(abs(V.x)<1e-3?1e-3:V.x), ty=V.y<0.?-p.y/min(V.y,-1e-3):(2.78-p.y)/max(V.y,1e-3), m=min(tz,min(tx,ty)); vec3 h=vec3(p,0.)+V*m, c; float al=a*(1.+m*.35), lm=0.;
  if(m==ty){ if(V.y<0.){ vec2 b=abs(fract(h.xz/.6)-.5); c=mix(vec3(.42,.39,.34),vec3(.26,.20,.15),step(.6,fract(sd*31.)))*(1.-.25*sL(.5-max(b.x,b.y),.02,al/.6)); c*=.55+.45*h.z/D; } else { vec2 b=vec2(abs(h.x)-hw*.55,abs(fract(h.z/1.2)-.5)*1.2-.0); lm=sA(max(abs(abs(h.x)-hw*.5)-.10,b.y-.42),al+.02); c=vec3(.50,.49,.46)+lm*2.2; } }
  else { c=wares(m==tz?h.xy+vec2(hw,0.):vec2(h.z+7.,h.y),t,sd+(m==tz?0.:.37),al); c*=.62+.38*smoothstep(.0,1.8,h.y); c*=m==tz?1.:.82; }
  #ifndef LOW
  if(al<.2){
    vec3 o=vec3(p,0.); float zc=D-1.05, t2=zc/V.z; vec3 b=o+V*t2; float cx=dx>.1?-.25:dx<-.1?.25:hw*.35; if(t2<m){ float sh=sA(max(abs(b.x-cx)-hw*.52,b.y-.98),al); // the counter, and who stands behind it
        float ks=step(.25,fract(sd*41.)); vec3 b2=o+V*((zc+.35)/V.z); vec2 z=vec2(b2.x-cx-.35*sin(sd*60.),b2.y); float hd=sA(length((z-vec2(0.,1.60))/vec2(.095,.125))*.11-.11,al), bd=sA(max(abs(z.x)-.21+.10*smoothstep(1.28,1.44,z.y),z.y-1.45),al); vec3 cl=mix(vec3(.08,.10,.16),SB[t]*.7,step(.5,fract(sd*53.))); c=mix(c,cl,bd*ks); c=mix(c,z.y>1.63?vec3(.03,.022,.018):vec3(.46,.27,.17),hd*ks);
        vec3 cc=mix(vec3(.26,.15,.08),vec3(.56,.55,.52),step(.5,fract(sd*3.7))); if(k>4.5&&k<5.5||k>6.5&&k<7.5) cc=mix(cc,wares(vec2(b.x*1.4+3.,b.y*1.25-.15),t,sd+.5,al)*1.5,step(.30,b.y)*step(b.y,.88)); cc=mix(cc,vec3(.72,.70,.64),sL(abs(b.y-.96),.03,al)); c=mix(c,cc*.85,sh); c=mix(c,vec3(.045),sA(max(abs(b.x-cx+hw*.33)-.15,abs(b.y-1.10)-.12),al)); }
    float t3=.45/V.z; b=o+V*t3; if(t3<m&&abs(b.x-dx)>.62&&abs(b.x)<hw){ // what lies in the window
      if(k>.5&&k<1.5){ float i=floor(b.x/.86), e=h21(vec2(i,sd*77.)), x=abs((fract(b.x/.86)-.5)*.86), y=b.y; vec3 g=mix(SA[t],SB[t],e)*(.6+.8*fract(e*9.)); float dr=step(.4,fract(e*5.)), wd=y>1.32?.18-.5*max(0.,y-1.46):y>1.02?.115+.10*(y-1.02):dr>.5?.115+.24*(1.02-y):.13; float bo=sA(max(x-wd,max(.42-y,y-1.52)),al); if(dr<.5&&y<.98) g=vec3(.05,.06,.09)*(1.+step(.02,x)); c=mix(c,g*(1.12-x*2.2),bo); c=mix(c,vec3(.62,.52,.44),sA(length((vec2(x,y-1.68))/vec2(.085,.115))*.1-.1,al)); }
      else if(k>3.5&&k<4.5){ }
      else if(k<8.5&&b.y<1.02) { c=mix(c,wares(vec2(b.x*1.25+9.,(b.y-.30)*1.25),t,sd+.71,al)*1.35,step(b.y,.30+.40*(1.+floor(fract(sd*71.)*1.99)))); c*=1.-.6*sA(b.y-.28,al); }
    }
    if(k>3.5&&k<4.5){ float t4=1.15/V.z; b=o+V*t4; if(t4<m){ float x=(fract(b.x/1.25)-.5)*1.25; c=mix(c,vec3(.05),sL(abs(x),.012,al)*step(2.12,b.y)); float l=sA(length(vec2(x,(b.y-2.02)*1.25))-.15,al); c=mix(c,vec3(2.4,1.55,.75),l); c=mix(c,vec3(.24,.14,.07)*(b.y>.70?1.8:.55),sA(max(abs(x)-(b.y>.68?.40:.05),b.y-.75),al)); } }
  }
  #endif
  vec3 tone=k>6.5&&k<7.5||t==1||t==5||t==32?vec3(.92,1.,1.04):vec3(1.08,.93,.74); if(fract(sd*97.)<.16) tone*=mix(1.,.22,uNight); // a few have gone home but left the blinds up
  float gl=(1.-f)*(1.-bs); shopE=c*tone*mix(.36,.86,uNight)*gl; if(k>6.5&&k<7.5||k>9.5){ float fz=sA(abs(p.y-.95)-.30,a)*(1.-door); shopE=mix(shopE,mix(vec3(.34,.38,.39),SA[t]*.6,sL(abs(p.y-1.19),.03,a)+sL(abs(p.y-.71),.03,a))*mix(.5,.6,uNight),fz*.8*gl); } // frosted glass
  float fz=pow(1.-min(1.,V.z),3.), band=smoothstep(.18,.10,abs(fract((p.x*.7+p.y*.5)*.40+sd*3.+V.x*.3)-.5)); float cap=sA(abs(p.y-2.56)-.038,a)*sA(abs(p.x)-hw+.22,a);
  shopE+=uSkyA*day*gl*(.039+.044*band+.31*fz)+tone*gl*cap*(.27+uNight*.48);
  shopE*=.80+.25*smoothstep(.05,.74,p.y); shopG=gl; if(door*gl>0.) shopE*=.93;
  vec3 r=mix(fr,pl*(.85+.3*vn(p*3.+sd*20.))*(1.-.3*sL(abs(fract(p.x/.6)-.5)*.6,.01,a)),bs*(1.-f)); r=mix(r,vec3(.02),gl); float hx=p.x-dx-(dx>0.?-.38:.38); return mix(r,vec3(.62,.60,.55),sL(max(abs(hx),abs(p.y-1.12)-.24),.022,a)*step(p.y,2.)); }
`;
export const lowDetail = { on: false };
// the same dice in here and in the shader, to the last bit, so that whoever builds a house knows where its windows are
export const hi = (a, b, s) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, -2048144777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h & 1023) / 1023; };
const DICE = 'float hi(int a,int b,int s){ uint h=uint(a)*374761393u+uint(b)*668265263u+uint(s)*2246822519u; h=(h^(h>>13u))*1274126177u; h^=h>>16u; return float(h&1023u)/1023.; }\n';
// A little dust in the distance, long before the far edge of the city fades out.
const AIR = `#include <fog_fragment>
#ifdef USE_FOG
  float airDepth=max(vFogDepth-19.,0.);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,min(.27,airDepth*(.00047+.00052*uWx.w+.00064*uWx.z))*(1.-.46*uNight));
#endif`;
export function patch(m, { vHead = '', vMain = '', fHead = '', fColor = '', fEmit = '', fFog = '', uniforms = null, cut = false, flat = false, back = false, soaks = false, snow = 'diffuseColor.rgb=white(diffuseColor.rgb,vW,UP,1.);' }, id) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', fFog || AIR);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n${vMain}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform float uTime,uNight,uCut,uWarm,uFar;uniform vec4 uEdge;uniform vec3 uCar,uCam,uSun,uSkyA,uSkyB,uGlow;\n${NOISE}${fHead}\n${soaks ? 'vec3 mir2=vec3(0.);' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${back ? 'if(!gl_FrontFacing&&vH>0.&&vB.z<10.5&&vB.y<vH-1.3) discard;' : ''}${cut ? CUT : ''}${fColor}\n${soaks ? 'if(uWx.x>.004) diffuseColor.rgb=soak(diffuseColor.rgb,vW.xz,1.,mir2);' : ''}${snow.replace('UP', 'dot(normalize(vNormal),viewMatrix[1].xyz)')}\ndiffuseColor.rgb*=cloud(vW.xz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${fEmit}${soaks ? 'totalEmissiveRadiance+=mir2;' : ''}`);
    // Streets and ground only receive the shadow. Keep it tight under tyres and trunks.
    if (id === 'road' || id.startsWith('gnd')) s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', T.ShaderChunk.shadowmap_vertex.replace('shadowWorldNormal * directionalLightShadows', 'shadowWorldNormal * .16 * directionalLightShadows'));
    if (flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  if (lowDetail.on) m.defines = { ...(m.defines || {}), LOW: 1 };
  m.customProgramCacheKey = () => id;
  return m;
}
// Only the leaves in the line of sight have to fade. Keep whole crowns at the sides of the view.
const cutaway = trees => `
{ vec3 ab=uCam-uCar; float L=max(.001,length(ab)); vec3 d=ab/L; float t=dot(vW-uCar,d); float r=length(vW-uCar-d*t);
  float eye=clamp(2.-uCut*2.,0.,1.); float k=smoothstep(${trees ? 'mix(2.24,1.1,eye),mix(3.54,1.95,eye)' : 'mix(2.92,1.2,eye),mix(4.5,2.4,eye)'},r+max(0.,3.-t)*6.); if(t<2.) k=1.;
  ${trees ? '' : `if(t>1.2&&uCut>.5){
    float close=smoothstep(.52,.84,uCut), wall=dot(vW.xz-uCar.xz,uWall.xy)-max(1.65,uWall.z-2.12);
    k=min(k,1.-close*max(smoothstep(.73,.86,t/L),uWall.w*smoothstep(-.35,.08,wall)*(1.-smoothstep(4.6,8.4,r)))); // only round the car: the rest of the house stays
  }`}
  k=mix(1.,k,min(1.,uCut*2.)); k=min(k,smoothstep(.9,2.6,length(vW-uCam))); // uCut 1: from above, .5: at eye level, where the camera itself keeps out of the houses
  float b=fract(dot(floor(gl_FragCoord.xy),vec2(.7548776662,.56984029)));
  if(k<.98 && b>=k) discard; }`;
const CUT = cutaway(false), TREE_CUT = cutaway(true);

// ---------------------------------------------------------------- ground & areas
// what lies on open land when you look closely; it melts away with distance, long before it could flicker
export const BARE = 'bare(p)', WILD = `
vec3 bare(vec2 p){ // Windblown earth, patches of pale gravel and dried grass.
  float n=fb(p*.024), f=fb(p*.34), g=vn(p*2.4), s=vn(p*.082+23.), e=vn(p*.139+63.);
  float fw=max(fwidth(p.x),fwidth(p.y)), fd=1.-smoothstep(.06,.27,fw);
  vec3 c=mix(vec3(.374,.282,.185),vec3(.557,.46,.342),.67*n+.33*f);
  float grass=smoothstep(.54,.75,(1.-s)*.42+e*.28+f*.21+g*.09);
  c=mix(c,mix(vec3(.204,.217,.079),vec3(.422,.377,.156),g),grass*.81);
  float grit=smoothstep(.54,.77,.42*s+.35*e+.23*n);
  c=mix(c,vec3(.392,.363,.306),grit*.78);
  c*=.79+.18*s+.24*f+.064*g;
  if(fd>.0){ float grain=vn(p*7.2)*.6+vn(p*17.)*.4;
    c*=1.+((grain-.5)*(.58+grit*.55)+(g-.5)*.16)*fd;
    c+=vec3(.135,.132,.109)*smoothstep(.68,.84,grain)*grit*fd;
  }
  return c; }
const vec2 SH=vec2(.62,-.5); // which way shadows fall on the ground
vec3 wild(vec3 c,vec2 p,float dry){ float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.10,.36,fw); if(fd<=0.) return c; float day=1.-uNight*.75;
#ifndef LOW
  { vec2 g=floor(p/46.); float a=h21(g+3.), t=a*6.28, o=(h21(g+9.)-.5)*20.; vec2 q=p-(g+.5)*46.; float u=dot(q,vec2(cos(t),sin(t))), v=dot(q,vec2(-sin(t),cos(t)))-o+sin(u*.09+a*9.)*2.2, w=min(abs(v-.75),abs(v+.75)); c*=1.-.13*step(.45,a)*smoothstep(.17,.05,w)*(1.-smoothstep(13.,21.,abs(u)))*(.55+.45*step(.4,fract(u*3.2)))*fd; } // where a car once turned
#endif
  { vec2 q=p*1.15, i=floor(q), r=fract(q)-.5; float a=h21(i), b=h21(i+17.3); r-=(vec2(b,fract(b*7.31))-.5)*.5; float s=.06+.16*fract(a*13.7)*b, on=step(.62,a); vec2 e=r*vec2(1.,1.+.6*b); c*=1.-.3*on*day*fd*(1.-smoothstep(s*.7,s*1.25,length(e-SH*s*.9))); c=mix(c,mix(vec3(.60,.55,.46),vec3(.44,.41,.36),fract(a*31.))*(.92-.5*dot(e,SH)/s),on*fd*(1.-smoothstep(s*.8,s,length(e)))); } // stones
  { float pa=smoothstep(.42,.72,vn(p*.075+11.)*.6+vn(p*.23+31.)*.4); pa*=pa; vec2 q=p*.62, i=floor(q), r=fract(q)-.5; float a=h21(i+5.), b=h21(i+31.); r-=(vec2(b,fract(b*9.13))-.5)*.36; float R=.13+.19*fract(a*57.7), on=step(a,(.025+.95*pa)*dry), d=length(r), an=atan(r.y,r.x), bl=R*(.42+.58*abs(sin(an*(3.5+floor(b*4.))+a*90.)))*(.74+.26*sin(an*3.+b*40.))*(.82+.36*fract(sin(floor(an*4.+a*9.)*12.99+a*78.)*43.7)); c*=1.-.24*on*day*fd*(1.-smoothstep(R*.35,R*.95,length(r-SH*R*.7))); c=mix(c,mix(vec3(.46,.45,.20),vec3(.76,.63,.34),b)*(.62+.66*d/R),on*fd*(1.-smoothstep(bl*.8,bl,d))); } // tufts of dry grass
  return c; }
vec3 turf(vec3 c,vec2 p,float wildness){
  float coarse=vn(p*.029+7.), mown=vn(p*.12+19.), cut=vn(p*.38+4.);
  float l=coarse*.45+mown*.33+cut*.22;
  c*=vec3(.80,.91,.80)*(.85+.25*cut);
  c=mix(c,c*vec3(.52,.83,.80),1.-smoothstep(.24,.48,l));
  c=mix(c,vec3(.38,.315,.141)*(.77+.41*cut),smoothstep(.54,.77,l)*(.33+.55*wildness));
  float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.13,.50,fw), f2=1.-smoothstep(.03,.12,fw); if(fd<=0.) return c;
  float m=vn(p*.9)*.5+vn(p*2.9+3.)*.5; c*=1.+(m-.5)*.69*fd;
  float tips=smoothstep(.55,.77,cut*.21+vn(p*.56+21.)*.5+m*.29);
  c=mix(c,c*vec3(1.34,1.15,.71),tips*.74*fd);
#ifndef LOW
  if(f2>0.){ float f3=1.-smoothstep(.012,.055,fw), t=vn(p*7.3)*.55+vn(p*15.1+5.)*.45; c*=1.+(t-.5)*.85*f2; // tufts, and the blades in them
    if(f3>0.){ float a=vn(p*1.7)*5., b=vn(vec2(p.x*cos(a)+p.y*sin(a),(p.y*cos(a)-p.x*sin(a))*.16)*46.); c*=1.+(b-.45)*.95*f3; c=mix(c,vec3(.42,.52,.15),smoothstep(.72,.95,b)*.45*f3); }
    vec2 q=p*1.9, i=floor(q), r=fract(q)-.5; float h=h21(i+53.), y=h*6.283; r-=(vec2(fract(h*7.1),fract(h*13.7))-.5)*.6; r=vec2(r.x*cos(y)+r.y*sin(y),r.y*cos(y)-r.x*sin(y)); c=mix(c,mix(vec3(.50,.30,.07),vec3(.62,.47,.13),fract(h*31.))*(.8+.4*step(0.,r.y)),(1.-smoothstep(.8,1.,length(r*vec2(9.,19.))))*step(fract(h*91.),.02+.30*smoothstep(.50,.72,vn(p*.085+13.)))*f2); } // fallen leaves
#endif
  if(fd>0.){ vec2 q=p*.8, i=floor(q), r=fract(q)-.5; float a=h21(i+2.), b=h21(i+71.), pa=smoothstep(.48,.72,vn(p*.11+5.)); r-=(vec2(b,fract(b*5.77))-.5)*.7; float on=step(a,(.05+.5*pa)*wildness), d=length(r), k=fract(b*23.), R=.082*(.70+.30*abs(cos(atan(r.y,r.x)*2.5+b*9.))); vec3 w=k<.4?vec3(.93,.92,.86):k<.75?vec3(.95,.76,.16):vec3(.82,.16,.10); c*=1.-.35*on*fd*(1.-smoothstep(.05,.15,length(r-SH*.06))); c=mix(c,d<.024?(k<.75?vec3(.85,.58,.08):vec3(.05,.03,.03)):w*(.75+3.4*d),on*fd*(1.-smoothstep(R-.012,R,d))); } // daisies and poppies
  return c; }
`;
export function groundMat(areas) {
  const m = new T.MeshLambertMaterial({ vertexColors: areas, color: 0xffffff });
  m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.NotEqualStencilFunc; // leave a hole where an underpass opens
  // Paint land and paths over the ground after opaque objects. Skip pixels behind streets and roofs.
  if (areas) m.depthWrite = false;
  return patch(m, {
    vHead: areas ? 'attribute float aK;varying float vK;' : '', vMain: areas ? 'vK=aK;' : '',
    fHead: WILD + (areas ? SKY + RAIN + 'varying float vK;vec3 mir=vec3(0.);' : ''), fEmit: 'diffuseColor.rgb=shadeStreet(diffuseColor.rgb,vW);' + (areas ? 'totalEmissiveRadiance+=mir;' : ''), snow: `{ float wt=uWx.x*${areas ? 'step(.51,abs(vK-14.5))*step(.5,abs(vK-11.))' : '1.'}; diffuseColor.rgb*=1.-.36*wt*(.75+.5*vn(vW.xz*.21)); diffuseColor.rgb=white(diffuseColor.rgb,vW,1.,${areas ? 'abs(vK-15.)<.5?.10:1.' : '1.'}); }`,
    fColor: areas ? `
      vec2 p=vW.xz; float n=fb(p*.12), f=fb(p*.9); vec3 c=diffuseColor.rgb;
      if(vK<.5){ float a=floor(h21(floor(p/180.))*4.)*.7854, w=fwidth(p.x)+fwidth(p.y), g1=1.-smoothstep(.25,1.2,w), g2=1.-smoothstep(.06,.30,w); vec2 r=vec2(dot(p,vec2(cos(a),sin(a))),dot(p,vec2(-sin(a),cos(a)))); r.x+=(vn(p*.06)-.5)*1.1; float s=sin(r.x*4.2), t=vn(p*.014+5.); c*=.95+.13*s*g1; c=mix(c,c*vec3(1.06,.98,.8),n); c=mix(c,c*vec3(1.18,1.05,.78),smoothstep(.55,.75,t)*.6); c=mix(c,c*vec3(.72,.74,.62),smoothstep(.45,.25,t)*.6); c*=1.+(vn(p*5.)-.5)*.45*g2; c=mix(c,vec3(.34,.36,.13)*(.7+.6*vn(p*9.)),g2*smoothstep(.25,.85,s)*smoothstep(.42,.62,vn(vec2(r.x*.4,r.y*2.6)))*.7); c*=1.-.25*g1*smoothstep(.55,.2,abs(abs(fract(r.x/24.)*24.-12.)-.9)); }
      else if(vK<1.5||abs(vK-7.)<.5){ c*=.72+.55*f; }
      else if(abs(vK-8.)<.5){ c*=.94+.1*step(.5,fract(p.x/9.)); }
      else if(abs(vK-15.)<.5) c=water(c,p,mir);
      else if(abs(vK-14.)<.5){
        // Same 2.7 m bays and 11 m rows as the parked cars, with worn paint and oil.
        float a=max(fwidth(p.x),fwidth(p.y))*.68+.001, fd=1.-smoothstep(.085,.38,a);
        vec2 q=p/vec2(2.7,11.); float x=fract(q.x)*2.7, z=fract(q.y)*11., h=h21(floor(q));
        float edge=abs(z-7.94), side=min(x,2.7-x), end=abs(z-10.58);
        float line=max((1.-smoothstep(.048-a,.048+a,side))*(1.-smoothstep(2.72-a,2.72+a,edge)),1.-smoothstep(.047-a,.047+a,end));
        float wear=vn(p*2.2), tint=vn(p*.042+5.);
        c=mix(c*.63,vec3(.112,.116,.118),.57)*(.74+.27*n+.11*f+.15*tint);
        c*=1.-.13*(1.-smoothstep(.05,.46,abs(side-.57)))*smoothstep(1.,5.,z);
        c*=1.-.40*smoothstep(.67,.82,.31*h+.26*n+.43*f)*(1.-smoothstep(.12,.71,abs(x-1.35)));
        c*=1.+(wear-.5)*.20*fd+(vn(p*13.)-.5)*.25*fd;
        c=mix(c,vec3(.679,.64,.564),line*min(1.,.095/a)*(.18+.56*smoothstep(.17,.70,wear*.56+h*.28+f*.16)));
        if(uWx.x>.002) c=soak(c,p,.83,mir);
      }
      else if(abs(vK-11.)<.5){
        float a=max(fwidth(p.x),fwidth(p.y))*.69+.001;
        vec2 q=p/vec2(.78,.52); q.x+=.5*mod(floor(q.y),2.);
        vec2 d=(.5-abs(fract(q)-.5))*vec2(.78,.52);
        float seam=min(d.x,d.y), h=h21(floor(q)), near=1.-smoothstep(.10,.46,a);
        c*=.807+.10*n+.09*f;
        c*=1.+(h-.5)*.29*(.20+.80*near)-.39*(1.-smoothstep(.013-a,.013+a,seam))*min(1.,.028/a);
        c=mix(c,c*vec3(.78,.71,.64),smoothstep(.64,.89,f*.33+n*.44+h*.23)*near);
        if(uWx.x>.002) { c=soak(c,p,.38,mir); mir*=.68; }
      }
      else c*=.84+.26*n+.12*f;
      if(abs(vK-1.)<.5||abs(vK-4.)<.5||abs(vK-5.)<.5||abs(vK-7.)<.5||abs(vK-10.)<.5||abs(vK-13.)<.5) c=turf(c,p,abs(vK-7.)<.5?.3:abs(vK-5.)<.5?.75:1.);
      else if(abs(vK-6.)<.5||abs(vK-12.)<.5){ float l=vn(p*.023+3.)*.5+vn(p*.10+11.)*.3+vn(p*.37+5.)*.2, w=fwidth(p.x)+fwidth(p.y), g=1.-smoothstep(.10,.42,w), h=vn(p*1.3)*.6+vn(p*3.7+8.)*.4; c=mix(c,vec3(.52,.43,.27),smoothstep(.46,.66,l)*.75); c=mix(c,c*vec3(.72,.86,.62),smoothstep(.46,.26,l)*.75); c*=1.+(h-.5)*.70*g; c=mix(c,vec3(.50,.42,.28)*(.8+.4*h),g*smoothstep(.40,.24,vn(p*.7+40.))*.75); c=wild(c,p,1.); }
      else if(vK<.5||abs(vK-2.)<.5||abs(vK-3.)<.5||vK>15.5){ if(vK>.5){ float l=vn(p*.031+3.)*.5+vn(p*.12+11.)*.3+vn(p*.41+5.)*.2; c=mix(c,c*vec3(.74,.84,.62),smoothstep(.50,.70,l)*.65); c=mix(c,c*vec3(1.13,1.10,1.08),smoothstep(.46,.28,l)*.7); } c=wild(c,p,vK<.5?.35:.8); }
      diffuseColor.rgb=c;` : `
      vec2 p=vW.xz; if(p.x<uEdge.x||p.x>uEdge.z||-p.y<uEdge.y||-p.y>uEdge.w) discard; diffuseColor.rgb=wild(bare(p),p,1.);`
  }, 'gnd' + (areas ? 1 : 0));
}
export function moundMat() {
  return patch(new T.MeshLambertMaterial({ color: 0xffffff }), {
    fHead: WILD, fColor: `
      if(vW.y<.10) discard;
      vec2 p=vW.xz; float y=vW.y, a=max(length(dFdx(vW)),length(dFdy(vW))), fd=1.-smoothstep(.10,.47,a);
      float n=fb(p*.054), f=fb(p*.62), grit=vn(p*4.9)*.56+vn(p*12.7)*.44;
      // Irregular ledges of hard earth, pale exposed stone and darker fans of scree.
      float bed=y+.96*n+.62*f+.14*grit, clay=vn(p*.138+13.), cut=vn(vec2(bed*1.6,clay+n)), rock=vn(p*.39+12.*n);
      vec3 c=mix(vec3(.32,.206,.125),vec3(.622,.484,.318),smoothstep(.19,.79,n*.44+clay*.38+f*.18));
      c*=.78+.32*f+.15*cut; c*=1.+(grit-.5)*.82*fd;
      float ledge=vn(p*.63+bed*vec2(.32,.77)), chips=smoothstep(.51,.72,rock*.58+grit*.27+cut*.15);
      c=mix(c,vec3(.55,.451,.344)*(.58+.76*ledge),chips*.70);
      c*=1.-.28*smoothstep(.56,.8,clay*.44+rock*.56)*(1.-smoothstep(.28,.59,cut));
      c*=1.+(smoothstep(.68,.85,ledge)-smoothstep(.68,.85,1.-ledge))*.22;
      // Thin, sun-scorched grass catches in pockets on the slope.
      float tufts=vn(p*.25+14.)*.47+f*.32+grit*.21;
      c=mix(c,vec3(.307,.277,.108)*(.56+.79*grit),smoothstep(.55,.73,tufts)*.87);
      float light=0.;
      if(uNight>.002&&y<23.6){
        float an=atan(p.y,p.x), lamp=an*7.32113+.17*sin(an*13.)+.097*sin(an*23.+2.), i=floor(lamp);
        float r=h21(vec2(mod(i,46.),12.5)), t=abs(fract(lamp)-.5), beam=1.-smoothstep(.05,.33+.012*y,t);
        light=(.12+beam*beam*(.30+.55*r))*smoothstep(.8,5.+r*3.,y)*(1.-smoothstep(12.+r*3.,23.3,y));
      }
      vec3 b=bare(p); c*=1.-.21*smoothstep(20.,23.8,y);
      diffuseColor.rgb=mix(b,c,smoothstep(.2,2.8,y)*(1.-smoothstep(23.2,23.85,y)));`,
    fEmit: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.16,.60,.205)*uNight*light;` }, 'mound');
}

// ---------------------------------------------------------------- roads
// aR = lateral, along, half width, type (+.25 on the highway);  aE = distance to start junction, to end junction, signal at start, signal at end
// types: 0 divided carriageway, 1 two-way main, 2 small street, 3 dirt, 4 paving, 5 junction, 6 kerb main, 7 kerb small, 8 concrete wall, 9 runway
export function roadMat(stencil, wall) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  if (stencil) { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.NotEqualStencilFunc; }
  return patch(m, {
    vHead: 'attribute vec4 aR;attribute vec4 aE;varying vec4 vR,vE;', vMain: 'vR=aR;vE=aE;', soaks: !wall, fHead: SKY + RAIN + 'varying vec4 vR,vE;\nfloat ln(float d,float w){float a=fwidth(d)+.001;return 1.-smoothstep(w-a*.5,w+a*.5,abs(d));}\nfloat ar(float d,float a){return 1.-smoothstep(-a,a,d);}\nfloat li(float d,float w,float a){return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4));}',
    fColor: `
      vec2 p=vW.xz; float t=vR.w, x=vR.x, s=vR.y, hw=vR.z, n=fb(p*.14), g=vn(p*3.1), k=vn(p*.6); vec3 c;
      if(t<2.5||(t>4.5&&t<5.5)){
        bool sm=t>1.5&&t<2.5, jn=t>4.5; float a=max(fwidth(p.x),fwidth(p.y))*.7+1e-4, fd=1.-smoothstep(.05,.24,a);
        float fast=step(.18,fract(t+.005)), age=vn(p*.015+5.), gr=vn(p*9.)*.58+vn(p*22.)*.42;
        // Fresh, tightly rolled asphalt on the ring, a paler dusty finish on side streets.
        c=sm?vec3(.242,.229,.207):mix(vec3(.169,.171,.174),vec3(.080,.085,.096),fast);
        c*=.76+.25*age+.19*n+.10*k; c*=1.+((gr-.5)*.32+(g-.5)*.11)*fd;
        c+=vec3(.09,.082,.068)*smoothstep(.77,.95,gr)*fd;
        vec2 rp=jn?p:vec2(x,s); float cell=floor(rp.y/(sm?14.:21.)), sd=floor(hw*37.)+(jn?floor(p.x/21.)*7.:0.), h1=h21(vec2(cell,sd)), h2=h21(vec2(cell+.5,sd+3.)), h3=h21(vec2(cell+9.,sd+7.)), pr=sm?14.:21.; if(jn) rp.x=mod(p.x,21.)-10.5;
        { vec2 pc=vec2((h1-.5)*min(hw,9.)*1.5,(cell+.25+.5*h2)*pr), sz=vec2(.35+h3*1.0,.5+fract(h1*7.)*2.4); vec2 q=abs(rp-pc)-sz; float d=max(q.x,q.y)+(g-.5)*.11, on=step(jn?.6:.48,fract(h2*13.))*(1.-fast*.8); c=mix(c,c*(.59+.39*h3)+.012,ar(d,a)*on); c=mix(c,c*.38,li(abs(d),.029,a)*on*(.55+.35*k)); } // where it was dug up and mended, sealed with tar
        if(!jn){ float tx=(fract(sd*.37+floor(s/160.)*.31)-.5)*hw*1.3, d=abs(x-tx)-.34; float on=step(.66,fract(sd*.71+floor(s/160.)*.43))*(1.-fast); c=mix(c,c*.80,ar(d,a)*on); c=mix(c,vec3(.10),li(abs(d),.02,a)*on*.6); } // a trench for pipes, along the street
        #ifndef LOW
        { vec2 pj=p+(vec2(vn(p*1.9+3.),vn(p*1.9+40.))-.5)*1.5; float d1=abs(vn(pj*.36+3.)-.5), d2=abs(vn(pj*1.1+17.)-.5)+.10*vn(p*3.); c*=1.-((1.-smoothstep(0.,.009+a*.05,d1))*smoothstep(.56,.66,vn(p*.085+30.))+(1.-smoothstep(.052,.068,d2))*smoothstep(.70,.78,vn(p*.045+60.))*.6)*fd*.31*(1.-fast*.85); } // cracks
        #endif
        c*=1.-.24*smoothstep(.66,.86,vn(p*.42+8.)*.7+vn(p*1.7)*.3)*step(.45,vn(p*.05+9.)); // oil
        float fade=smoothstep(6.,9.,min(vE.x,vE.y)), w=0.;
        if(!jn){
          float dist=hw-abs(x), dust=1.-smoothstep(.0,(sm?1.35:.93)+.55*age,dist+(k-.5)*.42);
          c=mix(c,vec3(.395,.316,.228)*(.88+.25*g),dust*(.33+.29*n)*(1.-fast*.6));
          c*=1.-.52*(1.-smoothstep(.0,.29+a,dist))-.23*li(abs(dist-.205+(g-.5)*.036),.016,a);
          // Long shallow wheel paths and a finer second groove where tyres polish the road.
          float N=sm?max(1.,floor(hw*.65+.5)):max(1.,floor((2.*hw-.6)/3.3+.03)), lw=(2.*hw-.7)/N, q=(x+hw-.35)/lw;
          float mid=(fract(q)-.5)*lw, line=abs(mid+.22*(vn(vec2(s*.046,floor(q)))-.5)), tr=abs(line-.77);
          float strand=vn(vec2(x*5.6,s*.19)), tw=1.-smoothstep(.05,.48,tr);
          c*=1.+(.085+strand*.11)*tw+(.05-.16*k)*(1.-smoothstep(.04,.63,line));
          c*=1.-(.14+.15*strand)*li(tr,.093,a)*(.52+.52*age)-.058*(1.-smoothstep(.24,1.35,tr))*(1.-k);
          c*=1.+(vn(vec2(x*2.1,s*.069))-.5)*.11;
          if(t<1.5){
            float i=floor(q+.5), da=min(.55,fwidth(s)*.55+.001), dash=ar(abs(mod(s,9.)-1.75)-1.63,da);
            if(i>.5&&i<N-.5) w=li(abs(q-i)*lw,.073,a)*dash;
            w=max(w,li(abs(dist-.35),.079,a));
            if(t>.5){ if(mod(N,2.)>.5) w=max(w*step(.6,abs(x)),li(abs(x),.078,a)*dash); else w=max(w,li(abs(abs(x)-.16),.063,a)); }
          }
        }
        float worn=smoothstep(.22,.56,vn(p*2.4+7.)*.45+gr*.35+age*.20);
        w*=fade*mix(.22+.72*worn,.93+.07*worn,fast);
        float cb=ar(length(p-vec2(104.,272.))-116.,1.5); if(cb>0.&&t<5.5){ // round the old square the streets are laid with small dark setts, in fans
          float fx=p.x/2.4, fn=floor(fx), ar2=(fract(fx)-.5)*2.; vec2 q=vec2(p.x+.05*vn(p*3.),p.y+.55*ar2*ar2+(mod(fn,2.))*.07)/vec2(.17,.15); float rw=floor(q.y); q.x+=.5*mod(rw,2.)+.3*h21(vec2(rw,fn)); vec2 id=floor(q), u=(fract(q)-.5)*vec2(.17,.15); float h=h21(id), fs=1.-smoothstep(.03,.12,a);
          vec3 cc=mix(vec3(.175,.178,.182),vec3(.215,.212,.205),n)*(1.+(h-.5)*.55*(.25+.75*fs)); cc*=.90+.18*age; cc=mix(cc,cc*vec3(1.25,1.2,1.1),smoothstep(.62,.8,vn(p*.31+4.))*.6); cc*=1.-.52*fs*smoothstep(-.012,.012,max(abs(u.x)-.070,abs(u.y)-.060)); cc*=1.+.16*fs*smoothstep(.05,.0,length(u)); c=mix(c,cc,cb); w*=1.-cb; }
        // At a light the stripe edges wear down like the long markings.
        if(t<1.5&&(vE.z>.5||vE.w>.5)){
          float za=vE.z>.5?vE.x:1e4, zb=vE.w>.5?vE.y:1e4, z=min(za,zb);
          float edge=hw-abs(x), stripe=abs(fract(x/1.12)-.5)*1.12;
          float ink=ar(.45-edge,a)*(.72+.23*worn);
          if(z<13.) w=max(w,ink*li(abs(z-10.25),1.75,a)*li(stripe,.30,a));
          bool up=zb<za, mine=t<.5?up:(up?x>0.:x<0.);
          if(mine&&z<24.){
            float N=max(1.,floor((2.*hw-.6)/3.3+.03)), lw=(2.*hw-.7)/N, q=(x+hw-.35)/lw, l=floor(q);
            float dx=(fract(q)-.5)*lw, dy=z-17., side=l>N-1.5&&N>1.5?1.:l<.5&&N>1.5&&t<.5?-1.:0.;
            float stem=li(abs(dx),.105,a)*ar(dy-4.2,a), head;
            if(side!=0.){
              float u=dx*side;
              head=ar(max(.48-u,abs(dy-1.1)-(1.22-u)*.66),a);
              stem=max(stem*ar(.99-dy,a),li(abs(dy-1.1),.106,a)*ar(abs(u-.28)-.28,a));
            } else {
              head=ar(max(dy-.05,abs(dx)-(dy+1.54)*.35),a);
              stem*=ar(-dy,a);
            }
            float arrow=max(stem,head)*ar(.05-min(q,N-q),a/lw);
            w=max(w,ink*max(li(abs(z-13.13),.214,a),arrow));
          }
        }
        vec2 mc=floor(p/23.), mo=(vec2(h21(mc),h21(mc+7.))-.5)*14.+(mc+.5)*23., v=p-mo;
        float md=length(v); if(md<.68&&vW.y<40.&&fast<.5){ // cast iron with a double rim, flush with the road
          float d=abs(md-.343), lip=li(d,.022,a), gap=li(abs(md-.383),.024,a), rib=abs(fract((v.x+v.y)*9.)-.5);
          vec3 iron=vec3(.115,.113,.106)*(.72+.45*g+.32*lip-.38*li(abs(md-.28),.009,a));
          iron+=.025*(1.-smoothstep(.016,.055,a))*step(.31,rib)*step(md,.26);
          c=mix(c,iron,ar(md-.38,a)); c*=1.-.68*gap-.20*li(abs(md-.43),.04,a);
        }
        c=mix(c,vec3(.795,.79,.738)*(.93+.13*gr),w*(.84+.10*fast));
      } else if(t<3.5){
        // Compacted dirt with paired ruts, loose pale gravel and a dry centre.
        float a=max(fwidth(p.x),fwidth(p.y)), fd=1.-smoothstep(.08,.32,a), v=vn(vec2(x*4.,s*.45)), d=abs(abs(x+.22*(k-.5))-.79);
        c=mix(vec3(.36,.257,.166),vec3(.54,.420,.263),.62*n+.38*k);
        c*=1.+(g-.5)*.40*fd+(v-.5)*.17;
        c=mix(c,c*vec3(.71,.69,.65),1.-smoothstep(.03,.32,d+.07*g));
        c+=vec3(.03,.026,.019)*(1.-smoothstep(0.,.14,abs(d-.246)));
        c=mix(c,vec3(.33,.30,.132),smoothstep(.49,.77,k*.55+n*.45)*smoothstep(.48,.9,d)*.46);
      } else if(t<4.5){
        float a=max(fwidth(p.x),fwidth(p.y))*.68+.001, row=floor(p.y/.66);
        vec2 sz=vec2(1.04,.66), q=p/sz+vec2(.5*mod(row,2.),0.), u=abs(fract(q)-.5)*sz;
        float seam=min(.52-u.x,.33-u.y), h=h21(floor(q)), fd=1.-smoothstep(.13,.45,a);
        c=mix(vec3(.447,.369,.29),vec3(.61,.536,.421),n)*(.955+.10*k);
        c*=1.+(h-.5)*.23*(.30+.70*fd)+.14*(g-.5)*fd;
        c*=1.-.39*li(seam,.014,a)+.11*li(abs(seam-.028),.012,a)*fd;
      }
      else if(t<7.5){ float a=max(fwidth(p.x),fwidth(p.y))*.7+1e-4, fd=1.-smoothstep(.06,.26,a), pal=h21(floor(p/420.)+11.), rw=floor(s/.24), bx=x/.48+.5*mod(rw,2.); vec2 id=vec2(floor(bx),rw), q=vec2(fract(bx),fract(s/.24)); float h=h21(id), o=abs(x)-hw; // laid with small stones, grey, yellow or red by the quarter
        vec3 c1=t<6.5?vec3(.466,.422,.359):vec3(.41,.369,.305), c2=pal<.35?vec3(.43,.223,.156):pal<.6?vec3(.54,.409,.221):vec3(.285,.294,.285);
        float border=ar(abs(o-.56)-.128,a)+ar(abs(o-2.11)-.122,a);
        float band=t<6.5?border*.82+.28*step(.5,fract(s/3.84))*step(.74,o)*step(o,1.93):step(.73,h)*.45;
        c=mix(c1,c2,band)*(.84+.24*n); c*=1.+(h-.5)*.30*(.24+.76*fd);
        float seam=min(min(q.x,1.-q.x)*.48,min(q.y,1.-q.y)*.24);
        c*=1.-.59*li(seam,.011,a)+.08*li(abs(seam-.02),.012,a)*fd;
        c=mix(c,vec3(.48,.365,.235),smoothstep(.55,.82,vn(p*.7+4.))*.4);
        if(o>-.55&&o<.73){
          // Jointed kerbstones. Weather takes the most paint off the outside edge.
          float joint=abs(fract(s/1.12+.5)-.5), kb=ar(abs(o-.146)-.146,a);
          vec3 kerb=vec3(.54,.499,.428);
          float scuff=vn(vec2(s*2.9,x*6.))*.5+.3*g+.2*k;
          if(t<6.5) {
            vec3 alt=pal>.44?vec3(.069,.066,.062):vec3(.79,.50,.061);
            vec3 paint=mix(alt,vec3(.78,.77,.70),step(.5,fract(s/2.24)));
            kerb=mix(kerb,paint,(1.-smoothstep(.51,.73,scuff-.24*o))*smoothstep(3.5,5.,min(vE.x,vE.y)));
          }
          kerb*=(.94+.12*g)*(1.-.65*li(joint,.015,a)); c=mix(c,kerb,kb);
          c*=1.-.53*li(abs(o-.303),.024,a)-.45*li(abs(o-.012),.026,a)+.23*li(abs(o-.06),.033,a);
        } }
      else if(t<8.5){
        float a=max(fwidth(vW.y),fwidth(s))*.72+.001, cut=abs(fract(s/5.8)-.5)*5.8;
        vec2 q=vec2(s,vW.y);
        float run=vn(q*vec2(1.44,.19)), panel=h21(vec2(floor(s/5.8),3.3));
        c=vec3(.413,.395,.358)*(.75+.26*n+.21*run+.13*panel);
        c*=1.-.51*li(cut,.029,a)+.11*li(abs(cut-.072),.024,a);
        c*=1.-.22*li(abs(fract(vW.y/1.35)-.5)*1.35,.021,a);
        c*=.82+.18*smoothstep(.0,1.45,abs(vW.y+.3*g));
      }
      else { c=mix(vec3(.24),vec3(.30),n)*(.93+.1*g); float w=ln(x,.45)*step(fract(s/50.),.6); w=max(w,ln(abs(x)-hw+1.,.45)); c=mix(c,vec3(.85),w*.8); }
      diffuseColor.rgb=c;`,
    fEmit: wall ? '' : 'diffuseColor.rgb=shadeStreet(diffuseColor.rgb,vW);', flat: wall, snow: wall ? 'diffuseColor.rgb*=1.-.22*uWx.x;' : `{ float sn=snowAt(vW); if(sn>.004){ // wheels keep two dark tracks open in every lane
      float x=vR.x, hw=vR.z, t=vR.w, d; if(t<1.5){ float N=max(1.,floor((2.*hw-.6)/3.3+.03)), lw=(2.*hw-.7)/N, q=fract((x+hw-.35)/lw); d=(abs(abs(q-.5)-.24)*lw)/.60-step(abs(q-.5),.24)*.42*vn(vec2(floor((x+hw-.35)/lw)*7.,vR.y*.03)); } else if(t<2.5) d=min(abs(abs(x)-hw*.5-.72),abs(abs(x)-hw*.5+.72))/.5; else if(t>4.5&&t<5.5) d=.55+1.1*vn(vW.xz*.32); else d=9.;
      d+=(t<2.5?vn(vec2(x*1.3+4.,vR.y*.11))*.75+vn(vec2(x*3.,vR.y*.5))*.35-.5:vn(vW.xz*.6)-.5)*.9; float open=(1.-smoothstep(.7,1.35,d))*.92; vec3 slush=diffuseColor.rgb*.8+vec3(.05); diffuseColor.rgb=white(mix(diffuseColor.rgb,slush,sn),vW,1.,1.-open); mir2*=1.-sn*(1.-open); } }`
  }, wall ? 'wall' : 'road');
}

// ---------------------------------------------------------------- the landmarks' own walls and roofs
// 11 Erbil brick, 12 the minaret's patterned brick, 13 mirror glass, 13.25 glazed hall, 14 stone with tall arched windows, 15 corrugated vault, 16 flats with balconies, 17 mall panels, 18 rows of seats, 19 patterned dome, 20 plain but floodlit, 21 water, 22 falling water;  flags: -2 glows after dark, -3 chasing lights
// an opening in a wall, with depth, a frame, curtains, a reveal the sun reaches into, and the street in the glass.  q: metres from the middle of its foot line; ww half width; s0 sill, s1 head;
// arc: how fast the head falls to the sides (below 0: pointed); dep depth; r three random numbers; fc and fr colour and width of the frame; mx, my distance of the bars.  gives back how much of the pixel is glass
const HOLE = `
// Each wall pixel sees at most one opening. Carry its ray through the
// window trims and sample the reflected street once, outside the wall styles.
vec4 paneRay=vec4(0.); vec3 paneTint=vec3(0.);
vec3 gQ=vec3(0.,0.,1.),gT=vec3(1.,0.,0.); float gA=.01;
float hd(float x,float s1,float arc){return s1-abs(arc)*pow(x,arc<0.?1.6:2.);}
// Reflection in vertical glass. At a steep angle the pane sees the pavement
// or the block across the street, at a shallow angle it catches more sky.
vec3 paneView(vec3 R,float y,float seed){
  vec3 sky=skyc(normalize(vec3(R.x,max(.03,R.y),R.z))), stone=mix(vec3(.14,.125,.096),vec3(.37,.326,.242),seed)*(1.-.91*uNight);
  vec3 rf=mix(stone,sky,smoothstep(-.44,.08,R.y));
  float wt=streetFade(vW.xz);
  if(wt>.0&&R.y<.54){
    vec2 p=vW.xz+R.xz*clamp((y+1.)/max(.22,-R.y),3.2,21.);
    vec4 b=street(p,.65); float trees=smoothstep(.025,.53,b.a), walls=smoothstep(.16,.43,b.r);
    vec3 front=mix(stone,vec3(.048,.079,.093)*(1.-.86*uNight),smoothstep(.48,.58,vn(p*.49)));
    rf=mix(rf,mix(front,vec3(.04,.084,.033)*(1.-.92*uNight),trees),wt*max(trees,walls));
    rf+=wt*bounce(b)*.41;
  }
  return rf*vec3(.73,.94,1.07);
}
float hole(inout vec3 c,vec2 q,float ww,float s0,float s1,float arc,float dep,vec3 r,vec3 fc,float fr,float mx,float my){
  float a=gA, day=1.-uNight, ax=abs(q.x), op=ar(max(ax-ww,max(s0-q.y,q.y-hd(ax,s1,arc))),a); if(op<.004) return 0.;
  vec3 V=normalize(vW-uCam); vec2 p=q+clamp(vec2(dot(V,gT),V.y)/max(.2,-dot(V,gQ))*dep,-dep*2.2,dep*2.2)*(1.-smoothstep(.09,.28,a)); float px=abs(p.x), d=max(px-ww,max(s0-p.y,p.y-hd(px,s1,arc))), ins=ar(d,a), lz=dot(uSun,gQ);
  vec3 rv=c*(p.y<s0?1.04:px>ww?.50+.55*max(0.,dot(uSun,-gT*sign(p.x)))*day:.36); vec2 ls=p+vec2(dot(uSun,gT),uSun.y)/max(lz,.16)*dep; float su=lz>0.?ar(max(abs(ls.x)-ww,ls.y-hd(min(abs(ls.x),ww),s1,arc)),.04+a):0.;
  float f=ar(-d-fr,a); if(mx>0.) f=max(f,li(abs(fract(p.x/mx+.5)-.5)*mx,fr*.45,a)); if(my>0.) f=max(f,li(abs(fract((p.y-s0)/my+.5)-.5)*my,fr*.45,a));
  float ki=fract(r.y*29.7), cw=fract(r.y*7.31), cv=ki<.24?ar(mix(s0,s1,cw*.7+.2)-p.y,a):ki<.60?ar(ww*(.95-.7*cw)-px,a):0.; vec3 cc=mix(vec3(.80,.76,.68),vec3(.52,.55,.55),step(.6,r.z));
  cc*=ki<.24?.86+.14*mix(.5,step(.5,fract(p.y/.11)),1.-smoothstep(.02,.06,a)):.74+.26*mix(.6,abs(sin(p.x*21.+r.x*9.)),1.-smoothstep(.03,.09,a)); vec3 g=mix(vec3(.030,.038,.046),cc*(.30+.34*su*day),cv*.9);
  g*=.63+.35*smoothstep(.04,.29,-d); c=mix(c,mix(rv,mix(g,fc*(.47+.53*su),f),ins),op);
  vec3 R=reflect(V,normalize(gQ+(r-.5)*.058));
  float gz=pow(1.-min(1.,abs(dot(V,gQ))),3.), bd=smoothstep(.2,.86,(p.y-s0)/(s1-s0)), pg=op*ins*(1.-f);
  paneRay=vec4(R,r.x); paneTint=vec3(pg*(.16+.13*bd+.47*gz)*(1.-.55*cv)); return pg; }
float ash(inout vec3 c,vec2 p,vec2 b,float j,float v,float sd){ // blocks laid in courses; gives back the tint of the block
  float rw=floor(p.y/b.y), bx=p.x/b.x+.5*mod(rw,2.), h=h21(vec2(floor(bx),rw)+sd*9.), fd=1.-smoothstep(b.y*.12,b.y*.6,gA); vec2 q=vec2(fract(bx)*b.x,fract(p.y/b.y)*b.y); c*=1.+(h-.5)*v*(.25+.75*fd);
  c*=1.-.34*max(li(min(q.x,b.x-q.x),j,gA),li(min(q.y,b.y-q.y),j,gA)); c*=1.+.13*li(abs(b.y-q.y-j*2.4),j*1.1,gA)*fd; return h; }
${BLOOM}${SHOP}
// the flat parts of the landmarks: 24 paving, 25 roof slabs, 26 roof sheets, 27 grass, 28 roof tiles
void top_(inout vec3 c,float k,vec2 p,float n,float g){
  float a=gA, fd=1.-smoothstep(.06,.30,a);
  if(k<24.5){ vec2 b=vec2(.6,.3); float rw=floor(p.y/b.y), bx=p.x/b.x+.5*mod(rw,2.), h=h21(vec2(floor(bx),rw)); vec2 q=vec2(fract(bx)*b.x,fract(p.y/b.y)*b.y), e=abs(fract(p/6.)-.5)*6.; float bd=max(ar(2.72-e.x,a),ar(2.72-e.y,a));
    c*=.90+.18*n; c*=1.+(h-.5)*.18*(.2+.8*fd); c=mix(c,c*vec3(.70,.65,.60),bd*.62); c*=1.-.26*max(li(min(q.x,b.x-q.x),.007,a),li(min(q.y,b.y-q.y),.007,a)); c*=1.-.16*smoothstep(.52,.8,vn(p*.31+7.)*.6+vn(p*1.3)*.4); c*=1.-.35*fd*ar(vn(p*2.7+31.)-.09,.03); }
  else if(k<25.5){ vec2 id=floor(p/.8), q=abs(fract(p/.8)-.5)*.8, e=abs(fract(p/5.6+.5)-.5)*5.6; float h=h21(id), st=smoothstep(.48,.78,vn(p*.21+3.)*.65+vn(p*.9)*.35);
    c*=.90+.18*n; c*=1.+(h-.5)*.20*(.25+.75*fd); c*=1.-.13*step(.90,h21(id+3.7)); c=mix(c,vec3(.13,.12,.11),max(li(.4-q.x,.015,a),li(.4-q.y,.015,a))*.52); c=mix(c,vec3(.085,.08,.078),max(li(e.x,.055,a),li(e.y,.055,a))*.80); c*=1.-.18*st; c=mix(c,vec3(.50,.42,.31),smoothstep(.55,.85,n)*.26); c*=1.-.07*g; }
  else if(k<26.5){ float s2=p.y/2., rw=floor(s2), x=(p.x+h21(vec2(rw,5.))*14.)/14., sx=fract(s2)*2., h=h21(vec2(rw,floor(x))); c*=.93+.13*n; c*=1.+(h-.5)*.12; c*=1.-.30*li(sx,.03,a)-.12*ar(abs(sx-.10)-.09,a); c*=1.-.24*li(min(fract(x),1.-fract(x))*14.,.04,a);
    vec2 id=floor(p/17.), dr=(fract(p/17.)-.5)*17.+(vec2(h21(id),h21(id+9.))-.5)*7.; float l=length(dr); c*=1.-.30*smoothstep(4.2,.2,l+vn(p*.8)*2.2); c=mix(c,vec3(.07),ar(l-.22,a)); // where the rain runs together
    vec2 pt=floor(p/vec2(2.7,3.1)), pq=abs(fract(p/vec2(2.7,3.1))-.5); c=mix(c,c*vec3(1.10,1.09,1.06),step(.95,h21(pt+7.))*step(max(pq.x,pq.y),.33)); // patches
    float w=abs(fract(p.y/26.)-.5)*26., pad=ar(w-.42,a)*step(.10,fract(p.x/.9)); c=mix(c,c*vec3(.60,.61,.63),pad*.8); c*=1.-.22*smoothstep(.5,.8,vn(p*.16+11.)*.65+vn(p*.7)*.35); }
  else if(k<27.5){ float m=vn(p*.09+3.)*.6+vn(p*.37)*.4, f2=1.-smoothstep(.02,.12,a); c*=.84+.32*n; c=mix(c,c*vec3(1.35,1.12,.72),smoothstep(.52,.80,m)*.55); c*=1.+(vn(p*3.1)-.5)*.34*fd; c*=1.+(vn(p*vec2(13.,9.))-.5)*.55*f2; c*=1.+.05*sin(p.x*3.9); vec2 id=floor(p*1.3); float h=h21(id); c=mix(c,h>.985?vec3(.86,.72,.12):vec3(.86,.85,.80),step(.968,h)*ar(length(fract(p*1.3)-.5)-.10,a*1.3)*f2); }
  else if(k>30.5){ float f2=1.-smoothstep(.03,.18,a), l=v3(vW*3.1),
  #ifdef LOW
    m=vn(vW.xz*9.5+vW.y*7.),
  #else
    m=v3(vW*9.5+7.),
  #endif
    e=l*.5+m*.5, rim=abs(dot(gQ,normalize(vW-uCam))); if(k<31.5&&rim<.62&&e<(.62-rim)*.9) discard; float s=smoothstep(.25,.75,mix(l,e,f2)); c*=.40+1.05*s; c=mix(c,c*vec3(1.30,1.16,.74),smoothstep(.55,.8,m)*.7*f2); } // leaves: dark between, bright at the tips
  else if(k>28.5){ float up=abs(gQ.y), s=vW.y+2.2*fb(vW.xz*.09), f2=1.-smoothstep(.05,.3,a); vec2 q=up+(vn(vW.xz*1.1)-.5)*.24>.70?vW.xz:vec2(abs(gQ.x)>abs(gQ.z)?vW.z:vW.x,vW.y*1.3); float n1=fb(q*.5+3.), n2=vn(q*2.7); // rock in beds, cracked, with dry grass where it lies flat
    c*=.58+.62*n1+.20*(n2-.5); c*=1.-.24*(1.-up)*smoothstep(.18,.0,abs(fract(s*.42)-.5))-.12*(1.-up)*smoothstep(.2,.0,abs(fract(s*1.37)-.5)); c*=1.-.42*f2*(1.-smoothstep(.45,.85,up))*smoothstep(.030,.0,abs(vn(q*.95+9.)-.5)); c*=1.+(vn(q*9.)-.5)*.26*(1.-smoothstep(.03,.14,a)); c=mix(c,vec3(.33,.30,.13)*(.7+.6*n2),smoothstep(.72,.93,up)*smoothstep(.42,.62,vn(q*.6+20.)*.6+n2*.4)*.75); }
  else { vec2 b=vec2(.25,.36); float rw=floor(p.y/b.y), bx=p.x/b.x+.5*mod(rw,2.), h=h21(vec2(floor(bx),rw)), fy=fract(p.y/b.y), nr=1.-smoothstep(.05,.13,a), nf=1.-smoothstep(.10,.34,a); // curved clay tiles, each row over the next
    c*=1.+(h-.5)*.36*nr+(h21(floor(p/vec2(1.9,1.1))+3.)-.5)*.14; c*=mix(1.,.66+.53*sin(3.1416*fract(bx)),nr); c*=1.-nf*.44*smoothstep(.26,.0,fy)+nf*.12*smoothstep(.7,1.,fy); c=mix(c,c*vec3(.50,.47,.45),smoothstep(.55,.88,vn(p*vec2(.7,.13)+5.)*.7+vn(p*1.7)*.3)*.55); c*=.92+.14*n; }
}
`;
const LANDMARK = `
        if(k>10.5){ float a=gA, fd=1.-smoothstep(.05,.24,a); vec3 V=normalize(vW-uCam);
          if(k<12.5){ float bh=k<11.2?.26:k<11.5?.09:.2; ash(c,vec2(u,y),vec2(bh*2.2,bh),k>11.2&&k<11.5?.008:.013,k>11.2&&k<11.5?.24:.34,sd); c*=.88+.24*fb(vec2(u*.22,y*.16)+sd*31.); c=mix(c,c*vec3(1.12,1.04,.90),smoothstep(.55,.8,vn(vec2(u*.5,y*.9)+sd*5.))*.5); // courses of brick, burnt lighter and darker
            c=mix(c,c*vec3(.62,.60,.60),smoothstep(1.1,.1,y+vn(vec2(u*1.3,3.))*.7)*.7); if(H<300.) c*=1.-.26*smoothstep(.5,.9,vn(vec2(u*2.7,y*.18)+sd*20.))*smoothstep(2.4,.1,H-y);
            if(k>11.2&&k<11.35&&sd>=0.&&H<300.){ // the tall fronts of the Citadel: slits along the top, small vents, a row of arched windows, brick diamonds, little square holes lower down
              float t=H-y, bw=1.93+.74*fract(sd*7.3), id=floor(u/bw), z=(fract(u/bw)-.5)*bw, pg=0.; vec3 r=vec3(h21(vec2(id,sd*71.)),h21(vec2(id*3.,sd*37.)),h21(vec2(id,sd*13.+4.))); c=mix(c,c*vec3(.84,.79,.75),smoothstep(.42,.72,fb(vec2(u*.3,y*.2)+sd*60.))*.55); c=mix(c,c*vec3(1.14,1.12,1.08),smoothstep(.55,.8,vn(vec2(u*.22,y*.35)+sd*33.))*.6); c*=1.-.24*smoothstep(.5,.85,vn(vec2(u*1.9,y*.12)+sd*20.))*smoothstep(6.,.3,t);
              if(sd>.12){ float gu=fract(u/2.7)*2.7; c*=1.-.55*ar(abs(fract(u/.22)-.5)*.22-.05,a)*ar(abs(t-.75)-.36,a)*ar(abs(gu-1.35)-1.05,a)*step(.35,fract(sd*5.7)); c*=1.-.25*li(abs(t-1.28),.035,a);
                c=mix(c,vec3(.06,.045,.035),ar(max(abs(z)-.12,abs(t-2.05)-.21),a)*step(.2,r.y)*.9); float ac=r.z>.24?-1.9:0., ww=.34+.14*fract(sd*11.); c*=1.-.22*li(abs(max(abs(z)-ww-.16,abs(t-3.95)-1.12)),.03,a)*step(.16,r.x);
                if(r.x>.16) pg=hole(c,vec2(z,y),ww,H-4.85,H-3.05,ac,.25,r,vec3(.116,.067,.037),.058,ww,.38);
                c*=1.+.18*li(abs(t-5.21),.044,a)-.34*li(abs(t-5.33),.054,a);
                vec2 q=vec2(u,y)/.62; float on=ar(abs(t-6.15)-.52,a)*step(.4,fract(sd*3.1)); c*=1.+on*.54*(max(li(abs(fract(q.x+q.y)-.5),.13,a/.62),li(abs(fract(q.x-q.y)-.5),.13,a/.62))-.45);
                if(H>8.&&r.y>.25) c=mix(c,vec3(.055,.04,.03),ar(max(abs(z)-.19,abs(t-7.7)-.24),a)*.92);
              } else { float gu=mod(u,9.6)-4.8, cz=(fract(gu/1.60)-.5)*1.60;
                if(abs(gu)<3.2) pg=hole(c,vec2(cz,y),.37,H-4.3,H-2.7,-1.9,.24,r,vec3(.12,.08,.05),.056,.37,.39);
                c*=1.-.23*li(abs(t-4.85),.04,a); c=mix(c,vec3(.065,.05,.035),ar(max(abs(z)-.17,abs(t-6.52)-.24),a)*.92); }
              c=mix(c,vec3(.56,.47,.36)*(.7+.5*vn(vec2(u*2.,y*3.))),smoothstep(.9,-.5,y-3.2+1.6*vn(vec2(u*.5,sd*9.)))*.55); paneTint*=vec3(.58,.43,.33); glowW=pg*step(.84,r.y)*.54; glowC=vec3(1.,.68,.36); }
            if(k>11.35&&k<11.5){ vec2 g=vec2(u,y)/vec2(.27,.185), f=(abs(fract(g)-.5)-vec2(.36,.34))*vec2(.27,.185); c*=mix(1.06,.26,mod(floor(g.x)+floor(g.y),2.)*ar(max(f.x,f.y),a)); } // a lattice: every second brick left out
            if(k>11.5){ // raised brick laid in diamonds, chevrons and keys between thin bands, with blue-glazed bricks set in
              float b=floor(y/3.9), t=fract(y/3.9)*3.9, m=mod(b+floor(sd*3.),3.), w=a/1.3, on=0., bl=0., hi=0.; vec2 d=vec2(u,t)/1.3, s=vec2(dot(uSun,gT),uSun.y)*.045;
              for(int i=0;i<2;i++){ vec2 e=i==0?d:d+s; float e1=.5-abs(fract(e.x+e.y)-.5), e2=.5-abs(fract(e.x-e.y)-.5), o=0.; // the second look, a little toward the sun, gives the relief its light and shade
                if(m<.5){ o=max(li(e1,.13,w),li(e2,.13,w)); if(i==0) bl=li(length(vec2(.5)-vec2(e1,e2)),.15,w); }
                else if(m<1.5){ float z=fract((e.y*1.3+abs(fract(e.x)-.5)*1.7)/.78); o=li(abs(z-.5),.24,a/.78); if(i==0) bl=li(abs(z-.02),.07,a/.78)+li(abs(z-.98),.07,a/.78); }
                else { o=max(li(e1,.1,w),li(abs(e2-.25),.08,w)); if(i==0) bl=li(e2,.07,w)*step(.3,e1); }
                if(i==0) on=o; else hi=on-o; }
              float bd=step(t,.62); bl*=1.-bd; hi*=1.-bd; if(k>12.2) bl=0.; c*=mix(.80,1.20,on)*(1.+.42*hi*(1.-uNight)); c=mix(c,vec3(.05,.27,.42)*(.8+.5*h21(floor(vec2(u,y)/.2))),min(1.,bl)*.85); mir+=skyc(reflect(V,gN)*vec3(1.,.3,1.)+vec3(0.,.3,0.))*min(1.,bl)*.05;
              c=mix(c,vec3(.62,.44,.27)*(.85+.3*step(.5,fract(u/.42))),bd); c=mix(c,vec3(.05,.27,.40),bd*step(k,12.2)*max(li(abs(t-.31),.11,fw.y)*step(.35,vn(vec2(u*4.5,b*3.))),0.)); c*=1.-.30*li(abs(t-.62),.035,a)+.20*li(abs(t-.56),.03,a); }
          } else if(k<13.5){ // glass that mirrors the sky and the city across the street, and shows lit rooms after dark
            float bw=1.5+sd*.6, fh2=3.4; vec2 cell=vec2(floor(u/bw),floor(y/fh2)), q=vec2(fract(u/bw)*bw,fract(y/fh2)*fh2), qe=min(q,vec2(bw,fh2)-q); float r=h21(cell+sd*50.), r3=h21(cell*vec2(.37,1.)+7.), far=smoothstep(.35,1.1,a), mu=max(li(qe.x,.045,fw.x),max(li(qe.y,.055,fw.y),li(abs(q.y-.80),.03,fw.y)));
            vec3 N=normalize(gN+(vec3(r,h21(cell+3.1),r3)-.5)*.036*(1.-far)), R=reflect(V,N); float gz=pow(1.-min(1.,abs(dot(V,gN))),3.), up=clamp(vW.y*.0085,0.,1.); R.y=R.y*.85+.40+.50*up; R=normalize(R);
            float az=atan(R.x,R.z)*9., b1=h21(vec2(floor(az),2.)), b2=h21(vec2(floor(az*2.7),5.)), sk=.30+.17*b1+.10*b2, hy=R.y+.05*vn(vec2(u*.3,y*.2)), city=1.-smoothstep(sk-.010,sk+.010,hy);
            vec3 g=skyc(R), cg=uSkyA*mix(vec3(.46,.40,.32),vec3(.30,.27,.24),b2)*(.75+.5*b1); { float wd=1.-smoothstep(.12,.5,max(fwidth(az)*7.,fwidth(hy)*34.)); cg*=.88+.34*mix(.32,step(.5,fract(hy*34.))*step(.35,fract(az*7.)),wd); } g=mix(g*1.04,cg,city*.88); float up2=1.-smoothstep(.22,.5,gN.y); sk=mix(sk,.36,clamp(fwidth(az)*1.2-.2,0.,1.)); float sp=mix(step(q.y,.80),.24,far)*up2; city*=up2; // the street across: blocks with rows of windows
            vec3 tt=c/(max(c.r,max(c.g,c.b))+.01);
            if(k>13.1){ // public atrium: one continuous hall behind the glass, with light under each gallery
              float edge=max(li(qe.x,.032,fw.x),li(qe.y,.046,fw.y)), rail=li(abs(q.y-.47),.035,fw.y)*up2, strip=ar(abs(q.y-3.14)-.035,a)*up2;
              float light=(.04+.12*smoothstep(1.45,3.45,q.y)+.38*strip+.13*rail)*up2+.32*(1.-up2)+.15*(1.-smoothstep(2.,6.,vW.y));
              mir=g*mix(vec3(1.),tt,.54)*(.51+.43*gz)*(.95+.10*r)*(1.-edge*.9);
              c=mix(.24*c+vec3(.007,.012,.016),vec3(.38,.4,.41),edge*.82+rail*.12);
              glowW=mix(light*(.93+.14*r),.055,edge); glowC=mix(vec3(1.,.67,.39),vec3(.22,.54,.87),up2*smoothstep(3.4,6.,vW.y)*(1.-strip*.8)*(1.-step(.8,sd)));
              if(sd>.92){ // look through the lobby to the lit ceiling, stone floor or shoe displays opposite
                vec2 ray=vec2(dot(V,gT),V.y)/max(.25,-dot(V,gN));
                float d=min(4.8,(ray.y>0.?3.4-q.y:q.y)/max(.001,abs(ray.y))), al=a*(1.+.48*d);
                vec2 p=vec2(u,q.y)+ray*d, tile=abs(fract(vec2(p.x,d)/1.12)-.5);
                vec3 room;
                if(d<4.8){
                  if(ray.y>0.) room=vec3(.47,.48,.49)+vec3(2.1,2.,1.9)*li(length(tile),.093,al);
                  else room=vec3(.37,.36,.34)*(.75+.09*d-.27*li(.5-max(tile.x,tile.y),.014,al)+.10*cos(p.x*2.4));
                } else {
                  float col=abs(fract(p.x/3.8)-.5)*3.8;
                  room=wares(p,11,.42,al)+vec3(.12,.13,.14);
                  room=mix(room,vec3(.59,.56,.52),max(li(col,.14,al),step(2.64,p.y)));
                  room+=vec3(.94,.93,.88)*li(abs(p.y-2.72),.045,al);
                }
                mir*=.52+.40*gz; mir+=room*mix(.33,.92,uNight)*(1.-edge);
                glowC=vec3(.87,.94,1.); glowW=.06+.035*r;
              }
            } else {
              vec2 in2=q+clamp(vec2(dot(V,gT),V.y)/max(.2,-dot(V,gN))*.9,-2.,2.)*(1.-far); float bl=step(.72,r3)*step(fh2-(.5+1.5*r),q.y)*up2, lamp=ar(abs(in2.y-fh2+.22)-.05,a+.02)*step(.3,fract(in2.x*.7+r))*(1.-sp);
              vec3 rm=mix(vec3(.030,.036,.042),vec3(.10,.095,.085),smoothstep(1.8,.8,in2.y))+vec3(.20,.19,.16)*lamp; rm=mix(rm,vec3(.42,.41,.38)*(.85+.15*step(.5,fract(q.y/.12))),bl*(1.-far)*.8); rm=mix(rm,mix(vec3(.04),c*.5,.55),sp);
              c=mix(rm,vec3(.40,.42,.44)*(.8+.35*step(qe.x,.02)),mu*.85); mir=g*mix(vec3(1.),tt,.50)*(.37+.12*sp+.50*gz)*(1.-mu*.85)*(1.-.45*bl)*(.88+.24*r);
              float on=step(.56,h21(floor(cell*vec2(.34,1.))+sd*13.)); glowW=mix((1.-mu)*.62*(.85+.3*r),(1.-mu)*on*(.45+.55*r)*(1.-sp)*((.50+.55*smoothstep(.8,3.2,in2.y))*(1.-.45*bl)+1.1*lamp),up2); glowC=mix(vec3(1.,.70,.38),vec3(.86,.93,1.),step(.72,r3));
            }
          } else if(k<14.5){ // pale stone, tall windows under pointed arches
            float id=floor(u/3.2), z=(fract(u/3.2)-.5)*3.2, az=abs(z), fy=fract(y/3.5), h1=H-2.1, dO=max(az-.80,max(1.3-y,y-hd(az,h1,-1.5))); vec3 r=vec3(h21(vec2(id,floor(y/3.5))+sd*17.),h21(vec2(id*3.1,floor(y/3.5)*7.+sd*5.)),h21(vec2(id,sd*31.)));
            float h=ash(c,vec2(u,y),vec2(.8,.4),.009,.16,sd); c=mix(c,c*vec3(1.05,.97,.86),step(.74,h)*.6); c*=1.-.20*smoothstep(.55,.92,vn(vec2(u*2.3,y*.16)+sd*7.))*smoothstep(3.4,.2,H-y); c=mix(c,c*vec3(.80,.77,.73),ar(y-.75,a)); c*=1.+.16*li(abs(y-.79),.04,a);
            c=mix(c,c*1.10+.02,ar(dO-.26,a)); c*=1.-.32*li(abs(dO-.27),.030,a)+.22*li(abs(dO-.20),.022,a)-.20*li(abs(dO-.12),.016,a); c*=1.-.22*step(y,1.25)*step(.8,y)*smoothstep(.95,.6,az)*smoothstep(.35,.8,vn(vec2(u*7.,y*.6)));
            float pg=hole(c,vec2(z,y),.80,1.3,h1,-1.5,.34,r,vec3(.27,.22,.16),.055,.8,0.), sp=ar(.40-abs(fy-.90)*3.5,a)*step(y,h1-1.5)*step(2.2,y); vec3 pc=vec3(.30,.25,.18)*(.7+.5*step(.12,abs(fract(z/.8)-.5))); c=mix(c,pc,pg*sp); paneTint*=1.-.85*pg*sp;
            glowW=pg*(1.-sp)*step(.42,r.x)*(.55+.4*fy); glowC=vec3(1.,.74,.42);
          } else if(k<15.5){ // curved metal sheets: ribs, joints, a little rust, clear panels that shine from below at night
            float rb=1.-smoothstep(.08,.3,fw.x); c*=1.-.16*rb*(.5+.5*sin(u*22.)); vec2 sh=vec2(floor(u/1.7),floor(y/1.3)); float r=h21(sh+sd*40.); c*=sd>.9?.95+.08*r:.84+.26*r; c*=1.-.3*li(min(fract(u/1.7),1.-fract(u/1.7))*1.7,.035,fw.x);
            float old=step(sd,.9); c*=1.-.10*li(min(fract(y/1.3),1.-fract(y/1.3))*1.3,.02,fw.y); c*=1.-.14*smoothstep(.5,.85,vn(vec2(u*.9,y*.14)+3.)); c=mix(c,vec3(.42,.24,.13),smoothstep(.60,.86,vn(vec2(u*.35,y*.8)+sd*70.))*.55*old); float cl=step(.80,h21(vec2(sh.x,3.)+sd*11.))*old; c=mix(c,vec3(.72,.76,.70),cl*.75); glowW=cl*.8; glowC=vec3(1.,.72,.38);
            c+=vec3(1.,.93,.8)*pow(max(0.,dot(normalize(uSun-V),gN)),46.)*.55*(1.-uNight)*(1.-uWx.w);
          } else if(k<16.5){ // homes: a balcony on every floor, plain windows between
            float fh=3.3, bw=4.1, fl2=floor(y/fh), bay=floor(u/bw), z=(fract(u/bw)-.5)*bw, yy=y-fl2*fh, kd=h21(vec2(bay,sd*20.)), top2=step(y,H-1.2)*step(3.2,y); vec3 r=vec3(h21(vec2(bay,fl2)+sd*60.),h21(vec2(fl2*5.3,bay)+3.),h21(vec2(bay*1.7,fl2)+9.)); float pg=0.;
            c*=.95+.09*vn(vec2(u*.9,y*.9)+sd*30.); c*=1.-.16*smoothstep(.55,.9,vn(vec2(u*2.9,y*.13)+sd*20.)); c*=1.+.10*ar(abs(yy-.10)-.10,a)-.26*li(abs(yy-.0),.035,a)-.14*li(abs(yy-fh),.03,a); c*=1.-.20*li(bw*.5-abs(z),.03,a);
            if(top2>.5){ if(kd<.30){ c=mix(c,c*1.12+.04,ar(max(abs(z)-.92,abs(yy-1.75)-.92),a)); pg=hole(c,vec2(z,yy),.80,.95,2.55,0.,.20,r,vec3(.70,.69,.66),.055,.8,0.); // a window; the box of the cooler under it
                vec2 ac=vec2(z-1.45,yy-.95); float bx=max(abs(ac.x)-.42,abs(ac.y)-.28)*1.; float on=step(.55,r.z); c*=1.-.35*on*ar(max(abs(ac.x-.06)-.44,abs(ac.y+.12)-.30),.05+a); c=mix(c,vec3(.62,.62,.60),on*ar(bx,a)); c=mix(c,vec3(.10),on*ar(length(ac+vec2(.10,0.))-.20,a)*(.7+.3*step(.5,fract(length(ac+vec2(.10,0.))*22.)))); }
              else { vec3 wl=c; pg=hole(c,vec2(z,yy),1.88,.16,2.92,0.,.85,r,mix(vec3(.75),vec3(.22),step(.5,kd)),.06,.94,0.); float op=ar(max(abs(z)-1.88,max(.16-yy,yy-2.92)),a), rl=ar(max(abs(z)-1.94,max(.14-yy,yy-1.14)),a), hr=li(abs(yy-1.14),.035,a)*step(abs(z),1.94), lz=max(0.,dot(uSun,gN));
                if(r.z>.72){ float cl2=floor((z+1.4)/.55), h3=h21(vec2(cl2,fl2+bay*7.)), dn=.55+.45*h3; vec3 lc=.50+.28*cos(6.283*(h3*3.+vec3(0.,.33,.67))); float ld=ar(max(abs(fract((z+1.4)/.55)-.5)*.55-.21,max(1.98-dn-yy,yy-1.98)),a)*step(-1.4,z)*step(z,1.35); c=mix(c,lc*(.35+.55*lz),ld*op); paneTint*=1.-ld; pg*=1.-ld; } // washing on the line
                if(kd<.58){ c=mix(c,wl*(1.06-.10*step(.5,fract(yy/.25))),rl); paneTint*=1.-rl; pg*=1.-rl; } else if(kd<.80){ float b2=li(abs(fract(z/.13)-.5)*.13,.012,a)*rl; c=mix(c,vec3(.09),b2); paneTint*=1.-b2; } else { c=mix(c,c*.5+vec3(.10,.16,.17),rl*.6); mir+=skyc(vec3(0.,.35,0.)+gN*.4)*rl*.10; }
                c=mix(c,vec3(.55,.55,.53)*(.5+.6*lz),hr*.9); mir*=1.-hr; paneTint*=1.-hr; } }
            glowW=pg*step(.60,r.x)*(.5+.45*smoothstep(0.,2.6,yy)); glowC=mix(vec3(1.,.66,.32),vec3(1.,.88,.68),r.y);
          } else if(k<17.5){ // big pale panels, bays of glass, a bright ground floor of shop windows
            float bay=floor(u/12.), gb=step(.62,h21(vec2(bay,sd*33.))), px=(fract(u/12.)-.5)*12., bs=floor(u/6.), sx=(fract(u/6.)-.5)*6.; vec2 pn=vec2(floor(u/1.5+.5*mod(floor(y/.75),2.)*0.),floor(y/1.5)), pq=vec2(fract(u/1.5)*1.5,fract(y/1.5)*1.5); float h=h21(pn+sd*9.), jn=max(li(min(pq.x,1.5-pq.x),.016,a),li(min(pq.y,1.5-pq.y),.016,a));
            c*=.95+.08*h; c*=1.-.40*jn; c*=1.+.12*li(abs(1.5-pq.y-.045),.016,a); c=mix(c,c*vec3(.90,.92,.95),step(.80,h21(vec2(floor(u/3.),floor(y/3.))+sd*3.))*.7); c*=1.-.16*smoothstep(.55,.9,vn(vec2(u*1.9,y*.14)+sd*20.))*smoothstep(4.,.2,H-y); vec3 rf=skyc(normalize(reflect(V,gN)*vec3(1.,.4,1.)+vec3(0.,.35,0.))); mir+=rf*.045;
            vec3 r=vec3(h21(vec2(bay,sd*7.)),h21(vec2(bay*3.,sd)),.4); float pg=0.; if(gb>.5&&y>4.8&&H-y>1.6) pg=hole(c,vec2(px,y),5.,5.3,H-2.2,0.,.30,vec3(r.x,.93,r.z),vec3(.16,.17,.18),.07,1.4286,1.7); glowW=pg*(.30+.42*smoothstep(5.3,H-2.2,y))*(.82+.3*h21(vec2(floor(px/1.4286),bay))); glowC=vec3(1.,.84,.6);
            c*=1.-.45*ar(abs(y-4.32)-.10,a)+.12*ar(abs(y-4.55)-.13,a); if(y<4.1){ vec3 gd=.5+.3*cos(6.283*(h21(vec2(bs,sd*21.))+vec3(0.,.33,.67))); vec2 s2=vec2(sx,y)+clamp(vec2(dot(V,gT),V.y)/max(.2,-dot(V,gN))*.8,-1.6,1.6)*(1.-smoothstep(.09,.28,a)); float p2=hole(c,vec2(sx,y),2.65,.35,3.5,0.,.22,vec3(r.y,.95,.5),vec3(.14),.06,1.7667,0.);
              float gi=h21(vec2(floor(s2.x*2.2),floor(s2.y/.6)+bs)); vec3 go=mix(vec3(.26,.24,.21),mix(gd,vec3(.66,.60,.50),gi*.6)*(.5+.5*gi),step(.14,fract(s2.y/.6))*step(fract(s2.y/.6),.40+.45*gi)*step(.10,fract(s2.x*2.2))*step(s2.y,2.7)); c=mix(c,go*.62,p2*.8); glowW=max(glowW,p2); glowC=mix(vec3(1.,.86,.66),gd,.30)*(.14+1.75*go); }
          } else if(k<18.5){ // seats in rows with stairs between the blocks
            float s2=step(fract(u/13.),.09); vec2 q=vec2(fract(u/.55),fract(y/.85)), id=floor(vec2(u/.55,y/.85)); float fd=1.-smoothstep(.1,.45,a), h1=h21(id+3.); vec3 st=c*(.9+.2*h21(id)); st*=mix(1.,.45+.55*step(.16,q.x)*step(.3,q.y),fd);
            if(sd>.5){ float hop=.5+.5*sin(uTime*(2.+3.*h1)+h1*40.); vec3 pc=.5+.45*cos(6.283*(h1*7.+vec3(0.,.33,.67))); pc=mix(pc,vec3(.92,.80,.20),step(.55,fract(h1*13.))); float man=step(.42,h1)*(1.-smoothstep(.30,.42,length((q-vec2(.5,.45+.18*hop))*vec2(1.,.8)))); st=mix(st,pc*(.75+.35*q.y),man*(.35+.65*fd)); } // a crowd
            c=mix(st,vec3(.55,.53,.49),s2); { float fl=floor(uTime*7.); vec2 fi=id+fl*vec2(17.,31.); mir+=vec3(1.,1.,.95)*step(.9992,h21(fi))*uNight*2.2*step(.5,sd); } // phones flashing in the dark
          } else if(k>19.5){ if(k<20.5){ vec2 w=abs(gN.y)>.7?vW.xz:vec2(abs(gN.x)>abs(gN.z)?vW.z:vW.x,vW.y); c*=.90+.13*fb(w*.45+3.)+.07*vn(w*2.3); c*=1.+(vn(w*17.)-.5)*.10*(1.-smoothstep(.02,.07,a)); c*=1.-.12*smoothstep(.55,.9,vn(vec2(w.x*2.1,w.y*.16)))*(1.-abs(gN.y)); } // plain stone that the floodlights reach
            else if(k<21.5){ c=water(c,vW.xz,mir); mir+=vec3(.009,.079,.088)*uNight*step(.5,sd)*(.44+.56*vn(vW.xz*.65+uTime*.19)); } // pools and channels, some with lamps under the water
            else if(k>22.5&&sd<.01) top_(c,27.,vB.xy,fb(vW.xz*.5),0.); else if(k>22.5) c*=.93+.13*vn(vW.xz*1.7)*vn(vW.xz*.21+4.)+.04*vn(vW.xz*7.); // a pitch or a track
            else { float s1=vn(vec2(u*5.,y*.9+uTime*3.4)), s2=vn(vec2(u*12.,y*1.7+uTime*5.)); c=mix(c,vec3(.94,.98,1.),smoothstep(.35,.85,s1*.6+s2*.55)); mir=uSkyA*.16*s1; } // falling water
          } else { // glazed dome: a net of leaf shapes between ribs, brighter toward the crown;  u = turns, y = 0 rim to 1 crown
            float n=20., x=u*n, sx=1.-y*.9; vec2 d=vec2(x,y*5.2); float e1=abs(fract(d.x*.5+d.y)-.5), e2=abs(fract(d.x*.5-d.y)-.5), w=max(fw.x*n*.5,fw.y*5.2); float net=max(li(.5-e1,.045,w),li(.5-e2,.045,w)), dot2=li(length(vec2(.5)-vec2(.5-e1,.5-e2))-.0,.13,w);
            vec3 N=normalize(normalize(vNormal)*mat3(viewMatrix)); if(dot(N,V)>0.) N=-N; vec2 tq=vec2(u*160.*step(y,.55)+u*80.*step(.55,y),y*46.), ti=floor(tq), tf=abs(fract(tq)-.5); float tw=max(max(fw.x*160.,fw.y*46.),.001), tn=1.-smoothstep(.12,.5,tw), th=h21(ti); // small glazed tiles, no two quite alike
            float rb=li(min(fract(x*.5),1.-fract(x*.5))*2.,.10,fw.x*n); c*=.86+.25*vn(vec2(x*3.,y*30.)); c*=1.+(th-.5)*.44*tn; c*=1.-.32*tn*max(li(.5-tf.x,.05,tw),li(.5-tf.y,.05,tw)); c=mix(c,c*.6+vec3(.42,.36,.20)*.9,net*.55*step(y,.93)); c=mix(c,vec3(.80,.62,.26),rb*.55);
            float bn=ar(abs(y-.085)-.035,fw.y); c=mix(c,vec3(.80,.62,.26)*(.55+.6*step(.5,fract(u*60.+.5*step(.085,y)))),bn*.8); c=mix(c,vec3(.80,.62,.26),step(y,.045)+step(.93,y)); vec3 Rn=reflect(V,normalize(N+(vec3(th,fract(th*7.),fract(th*13.))-.5)*.10*tn)); float fr=pow(1.-min(1.,abs(dot(V,N))),3.); mir+=skyc(vec3(Rn.x,abs(Rn.y),Rn.z))*(.025+.30*fr); mir+=vec3(1.,.95,.85)*pow(max(0.,dot(Rn,uSun)),70.)*.9*(1.-uNight)*(1.-uWx.w);
          } }`;

// ---------------------------------------------------------------- buildings
// aB = metres along wall, metres above base, kind, seed;  aH = total height (negative on roofs/props)
export function buildMat() {
  return patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), {
    cut: true, back: true, vHead: 'attribute vec4 aB;attribute float aH;varying vec4 vB;varying float vH;', vMain: 'vB=aB;vH=aH;', fHead: SKY + 'varying vec4 vB;varying float vH;\nfloat glowW=0.;vec3 glowC=vec3(0.),mir=vec3(0.);\nfloat ar(float d,float a){return 1.-smoothstep(-a,a,d);}\nfloat li(float d,float w,float a){return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4));}\n' + DICE + V3 + HOLE,
    fColor: `
      vec3 c=diffuseColor.rgb; float k=vB.z, sd=floor(vB.w*251.+.5)/251.; vec2 fw=fwidth(vB.xy); vec3 gN=normalize(normalize(vNormal)*mat3(viewMatrix)); if(dot(gN,vW-uCam)>0.) gN=-gN; gQ=gN; gA=max(fw.x,fw.y)*.7+1e-4;
      gT=vec3(gN.z,0.,-gN.x)/max(length(gN.xz),1e-3); if(vH<0.) gA=max(gA,max(length(dFdx(vW)),length(dFdy(vW)))*.7); else if(dot(dFdx(vW),gT)*dFdx(vB.x)+dot(dFdy(vW),gT)*dFdy(vB.x)<0.) gT=-gT;
      if(vH<0.){ float n=fb(vW.xz*.5+sd*40.), g=vn(vW.xz*3.);
        if(vH>-1.5&&(k<2.6||abs(k-5.)<.5||abs(k-7.)<.5||abs(k-10.)<.5)&&abs(vB.x)+abs(vB.y)>.001){ // the flat roofs of the city, laid along the longest wall
          vec2 p=vB.xy; float a=max(fw.x,fw.y)+1e-4, m=k>6.5&&k<7.5?.9:h21(vec2(sd*41.,2.3)), st=smoothstep(.46,.78,vn(p*.33+sd*60.)*.65+vn(p*1.3+sd*20.)*.35), fd=1.-smoothstep(.12,.5,a);
          if(m<.58){ vec2 id=floor(p/.8), q=abs(fract(p/.8)-.5)*.8; float r=h21(id+sd*70.); c=mix(c,vec3(.53,.51,.465),.35)*(1.02+(r-.5)*.24*(.3+.7*fd)); c*=1.-.10*step(.86,h21(id+3.7)); float j=max(li(.4-q.x,.022,a),li(.4-q.y,.022,a)); c=mix(c,vec3(.12,.115,.11),j*.72); c*=1.-.10*g; } // cement slabs with tar in the joints
          else if(m<.80){ float r2=floor(p.y), sx=fract(p.y), jo=h21(vec2(r2,sd*13.))*9.; c=vec3(.60,.61,.60)*(.86+.12*h21(vec2(r2,floor((p.x+jo)/9.)))); float wr=vn(vec2(p.x*2.3,p.y*7.))*.6+vn(p*9.)*.4; c*=1.+(wr-.5)*.26*fd; c=mix(c,vec3(.17,.165,.16),max(li(min(sx,1.-sx),.03,a),li(abs(fract((p.x+jo)/9.)-.5)*9.,.03,a))*.75); vec3 V=normalize(vW-uCam); mir+=uSkyA*.05+vec3(1.,.95,.86)*pow(max(0.,dot(normalize(uSun-V),normalize(vec3((wr-.5)*.5,1.,(g-.5)*.5)))),40.)*.45*(1.-uNight)*(1.-uWx.w); } // silver sheets against the rain
          else { c*=.93+.16*n; c*=1.-.30*fd*smoothstep(.03,.0,abs(vn(p*.55+sd*9.)-.5)+abs(vn(p*2.1)-.5)*.3); c=mix(c,c*1.18+.02,step(.72,h21(floor(p/3.7)+sd*8.))*.55); } // smoothed cement, cracked and mended
          // Dust trapped in roof seams, old streaks in the cement and damp hollows.
          float streak=vn(vec2(p.x*.72,p.y*.145)+sd*35.), wet=uWx.x*smoothstep(.32,.71,.67*st+.33*streak);
          c*=.79+.11*g+.13*streak-.25*st;
          c=mix(c,vec3(.426,.341,.237),smoothstep(.53,.82,n)*.38);
          if(uWx.x>.01){ c*=1.-.30*uWx.x-.18*wet; mir+=uSkyA*(.017*uWx.x+.073*wet); }
        }
        else if(vH>-1.5&&k>37.5){ // stairwell, pressed steel door and a dusty pane
          float x=vB.x, y=vB.y;
          if(k<38.5){
            c*=.91+.18*vn(vec2(x*.9,y*.4)+vW.xz*.17);
            c*=1.-.44*(1.-smoothstep(0.,.37,y))-.36*smoothstep(2.16,2.42,y);
            c*=1.-.24*li(abs(y-.21),.02,gA)-.14*smoothstep(.52,.87,vn(vec2(x*4.2,y*.46)))*smoothstep(.96,2.4,y);
          } else if(k<39.5){
            float d=min(min(x,.92-x),min(y,1.95-y));
            c*=.74+.39*smoothstep(.03,.12,d)-.42*li(abs(d-.06),.019,gA);
            c*=1.-.35*li(abs(y-1.5),.016,gA)-.29*li(abs(y-.46),.018,gA);
            c=mix(c,vec3(.51,.49,.41),ar(max(abs(x-.77)-.065,abs(y-.93)-.03),gA));
          } else {
            float fr=max(li(min(x,1.-x),.05,gA),li(min(y,.6-y),.046,gA));
            fr=max(fr,li(abs(x-.5),.024,gA)); c=mix(c,vec3(.44,.411,.375),fr); mir+=uSkyA*(1.-fr)*(.045+.13*smoothstep(.08,.46,y));
          }
        }
        else if(vH>-1.5&&k>36.5) c=bloom(c,vW,gQ,gA); else if(vH>-1.5&&k>33.5){ float x=vB.x,y=vB.y,a=gA,f1=1.-smoothstep(.03,.16,a); // tanks and cooling machines on the roofs
          if(k<34.5){ if(abs(gN.y)<.6){ float r=abs(fract(y/.26)-.5)*.26; c*=1.-.34*f1*smoothstep(.045,.0,r)+.14*f1*smoothstep(.09,.13,r); c*=1.-.20*smoothstep(.5,.85,vn(vec2(x*5.,y*.5)+vW.xz*.2)); } c=mix(c,c*vec3(.62,.55,.48),smoothstep(.55,.85,vn(vW.xz*.9+vW.y))*.35); }
          else if(k<35.5){ c*=1.-.42*f1*step(.45,fract(y*9.5))*step(.14,y); c*=1.-.35*li(abs(fract(x/1.1)-.5)*1.1,.02,a); c*=.88+.18*n; c*=.78+.22*smoothstep(.0,.20,y); }
          else { vec2 q=vec2((fract(x/1.0+.5)-.5)*1.0,y); float d=length(q),t=atan(q.y,q.x); c*=1.-.72*(1.-smoothstep(.29,.29+a,d)); c+=.10*f1*step(d,.28)*smoothstep(.1,.5,sin(t*5.+d*6.))+.16*(1.-smoothstep(.05,.05+a,d)); c*=1.-.34*li(abs(d-.32),.023,a); c+=vec3(.12)*f1*li(abs(d-.27),.013,a); c*=1.-.19*f1*step(d,.26)*li(abs(fract(d*18.)-.5)*.055,.009,a); } }
        else if(vH>-1.5&&k>23.5) top_(c,k,vB.xy,n,g); else if(vH>-1.5&&k>19.5){ vec2 w=abs(gN.y)>.7?vW.xz:vec2(abs(gN.x)>abs(gN.z)?vW.z:vW.x,vW.y); c*=.89+.13*fb(w*.45+3.)+.09*vn(w*2.3); c*=1.+(vn(w*17.)-.5)*.12*(1.-smoothstep(.02,.07,gA)); c*=1.-.13*smoothstep(.55,.9,vn(vec2(w.x*2.1,w.y*.16)))*(1.-abs(gN.y)); } else c*=.84+.2*n+.08*g; if(vH<-1.5&&k>32.5){ float h=abs(gN.x)>abs(gN.z)?vW.z:vW.x; vec3 V=normalize(vW-uCam), R=reflect(V,gN); float br=max(li(abs(fract(h/.52)-.5)*.52,.025,gA),li(abs(fract(vW.y/.78)-.5)*.78,.025,gA)), day=1.-uNight; c=mix(c,mix(vec3(.045,.050,.056)+c*.05,vec3(.20,.14,.09),br),day); R.y=.05+abs(R.y)*.55; mir+=mix(uSkyA*.4,skyc(normalize(R)),.6)*(1.-br)*day*(.16+.45*pow(1.-min(1.,abs(dot(V,gN))),3.)); }
        if(vH>-1.5&&abs(k-3.)<.5) c*=.9+.12*step(.5,fract((vW.x+vW.z)*.7)); }
      else{
        float u=vB.x, y=vB.y, H=vH; c*=.93+.1*fb(vec2(u*.7,y*.7)+sd*50.);
        float fh=k<.5?min(3.45,H/max(1.,floor(H/2.97))):k<1.5?3.4:3.45; float fl=floor(y/fh); float top=step(y,H-1.);
        vec3 glass=vec3(.21,.28,.33); float win=0.; if(k>.5&&k<1.5||k>2.5) glass=mix(vec3(.13,.17,.20),vec3(.30,.40,.46),.4+.6*vn(vec2(u*.5,y*.8)+sd*9.));
        c*=1.-.10*smoothstep(.55,.9,vn(vec2(u*1.6,y*.12)+sd*20.))*smoothstep(0.,H,y); if(k>.5&&k<1.5) c*=1.-.16*step(abs(y-fh*floor(y/fh+.5)),.07)*step(1.,y);
        if(k<.5||abs(k-5.)<.5||(k>1.5&&k<2.5)){
          float bw=k<.5?3.+sd*.9:2.9, cl=floor(u/bw), px=(fract(u/bw)-.5)*bw, py=y-fl*fh, a=max(fw.x,fw.y)*.7+1e-4, fd=1.-smoothstep(.06,.24,a); vec3 V=normalize(vW-uCam);
          int SD=int(sd*251.+.5), ic=int(cl), jf=int(fl); float r=hi(ic,jf,SD), r2=hi(ic+511,jf*3+7,SD), q1=hi(901,1,SD), q2=hi(902,2,SD), q3=hi(903,3,SD), mt=hi(904,4,SD), dc=H-y;
          // what the wall is made of
          if(mt<.40){ vec2 b=vec2(.62,.31); float rw=floor(y/b.y), bx=u/b.x+.5*mod(rw,2.); vec2 id=vec2(floor(bx),rw), q=vec2(fract(bx),fract(y/b.y)); float h=h21(id+sd*9.); c*=1.+(h-.5)*.26*(.3+.7*fd); c=mix(c,c*vec3(1.05,.98,.88),step(.7,fract(h*7.))*.8*fd); c*=1.-.34*max(li(min(q.x,1.-q.x)*b.x,.010,a),li(min(q.y,1.-q.y)*b.y,.010,a)); c*=1.+.10*li(abs((1.-q.y)*b.y-.03),.012,a); } // slabs of stone
          else if(mt<.55){ vec2 b=vec2(.25,.085); float rw=floor(y/b.y), bx=u/b.x+.5*mod(rw,2.); vec2 id=vec2(floor(bx),rw), q=vec2(fract(bx),fract(y/b.y)); c=mix(c,c*vec3(1.0,.86,.66),.55); c*=1.+(h21(id+sd*5.)-.5)*.34*(1.-smoothstep(.02,.09,a)); c*=1.-.30*max(li(min(q.x,1.-q.x)*b.x,.006,a),li(min(q.y,1.-q.y)*b.y,.006,a)); c*=.94+.12*vn(vec2(u*.6,y*1.9)+sd*30.); } // yellow brick
          else if(mt<.61&&k<.5){ vec2 b=vec2(.42,.21); float rw=floor(y/b.y), bx=u/b.x+.5*mod(rw,2.); vec2 id=vec2(floor(bx),rw), q=vec2(fract(bx),fract(y/b.y)); c=vec3(.40,.39,.365)*(1.+(h21(id+sd*5.)-.5)*.30*(.3+.7*fd)); c=mix(c,vec3(.55,.53,.49),max(li(min(q.x,1.-q.x)*b.x,.012,a),li(min(q.y,1.-q.y)*b.y,.012,a))*.8); } // bare blocks, never plastered
          else { c*=.95+.10*vn(vec2(u*1.1,y*1.1)+sd*80.); { float ck=vn(vec2(u*.8,y*.5)+sd*17.)+.30*vn(vec2(u*4.1,y*3.3))+.12*vn(vec2(u*13.,y*11.)); c*=.97+.06*ck; c*=1.-.16*smoothstep(.62,.70,vn(vec2(u*.37,y*.45)+sd*23.)*.7+vn(vec2(u*2.3,y*1.9))*.3)*step(.45,q1); } if(q2>.6) c*=1.-.20*li(abs(fract(y/1.15)-.5)*1.15,.014,a); } // plaster, now and then scored
          // The projecting stone at each floor, its drip groove and the shade underneath.
          float ledge=y-fh*floor(y/fh+.5), linte=step(.35,q3)*step(1.,y)*step(.46,dc);
          c*=1.+linte*(.20*ar(abs(ledge-.024)-.073,a)-.25*ar(abs(ledge+.089)-.028,a)-.26*(1.-smoothstep(.04,.34,-ledge))*step(ledge,-.056));
          c*=1.-.31*(1.-smoothstep(.02,.39,y))-.18*li(abs(y-.60),.016,a);
          if(q1>.35) c=mix(c,c*vec3(.63,.62,.61),ar(y-.61,a));
          c*=1.-.29*smoothstep(.48,.89,vn(vec2(u*3.1,y*.22)+sd*20.))*(1.-smoothstep(.2,2.6,dc));
          if(mt>.62&&q1>.45){ float edge=bw*.5-abs(px); c*=1.-.12*ar(edge-.135,a)-.23*li(abs(edge-.135),.018,a)+.12*li(abs(edge-.18),.022,a); }
          { float bd=bw*.5-abs(px), bi=floor(u/bw+.5), on=step(h21(vec2(bi+sd*19.,7.)),.17)*step(y,H-.5)*step(.25,y); c*=1.-.30*on*ar(abs((px>0.?-bd:bd)-.07)-.05,a); c=mix(c,vec3(.50,.49,.46),on*li(bd,.04,a)*.9); } // a drainpipe
          // the window: an opening with depth, frame, curtains, and the street in the glass
          float s0=q3>.84?.30:.98, s1=2.52+.22*q2, has=step(k<.5?.17:.05,r)*step(fl*fh+s1+.34,H)*step(k>1.5&&k<2.5?fh+.9:-9.,y), ww=(.56+.34*q1)*(k<.5?1.:1.12)*mix(1.,.62,step(.86,r)), arc=q3<.16?.42/ww:0.;
          vec3 Tg=vec3(gN.z,0.,-gN.x); Tg*=dot(dFdx(vW),Tg)*dFdx(u)+dot(dFdy(vW),Tg)*dFdy(u)<0.?-1.:1.; vec2 of=clamp(vec2(dot(V,Tg),V.y)/max(.2,-dot(V,gN))*.225,-.45,.45)*(1.-smoothstep(.12,.33,a));
          float dO=max(abs(px)-ww,max(s0-py,py-(s1-arc*px*px))), op=ar(dO,a)*has; vec2 pp=vec2(px,py)+of; float dP=max(abs(pp.x)-ww,max(s0-pp.y,pp.y-(s1-arc*pp.x*pp.x))), pa=op*ar(dP,a), lz=dot(uSun,gN), day=1.-uNight;
          c*=1.-.26*has*(1.-smoothstep(.02,.13,dO));
          if(q2>.42) { c=mix(c,c*1.13+.058,ar(dO-.13,a)*has); c*=1.-.31*has*ar(abs(dO-.16)-.027,a); } // stone round it
          c=mix(c,c*1.12+.06,has*ar(max(abs(px)-ww-.12,abs(py-s0+.06)-.05),a)); c*=1.-.34*has*ar(max(abs(px)-ww-.10,abs(py-s0+.18)-.06),a); // the sill and its shade
          c*=1.-.20*has*step(py,s0-.1)*smoothstep(ww+.05,ww-.2,abs(px))*smoothstep(.42,.8,vn(vec2(u*7.,y*.5)+sd*3.))*smoothstep(-.4,s0,py); // and the dirt that runs down from it
          if(op>.004){
            vec3 rv=c*(pp.y<s0?1.04:abs(pp.x)>ww?.35+.53*max(0.,dot(uSun,-Tg*sign(pp.x)))*day:.24), fc=q1<.5?vec3(.65,.627,.574):q1<.78?vec3(.127,.076,.042):vec3(.073,.091,.116);
            vec2 ls=pp+vec2(dot(uSun,Tg),uSun.y)/max(lz,.16)*.19; float su=lz>0.?ar(max(abs(ls.x)-ww,ls.y-s1),.04+a):0.;
            float e=-dP, fr=max(ar(e-.055,a),li(abs(pp.x),.028,a)); if(q2>.5) fr=max(fr,li(abs(pp.y-s1+.52),.024,a)*step(1.6,s1-s0));
            float cw=fract(r2*7.31), ki=fract(r2*29.7), cv=ki<.22?ar(mix(s0,s1,cw*.8)-pp.y,a):ki<.72?ar(ww*(.95-.80*cw)-abs(pp.x),a):0.; vec3 cc=mix(vec3(.80,.76,.68),mix(vec3(.62,.40,.30),vec3(.42,.52,.56),step(.5,fract(r*31.))),step(.72,fract(r*17.)));
            cc*=ki<.22?.86+.14*mix(.5,step(.5,fract(pp.y/.11)),1.-smoothstep(.02,.06,a)):.74+.26*mix(.6,abs(sin(pp.x*21.+r*9.)),1.-smoothstep(.03,.09,a)); vec3 gl=mix(mix(vec3(.030,.038,.046),vec3(.085,.085,.08),smoothstep(s1,s0,pp.y)),cc*(.30+.34*su*day),cv*.92);
            gl*=.69+.30*smoothstep(.02,.38,-dP); gl*=1.-.28*(1.-smoothstep(.04,.21,s1-pp.y));
            fc*=1.-.39*li(abs(e-.064),.014,a);
            c=mix(c,mix(rv,mix(gl,fc*(.5+.46*su),fr),ar(dP,a)),op);
            vec3 R=reflect(V,normalize(gN+(vec3(r,r2,ki)-.5)*.053));
            float gz=pow(1.-min(1.,abs(dot(V,gN))),3.), pg=pa*(1.-fr), uv=(pp.y-s0)/(s1-s0);
            float band=1.-smoothstep(.025,.13,abs(fract(pp.x*.44+pp.y*.57+r*3.+V.y*.24)-.5));
            vec3 refl=paneView(R,y,r2);
            mir+=refl*pg*(.17+.056*band+.43*gz)*(.68+.39*uv)*(1.-.55*cv);
            // Warm and cool rooms. Light catches a curtain fold and falls off at the jamb.
            float edge=smoothstep(.0,.29,e), shade=step(.68,ki)*(1.-smoothstep(.14,.22,abs(pp.x+of.x*2.-ww*(r-.45))))*(1.-smoothstep(.24,.62,uv));
            glowW=pg*step(.60,r2)*mix(1.,.61,cv)*(.47+.63*uv)*(.60+.4*edge)*(1.-.67*shade);
            glowC=mix(vec3(1.,.57,.235),vec3(.86,.92,1.),smoothstep(.62,.98,r))*mix(vec3(1.),cc*1.29,cv)*(.65+.51*ki);
            glowW*=1.+.32*smoothstep(.65,.85,uv)*(1.-cv);
            if(fl<.5&&k<.5&&q2>.38){ float gr=max(li(abs(fract(px/.16)-.5)*.16,.011,a),li(abs(fract(py/.46)-.5)*.46,.013,a))*op; c=mix(c,vec3(.10,.095,.09),gr*.85); mir*=1.-gr*.8; glowW*=1.-gr*.8; } // iron bars downstairs
          }
          c=mix(c,c*1.14+.045,ar(dc-.15,a)); c*=1.-.32*(1.-ar(dc-.15,a))*smoothstep(.46,.15,dc); // the edge of the roof
          if(k>1.5&&k<2.5&&y<fh+.65){ // shop fronts: the shop behind its glass, a board above
            float bay=floor(u/5.2),h=h21(vec2(bay,sd*91.)); c=mix(c,c*.55,step(3.,y)); float x=(fract(u/5.2)-.5)*5.2; if(y<2.95&&abs(x)<2.42){ // 2.25: the display behind a named shop uses its own kind of goods from WARES.
              bool fixedShop=k>2.1; int goods=fixedShop?int(clamp(sd*32.+.5,0.,32.)):int(fract(h*37.)*31.99);
              c=shop(vec2(x,y),2.42,goods,fract(h*91.),fixedShop?0.:step(.88,h),vec3(dot(V,Tg),V.y,-dot(V,gN)),a); mir+=shopE; } win=0.; }
        } else if(k<1.5){ // towers
          float bw=1.7+sd*1.3, a=gA, cl=floor(u/bw), z=(fract(u/bw)-.5)*bw, yy=y-fl*fh, band=step(.5,fract(sd*7.3)); vec3 r=vec3(h21(vec2(cl+sd*7.,fl)),h21(vec2(floor(u/(bw*2.))+sd*7.,fl*1.7)),h21(vec2(cl*3.,fl+sd*31.))); float pg=0.;
          c*=1.-.16*max(li(bw*.5-abs(z),.014,a)*(1.-band),li(abs(yy-.42),.014,a)); c*=1.-.24*li(yy,.05,a)+.10*li(abs(yy-.12),.05,a); c*=1.-.18*smoothstep(.55,.9,vn(vec2(u*2.7,y*.12)+sd*20.)); if(y<fh) c*=.80;
          if(y>.4&&H-y>1.2){ if(band>.5) pg=hole(c,vec2(z,yy),bw*.5+.2,y<fh?.15:.74,2.74,0.,.16,r,vec3(.30,.31,.33),.045,0.,0.); else { c=mix(c,c*1.10+.03,ar(max(abs(z)-bw*.36-.09,abs(yy-1.72)-1.10),a)); pg=hole(c,vec2(z,yy),bw*.36,y<fh?.15:.74,2.68,0.,.20,r,vec3(.46,.46,.45),.05,bw>2.3?bw*.36:0.,0.); }
            if(band>.5){ float m=li(bw*.5-abs(z),.035,a)*step(.74,yy)*step(yy,2.74); c=mix(c,vec3(.24,.25,.27),m); paneTint*=1.-m; pg*=1.-m; } }
          float mull=bw*.5-abs(z), strip=1.-smoothstep(.0,.35,yy);
          if(band>.5&&y>.4&&H-y>1.2){
            float panel=ar(max(.04-yy,yy-.64),a);
            c=mix(c,mix(vec3(.058,.085,.098),vec3(.18,.242,.267),sd),panel*.78);
            c*=1.-.34*li(abs(yy-.62),.03,a)-.31*li(mull,.061,a);
            mir+=vec3(.067,.135,.18)*panel*(1.-uNight)*(.46+.4*r.y);
          }
          c*=1.-.27*strip+.14*li(abs(yy-.16),.045,a);
          glowW=pg*step(.64,r.y)*(.35+.69*r.x)*(.61+.45*smoothstep(.6,2.28,yy));
          glowC=mix(vec3(1.,.61,.294),vec3(.76,.874,1.),smoothstep(.42,.73,r.z));
        } else if(abs(k-3.)<.5){ c*=.88+.14*step(.5,fract(u/.9)); float q=fract(u/9.); win=step(.3,q)*step(q,.7)*step(y,4.)*.0; if(q>.32&&q<.68&&y<4.) c*=.62; }
        else if(abs(k-4.)<.5||abs(k-6.)<.5){ float z=(fract(u/3.6)-.5)*3.6, id=floor(u/3.6); float h=ash(c,vec2(u,y),vec2(.7,.35),.009,.18,sd); c=mix(c,c*1.10+.02,ar(max(abs(z)-1.0,max(1.0-y,y-hd(abs(z),4.95,.5))),gA)); if(H-y>.9) glowW=hole(c,vec2(z,y),.74,1.2,4.6,.69,.32,vec3(h21(vec2(id,sd*9.)),h21(vec2(id,sd*3.+4.)),.3),vec3(.26,.17,.09),.055,.74,.95); glowC=vec3(1.,.75,.38); }
        else if(abs(k-7.)<.5){ // Citadel brick: courses and arched niches
          float r2=floor(y/.32); ash(c,vec2(u,y),vec2(.42,.16),.010,.40,sd); c*=.90+.20*fb(vec2(u*.31,y*.27)+sd*11.); c=mix(c,c*vec3(1.22,1.16,1.04)+.02,smoothstep(.60,.72,vn(vec2(u*.23,y*.31)+sd*40.)*.7+vn(vec2(u,y)*1.4)*.3)*.6); c=mix(c,c*vec3(.66,.64,.62),smoothstep(1.2,.1,y+vn(vec2(u*1.1,2.))*.8)*.6);
          float z=fract(u/4.6)-.5; float a=step(1.,y)*step(y+z*z*16.,min(H-.8,5.2)); float id=floor(u/4.6), zz=z*4.6, nh=min(H-.8,5.2), dN=max(abs(zz)-1.10,max(1.-y,y-hd(abs(zz),nh,.76))), ni=ar(dN,gA), sx=dot(uSun,gT); c*=1.-.30*ni; c*=1.+.20*ar(abs(dN-.10)-.05,gA); c*=1.-.40*ni*ar(-dN-.16,gA+.03)*(zz*sx>0.||y>nh-1.4?1.:-.5); // the niche: one cheek in the sun, one in the shade
          if(H>4.4) glowW=hole(c,vec2(zz,y),.42,2.1,3.75,-1.2,.24,vec3(h21(vec2(id,sd*9.)),h21(vec2(id,sd*5.+2.)),.7),vec3(.17,.10,.05),.05,.42,.55)*step(.4,h21(vec2(id,sd*9.))); glowC=vec3(1.,.62,.26); }
        else if(k>8.5&&k<9.5){ c=mix(c,vec3(.75,.85,.82),.6); }
        else if(k>9.5&&k<10.5){ float q=fract(u/7.); vec2 pq=vec2(fract(u/1.75)*1.75,fract(y/1.2)*1.2); c*=1.-.30*max(li(min(pq.x,1.75-pq.x),.014,gA),li(min(pq.y,1.2-pq.y),.014,gA)); c*=.96+.07*h21(floor(vec2(u/1.75,y/1.2))+sd*9.); if(y<H*.62+.2) win=hole(c,vec2((q-.5)*7.,y),3.15,1.,H*.62,0.,.24,vec3(h21(vec2(floor(u/7.),sd)),.95,.4),vec3(.15,.16,.17),.06,1.575,2.1); float sb=step(H*.7,y)*step(y,H-1.6)*step(.3,fract(u/38.))*step(fract(u/38.),.7); c=mix(c,vec3(.75,.12,.14),sb); glowW=max(win*.6,sb*.9); win=0.; glowC=mix(vec3(1.,.85,.62),vec3(1.,.3,.28),sb); }
        ${LANDMARK}
        c=mix(c,glass,win);
        if(paneTint.r>0.) mir+=paneView(paneRay.xyz,vB.y,paneRay.w)*paneTint;
        if(k<=10.5||abs(k-16.)<.5){
          // Shade between buildings and light from nearby shop windows and street lamps.
          float wt=streetFade(vW.xz)*(1.-smoothstep(4.,19.,y));
          if(wt>.0){
            vec4 across=street(vW.xz+gN.xz*1.7,2.3);
            float close=smoothstep(.045,.53,across.r);
            c*=1.-wt*min(.39,.34*close+.53*across.a);
            mir+=wt*(c+.032)*bounce(across)*(.18+.12*smoothstep(1.,6.,y));
          }
        }
        if(k<14.5||(k>15.5&&k<17.5)||(k>19.5&&k<20.5)){ c*=mix(.54,1.,smoothstep(0.,2.74,y)); if(y>H-.25) c*=1.12; }
      }
      diffuseColor.rgb=c;`,
    fEmit: `totalEmissiveRadiance+=mir+glowC*glowW*uNight*.72; if(vH>0.&&(abs(vB.z-7.)<.5||abs(vB.z-4.)<.5||abs(vB.z-11.5)<1.||abs(vB.z-14.)<.5||abs(vB.z-20.)<.5)) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.28)*uNight*1.5*exp(-vB.y*(vB.z<10.5?.28:vB.z<11.5?.13:.05))*(1.-glowW); if(abs(vB.z-23.)<.5||abs(vB.z-18.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,1.,1.02)*uNight*(vB.z>20.?1.05:.62); if(vH<-.5&&vH>-1.5&&(abs(vB.z-20.)<.5||(vB.z>23.5&&vB.z<33.5||vB.z>36.5))) totalEmissiveRadiance+=diffuseColor.rgb*uNight*vB.w*(vB.z>24.5?.45:1.); if(abs(vB.z-19.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uNight*.55; if(vH<-1.9) totalEmissiveRadiance+=vColor.rgb*uNight*(vH<-2.9?.25+1.7*step(.5,fract(uTime*.8+dot(vW,vec3(.11,.17,.13)))):1.4);`
  }, 'bld');
}

// crowns made of leaves: ragged at the rim, dark between, bright at the tips
const V3 = 'float v3(vec3 p){float i=floor(p.y),f=p.y-i;f=f*f*(3.-2.*f);return mix(vn(p.xz+i*37.3),vn(p.xz+(i+1.)*37.3),f);}\n';
// where the wind and its own habit push a tree's crown; the shadow does the same
const SWAY = `
uniform float uTime,uWind;
float seedOf(mat4 m){ return fract(m[3].x*.7+m[3].z*.3)*40.; }
vec3 sway(vec3 p,float P,float s){ vec3 d=vec3(0.); if(P>.5&&P<1.5||P>9.5&&P<11.5) d+=smoothstep(1.3,3.,p.y)*.30*vec3(sin(p.y*1.1+s*1.7),.7*sin(p.x*1.4+s*2.3),sin(p.z*1.2+s*3.1)); float w=min(p.y*p.y,70.)*.0016*uWind; d.xz+=w*vec2(sin(uTime*1.1+s),cos(uTime*.9+s*1.3)); if(P>9.5&&P<11.5) d+=.022*uWind*sin(uTime*3.1+s+p.yzx*4.); return d; }
`;
// aP: 0 bark, 1 the inside of a crown, 9 a cypress tip, 10 a spray of leaves, 11 of needles (aC = u, v, which), 13 a cypress, 14 a bush in bloom, 15 a street tree's bark, now and then limed white at the foot
// A twig shared by the different tree crowns and their shadows. One small filtered
// texture keeps the leaves from sparkling at a distance.
const twig = { value: null };
function makeTwig() {
  const can = document.createElement('canvas'); can.width = can.height = 256;
  const g = can.getContext('2d'); let id = 0; const roll = () => hi(32, id++, 83);
  function stem(x, y, u, v, w) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.strokeStyle = 'rgb(82,42,241)'; g.lineWidth = w; g.stroke();
  }
  function leaf(x, y, a) {
    const l = 16 + 17 * roll(), w = l * (.25 + roll() * .22), t = 88 + 103 * roll(), h = 45 + 143 * roll();
    g.save(); g.translate(x, y); g.rotate(a);
    for (const s of [-1, 1]) {
      g.fillStyle = 'rgb(' + Math.round(t + s * 26) + ',' + Math.round(h) + ',0)';
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .32, s * w, l * .68, s * w * .55, l, 0); g.closePath(); g.fill();
    }
    g.restore();
  }
  stem(125, 245, 131, 78, 3);
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4, r = 94 * Math.sqrt((i + 1) / 23), x = 132 - 6 * roll(), y = 114 + 82 * roll();
    const u = 128 + Math.cos(a) * r - x, v = 117 + Math.sin(a) * r - y, b = Math.atan2(v, u);
    stem(x, y, x + u, y + v, 1.6);
    for (let j = 0; j < 17; j++) {
      const k = .21 + j * .049; leaf(x + u * k, y + v * k, b + (j % 2 ? 1 : -1) * (.38 + roll() * 1.06));
    }
  }
  twig.value = new T.CanvasTexture(can); twig.value.premultiplyAlpha = true; twig.value.wrapS = twig.value.wrapT = T.RepeatWrapping;
}
const FOLIAGE = `
varying vec3 vT,vNo;uniform vec3 uSun;
uniform sampler2D uTwig;
vec3 foliage(){ if(!gl_FrontFacing&&(vP<8.5||vP>11.5)) discard; vec3 o=vO.xyz; float s=vO.w, fw=max(max(fwidth(o.x),fwidth(o.y)),fwidth(o.z)), day=1.-uNight; vec3 V=normalize(vW-cameraPosition);
  if(vP<.5||vP>14.5){ float b=vn(vec2((o.x+o.z)*17.+s,o.y*2.3))*.6+vn(vec2((o.x-o.z)*31.,o.y*6.))*.4; vec3 c=vC*(.55+.85*b); if(vP>14.5&&fract(s*3.7)<.26) c=mix(c,vec3(.72,.71,.66)*(.82+.25*b),step(o.y,1.12+.08*vn(vec2((o.x+o.z)*20.,s)))); return c; }
  if(vP>13.5){
    vec3 n=abs(vNo); vec2 uv=(n.y>.55?o.xz:n.x>n.z?o.zy:o.xy)+s;
    vec4 h=texture(uTwig,uv*1.19); float f=vn(uv*6.7);
    if(f*.57+h.a*.43<.24) discard;
    return bloom(vT,o+s+vec3(f*.075),vNo,fw)*mix(.38,1.13,smoothstep(.0,.67,o.y))*(.63+.36*h.r+.52*f);
  }
  float back=pow(max(dot(V,uSun),0.),3.)*day, rim=abs(dot(normalize(vNormal),mat3(viewMatrix)*V)); vec3 c;
  if(vP>12.5){
    float a=atan(o.z,o.x);
    vec2 uv=vec2(a*6.+s,o.y*1.6);
    float j=vn(uv), k=vn(uv*vec2(3.1,3.)+s);
    vec4 t=texture(uTwig,uv*.43+vec2(k,j)*.28);
    float f=j*.50+k*.42+.48*(t.r-.37*t.a);
    if(f<.61-rim*.82) discard;
    c=vC*vT*(.36+1.35*smoothstep(.22,.78,f));
  }
  else if(vP>8.5){
    float k=floor(vC.b*255.+.5), hue=fract(s*.37);
    vec4 t=texture(uTwig,vC.rg);
    if(t.a<mix(.40,.23,smoothstep(.025,.14,fw))) discard;
    vec3 blade=t.rgb/t.a;
    c=mix(vec3(.047,.104,.027),vec3(.154,.217,.062),hue*.42+blade.g*.45+fract(k*.39)*.13);
    if(vP>10.5) c*=vec3(.73,.81,1.09); else if(vP<9.5) c*=vec3(.67,.68,.95);
    c*=(.32+blade.r*1.2)*(.78+.43*fract(k*.776));
    c=mix(c,vec3(.089,.056,.031),smoothstep(.38,.94,blade.b));
    c*=vT*mix(.66,1.14,smoothstep(2.1,5.4,o.y)); back*=1.20;
  }
  else { vec3 p=o+vec3(s,0.,0.); float f1=1.-smoothstep(.05,.16,fw), l=v3(p*3.1),
  #ifdef LOW
    m=vn(p.xz*9.5+p.y*vec2(7.,-9.)),
  #else
    m=v3(p*9.5+7.),
  #endif
    e=l*.5+m*.5; if(rim<.70&&e<(.70-rim)*.98) discard; c=vC*(.61+.69*smoothstep(.21,.77,mix(l,e,f1))); c=mix(c,c*vec3(1.19,1.11,.83),smoothstep(.55,.8,m)*.6*f1);
  #ifndef LOW
    if(fw<.10){ vec3 n=abs(vNo); vec2 q=n.y>max(n.x,n.z)?p.xz:n.x>n.z?p.zy:p.xy; vec4 t=texture(uTwig,q*1.53); c*=.57+.34*t.a+1.16*t.r; }
  #endif
     }
  c*=.87+.17*smoothstep(1.7,4.5,o.y);
  return c*(1.+back*vec3(.85,.78,.20)); }
`;
// Each date palm carries old ochre fans below three tiers of green leaves.
const PALM = `
varying vec3 vT; uniform vec3 uSun;
vec3 palm(){
  vec3 o=vO.xyz;
  if(vP<.5){
    if(!gl_FrontFacing) discard;
    if(o.y>5.27&&abs(o.x)+abs(o.z)>.285) return vC*(.62+.72*vn(o.xy*26.+o.z*16.));
    float t=atan(o.z,o.x)*1.27324, h=o.y*3.05, fw=fwidth(h);
    vec2 q=abs(fract(vec2(t+h*.5,t-h*.5))-.5); float e=max(q.x,q.y);
    float bark=(.83+.29*(1.-smoothstep(.0,.38,e)))*(1.-.41*smoothstep(.36,.48,e));
    return vC*mix(.87,bark,1.-smoothstep(.15,.72,fw))*(.73+.46*vn(vec2(t*4.,h*1.21)))*mix(.53,1.,smoothstep(.0,.74,o.y));
  }
  float t=vC.r, w=abs(vC.g*2.-1.), age=vC.b, seed=fract(age*9.57+vO.w);
  float q=t*(age<.24?15.:24.)-w*(2.45-.72*t)+seed, d=abs(fract(q)-.5), fw=fwidth(q);
  float fine=1.-smoothstep(.33,1.11,fw), id=fract(floor(q)*.618+seed*2.8);
  float rib=1.-smoothstep(.022,.096+.044*(1.-t),w);
  if(w>.089&&((d>.474-(.08+.14*w)*fine&&w>.12)||w>.85+.27*id)) discard;
  vec3 c=mix(vec3(.064,.107,.044),vec3(.168,.228,.093),clamp((age-.21)*1.07,0.,1.));
  if(age<.24) c=vec3(.165,.122,.055);
  c*=.76+.22*seed+.14*w+fine*(.32*id-.29*smoothstep(.14,.42,d));
  c=mix(c,vec3(.31,.29,.118),rib*.57);
  float back=pow(max(0.,dot(normalize(vW-cameraPosition),uSun)),3.)*(1.-uNight);
  return c*vT*(.56+.51*smoothstep(.0,.65,t))*(1.+back*vec3(.62,.57,.12));
}
`;
// cars: the body is a smooth shell, everything on it is drawn here in metres, so it stays sharp at any size.  aP 1 body, 5 the part with the windows, 6 wheels, 7 plain glass
const CARF = `
vec3 carE=vec3(0.); float carL=0.;
// Street reflections follow the car past the very same buildings as the road puddles.
vec3 bodyView(vec3 R, float day, float blur) {
  vec3 road=vec3(.14,.13,.12)*(.14+day);
  if(R.y<-.16) return road;
  vec3 sky=skyc(vec3(R.x,max(.02,R.y),R.z));
  if(R.y<.96) {
    vec3 b=mirrorStreet(vW.xz,R,sky,blur);
    float y=smoothstep(-.018,.080,R.y);
#ifndef LOW
    // A broken skyline above the belt line, softer in paint than in the windows.
    vec2 d=normalize(R.xz+.0001), p=vW.xz+d*14.;
    float row=smoothstep(.075,.16,vn(p*.138)*.22+.065-R.y);
    float span=smoothstep(.1,.72,vn(p*.72+R.y*vec2(-8.,4.)));
    b=mix(b,vec3(.102,.096,.082)*(.4+span*1.3)*(day+.055),row*.66);
#endif
    sky=mix(vec3(.046,.041,.035)*(.12+day),b,y);
  }
  return mix(road,sky,smoothstep(-.16,-.017,R.y));
}
#ifndef LOW
float el(vec3 p,vec3 v,vec3 c,vec3 r){ vec3 q=(p-c)/r,w=v/r; float b=dot(q,w),k=dot(w,w),h=b*b-k*(dot(q,q)-1.); return h<0.?99.:(-b-sqrt(h))/k; }
void hit(inout float t,inout vec3 c,vec3 p,vec3 v,vec3 m,vec3 r,vec3 k){ float d=el(p,v,m,r); if(d>-.02&&d<t){ t=d; c=k*(.45+.65*clamp(((p+v*d-m)/r).y*.6+.4,0.,1.)); } }
void slab(inout float t,inout vec3 c,vec3 p,vec3 v,vec3 m,vec3 r,vec3 k){ vec3 i=1./(abs(v)+1e-4)*sign(v+1e-5),a=(m-p)*i,b=abs(i)*r,n=a-b,f=a+b; float d=max(max(n.x,n.y),n.z); if(d<min(min(f.x,f.y),f.z)&&d>-.02&&d<t){ t=d; vec3 q=(p+v*d-m)/r; c=k*(n.y>max(n.x,n.z)?1.15:.62+.22*q.y)*(1.-.35*smoothstep(.55,.95,max(abs(q.x)*step(.9,abs(q.z)),abs(q.y)*.6))); } }
// seats, a wheel to steer with and the people, seen through the glass
vec3 inside(vec3 o,vec3 v,vec3 sd){
  float sx=uK4.w*.56, yh=min(uK4.y-.23,uK4.x+.62), hz=uK3.w-.24, n=uK0.w>1.1&&uK7.z<.3?0.:floor((hz-uK3.z+.1)/.86), k=clamp(floor((hz-o.z)/.86+.5+v.z*-.35),0.,max(n,0.)), t=99.; vec3 c=vec3(.016,.016,.017);
  float f=(uK4.x-.12-o.y)/min(v.y,-1e-3); vec3 fp=o+v*f; if(v.y<0.) c=fp.z>hz+.42?vec3(.045,.044,.043):vec3(.020,.019,.018);
  vec3 seat=mix(vec3(.15,.125,.095),vec3(.065,.068,.074),step(.45,sd.x)); float dr=step(.0005,vB);
  for(float i=0.;i<2.;i++){ float K=k+(v.z<0.?i:-i); if(K<0.||K>n) continue; float z=hz-K*.86; for(float s=-1.;s<2.;s+=2.){ float x=s*sx, h=h21(vec2(K*3.+s,floor(sd.y*97.)));
    hit(t,c,o,v,vec3(x,yh-.41,z-.17),vec3(.23,.36,.089),seat); hit(t,c,o,v,vec3(x,yh-.015,z-.19),vec3(.125,.088,.064),seat);
    float some=K<.5?(s>0.?1.:step(.62,h)):step(uK7.z>.3?.45:.86,h); if(some*dr>.5){ vec3 sh=h<.3?vec3(.52,.52,.50):h<.55?vec3(.10,.17,.32):h<.8?vec3(.06,.065,.07):vec3(.20,.055,.05); if(K<.5&&s>0.) sh=sd.z<.4?vec3(.50,.51,.50):sd.z<.7?vec3(.12,.20,.34):vec3(.09,.09,.10);
      hit(t,c,o,v,vec3(x,yh-.229,z+.01),vec3(.221,.121,.124),sh); slab(t,c,o,v,vec3(x,yh-.47,z),vec3(.172,.25,.114),sh);
      hit(t,c,o,v,vec3(x,yh-.132,z+.01),vec3(.06,.095,.067),vec3(.24,.125,.078)); hit(t,c,o,v,vec3(x,yh-.035,z+.044),vec3(.084,.119,.098),vec3(.35,.197,.117)); hit(t,c,o,v,vec3(x,yh+.004,z+.009),vec3(.09,.098,.112),vec3(.022,.017,.014)); if(K<.5&&s>0.){ hit(t,c,o,v,vec3(x-.183,yh-.319,z+.21),vec3(.055,.064,.235),sh); hit(t,c,o,v,vec3(x+.183,yh-.319,z+.21),vec3(.055,.064,.235),sh); } } } }
  vec3 wn=vec3(0.,.42,-.907), wc=vec3(sx,yh-.36,hz+.46); float wt=dot(wc-o,wn)/dot(v,wn), wr=abs(length(o+v*wt-wc)-.175); if(wt>0.&&wt<t&&wr<.015) c=vec3(.020);
  return c; }
#endif
float carPanel(vec2 p,vec2 b,float r){vec2 u=abs(p)-b+r; return length(max(u,0.))+min(max(u.x,u.y),0.)-r;}
void car(inout vec3 c){
  vec3 o=vO, n=normalize(vN); float ax=abs(o.x), a=max(max(fwidth(o.x),fwidth(o.y)),fwidth(o.z))*.6+1e-4, day=1.-uNight, gl=0., sh=0.;
  vec3 N=normalize(normalize(vNormal)*mat3(viewMatrix)), V=normalize(vW-cameraPosition);
  if(vP>10.5){ // ribbed liner, shaded under the rails and along the tailgate
    float x=abs(fract(o.x*8.+.5)-.5), w=min(.83-ax,.97-abs(o.z+1.59));
    c*=(.42+.58*smoothstep(-.03,.23,w))*(.8+.58*li(abs(x-.26)*.125,.012,a)*smoothstep(.8,1.,n.y)); return;
  }
  if((vP>5.5&&vP<6.5)||vP>9.5){ // tyres, including the spare
    bool spare=vP>9.5;
    vec2 q=o.zy-vec2(uWh.x,uWh.w), q2=o.zy-vec2(uWh.y,uWh.w), q3=o.zy-vec2(uWh.z,uWh.w);
    if(dot(q2,q2)<dot(q,q)) q=q2; if(dot(q3,q3)<dot(q,q)) q=q3;
    if(spare) q=o.xy-vec2(0.,1.11);
    float r=spare?.35:uK0.z, d=length(q)/r, e=a/r, t=atan(q.y,q.x+1e-6), fine=1.-smoothstep(.025,.12,e);
    c=vec3(.016,.016,.017);
    if(abs(spare?n.z:n.x)>.48) {
      float K=uKg.w, rim=ar(d-.681,e), E=e*2.+.016;
      c*=.85+.43*li(abs(d-.84),.071,e)+.55*li(abs(d-.765),.011,e)+.55*li(abs(d-.929),.009,e);
      if(K>3.5){ float s1=max(li(abs(fract(t*1.5915+d*.9)-.5)*d*.63,.012,e),li(abs(fract(t*1.5915-d*.9)-.5)*d*.63,.012,e)), on=max(max(s1,ar(d-.17,e)),ar(.70-d,e)); if(on<.4) discard; c=mix(vec3(.40,.41,.43),c,ar(.78-d,e)); c=mix(c,vec3(.16,.16,.17),ar(d-.17,e)); }
      else if(rim>0.) {
        float gap=ar(abs(d-.365)-.18,e);
        vec3 rotor=mix(vec3(.012),vec3(.112,.108,.102)*(.7+.32*sin(t+.45)+fine*.14*sin(d*116.)),gap);
        float p=abs(fract(t*(K>2.5?.95493:K>1.5?1.59155:.795775)+.5)-.5);
        float span=K<.5?.11+.32*(d-.25):K>2.5?.225-.13*d:.16+.15*(.51-d);
        float sp=ar(p-span,E), edge=li(abs(p-span),.024,E);
        if(K<.5) sp*=1.-ar(p-(d-.28)*.29,E);
        if(K>.5&&K<1.5){ sp=1.-ar(length(vec2(fract(t*1.2732)-.5,(d-.50)*1.9))-.172,E*.58); rotor=vec3(.018); edge=0.; }
        sp=max(sp,max(ar(d-.204,e),ar(.612-d,e)));
        float bolt=ar(length(vec2(fract(t*(K>2.5?.95493:.795775)+.5)-.5,(d-.146)*4.))-.101,e*3.)*step(.09,d)*step(d,.206);
        vec3 al=vec3(.41,.435,.465)*(K>.5&&K<1.5?.74:1.)*(.82+.26*sin(t+1.6)+.31*smoothstep(.1,.65,d));
        al*=1.-fine*(.64*edge*step(.20,d)*step(d,.615)+.72*bolt+.64*li(abs(d-.601),.016,e)+.70*li(abs(d-.104),.012,e));
        al+=vec3(.34)*li(abs(d-.649),.013,e);
        c=mix(c,mix(rotor,al,sp),rim); sh=.51*rim*sp;
      }
    } else { float u=spare?o.z+2.48:o.x; c*=1.-.53*fine*max(step(.69,fract(t*14. + abs(u)*4.)),li(abs(fract(u*21.)-.5)*.048,.004,a)); }
  } else if(vP>8.5){ c*=.80+.30*vn(o.xz*3.)+.22*vn(o.xz*19.); } // a load of sand
  else if(vP>7.5){ float b=o.y/.19, L=abs(n.x)>.5?o.z:o.x; c*=(.74+.40*h21(vec2(floor(b),floor(L/1.08+.52)+n.x)))*(.80+.40*vn(vec2(L*2.,o.y*34.)))*(1.-.65*li(abs(fract(b)-.5)*.19-.087,.008,a)); } // boards
  else if(vP>6.5) { c=vec3(.067,.079,.095); gl=1.; }
  else if(vP>4.5){ // windows, pillars, roof
    float y0=uK4.x,y1=uK4.y,h=clamp((o.y-y0)/(y1-y0),0.,1.),hw=mix(uK4.z,uK4.w,h),zf=mix(uK3.y,uK3.w,h),zr=mix(uK3.x,uK3.z,h);
    float lw=length(vec2(uK3.y-uK3.w,y1-y0)), lr=length(vec2(uK3.z-uK3.x,y1-y0)), md=(uK3.z+uK3.w)*.5-o.z; // up along the glass, so that upright ones come out as clean as sloping ones
    float dW=max(max(ax-hw+.085,md),max(.07-h*lw,(h-1.)*lw+.03+.045*lw)), dR=max(max(ax-hw+.10,-md),max(.09+.42*step(.5,uK6.w)-h*lr,(h-1.)*lr+.05+.045*lr)), dS=max(max(max(y0+.045-o.y,o.y-y1+uK7.z),max(o.z-zf+.13,zr+.15-o.z)),hw-.07-ax);
    float d=min(dW,min(dR,dS)), pil=max(li(abs(o.z-uK1.y),.042,a),uK6.w>0.?li(abs(fract(o.z/uK6.w)-.5)*uK6.w,.04,a):li(abs(o.z-uK1.z),.03,a)*uK6.y); gl=ar(d,a)*(1.-pil*step(dS,min(dW,dR)));
    c=mix(c,vec3(.010,.013,.016),max(li(abs(d-.005),.017,a),ar(dS,a)*pil)); c=mix(c,vec3(.52,.53,.55),li(abs(o.y-y0-.024),.008,a)*step(dS,.05)*step(uK3.x+.25,o.z)*step(o.z,uK3.y-.25)*uK2.w); c*=1.-.40*li(abs(ax-uK4.w*.83),.009,a)*step(uK3.z,o.z)*step(o.z,uK3.w);
    float rf=max(ax-uK4.w*.62,abs(o.z-uK3.w+.42)-.24); if(uK6.x>.5&&h>.8){ gl=max(gl,ar(rf,a)); c=mix(c,vec3(.02),li(abs(rf),.012,a)); }
    vec3 in_=vec3(.012,.013,.014); if(dW<dR&&dW<dS){ in_=mix(in_,vec3(.052,.050,.047),smoothstep(.42,.50,1.-h)); vec2 s=vec2(ax-uK4.w*.52,(1.-h)*lw-.16); in_=mix(in_,vec3(.060,.056,.050),ar(length(max(abs(s)-vec2(.09,.03),0.))-.06,a+.01)*.8); } else if(dR<dS) in_=mix(in_,vec3(.045,.043,.040),smoothstep(.45,.6,1.-h)*.8);
    #ifndef LOW
    if(gl>.01&&a<.03){ vec3 k=inside(o,normalize(vE),fract(vC*vec3(7.13,17.7,29.3)+vC.brg*3.7)); k*=dW<dR&&dW<dS?.22:dR<dS||o.z<uK1.y?.11:.19; in_=mix(k,in_,smoothstep(.012,.03,a)); if(dW<dR&&dW<dS) in_=mix(in_,vec3(.012,.020,.030),smoothstep(.80,.92,h)*.8); else if(dR<dS) in_=mix(in_,in_*.5+vec3(.035,.018,.008),li(abs(fract(o.y/.042)-.5)*.042,.002,a)*.55); }
    #endif
    if(uK7.z>.3){ carE+=(in_*2.2+vec3(.040,.032,.020))*gl*uNight*step(.0005,vB); if(o.z>uK3.w-.05&&o.y>y1-.36&&ax<.95&&n.z>.3){ vec2 q=vec2(o.x,o.y-y1+.21), g=floor(q/.034), u=floor(g/vec2(6.,1.)); float on=step(abs(q.y),.095)*step(ax,.86)*step(mod(g.x,6.),4.5)*step(.42,h21(vec2(g.x,g.y)*1.7+3.)+.25*step(1.5,abs(g.y))), dt=1.-smoothstep(.25,.5,length(fract(q/.034)-.5)); float b=ar(max(ax-.95,abs(q.y)-.14),a); in_=mix(in_,vec3(.012),b); gl=max(gl,b*.6); carE+=vec3(1.,.42,.04)*on*mix(.55,dt,1.-smoothstep(.01,.03,a))*(.7+uNight*.5); } }
    float blade=0.;
    if(gl>.001){
      if(dW<min(dR,dS)){
        // Two blades sit on the curved glass, with their arms tucked below.
        float x=mod(o.x+.004,uK4.z*.816)-uK4.z*.408, y=h*lw;
        blade=max(li(abs(y-.138+x*.087),.011,a)*ar(abs(x)-uK4.z*.37,a),li(abs(y-.113-x*.145),.009,a)*ar(abs(x+.14)-.16,a));
        in_*=1.-.41*smoothstep(.68,.94,h);
        float rearView=ar(max(ax-.109,abs((1.-h)*lw-.175)-.034),a);
        in_=mix(in_,vec3(.012,.014,.016),rearView);
      } else if(dR<dS&&uK2.w>.5){
        float l=ar(max(ax-.214,abs((1.-h)*lr-.13)-.017),a);
        in_=mix(in_,vec3(.18,.006,.003),l); carE+=vec3(1.,.021,.007)*l*gl*(.055*uNight+2.1*vB);
        if(uK6.x>.5&&lr<.77) blade=li(abs(h*lr-.125+.082*o.x),.014,a)*ar(abs(o.x+.226)-.30,a);
      }
    }
    in_=min(in_,vec3(.061,.065,.076)); in_*=vec3(.65,.76,.82)*(.54+.46*smoothstep(.0,.05,-d));
    c=mix(c,mix(in_,vec3(.009),blade),gl); sh=(1.-gl)*(1.-.52*pil*ar(dS,a)); gl*=1.-.98*blade;
  } else if(vP>.5&&vP<1.5){ sh=1.; float w=uK0.w, r=uK0.z, bl=uK1.w, sl=uK2.x;
    float dw=min(length(o.zy-uK0.xz),length(o.zy-uK0.yz)), sz=step(w*.70,ax), sd=smoothstep(.5,.75,abs(n.x)), arch=ar(dw-r*1.13,a)*sz;
    if(uK4.y>0.){
      float edge=o.z-.041*pow(max(0.,1.-(o.y-sl)*2.1),2.);
      float dl=max(max(li(abs(edge-uK1.x),.0065,a),li(abs(edge-uK1.y),.0065,a)),li(abs(edge-uK1.z),.0065,a))*step(sl+.05,o.y)*step(o.y,bl), z0=min(uK1.x,uK1.z), z1=max(uK1.x,uK1.z); dl=max(dl,li(abs(o.y-sl-.05),.0065,a)*step(z0,edge)*step(edge,z1))*sd;
      dl=max(dl,li(abs(o.z-uK5.x+.50),.006,a)*sd*step(o.y,uK5.z+.06)); dl=max(dl,li(abs(o.z-uK5.y-.46),.006,a)*sd*step(o.y,uK5.w)); // bumpers
      // Bow the gap round the leading edge and let it follow the wings.
      float up=smoothstep(.48,.73,n.y), hx=w*.77-.079*smoothstep(uK3.y,uK5.x,o.z);
      float nose=max(0.,o.z-uK5.x+.90+.164*ax*ax);
      float hood=carPanel(vec2(ax,nose),vec2(hx,.80),.14);
      float boot=carPanel(vec2(ax,max(0.,uK5.y-o.z+.81-.066*ax*ax)),vec2(w*.70,.715),.044);
      float gap=min(abs(hood)+(1.-step(uK3.y,o.z)*uK2.y),abs(boot)+(1.-step(o.z,uK3.x)*step(.18,uK3.x-uK5.y)*uK2.z));
      dl=max(dl,up*li(gap,.0055,a));
      c*=1.-.84*dl; c*=1.+.19*li(abs(o.y-bl+.19),.017,a)*sd-.165*li(abs(o.y-bl+.236),.029,a)*sd;
      c*=1.-.22*li(abs(o.y-sl-.105),.033,a)*sd; sh*=1.-.83*dl;
      c=mix(c,vec3(.014),ar(abs(o.z-uK3.y-.015)-.034,a)*ar(ax-uK4.z+.045,a)*step(bl-.1,o.y)*uK2.w); // where the wipers lie
      float hd=min(abs(o.z-uK1.y-.15),abs(o.z-uK1.z-.15)), hh=o.y-bl+.115;
      c*=1.-.69*ar(length(vec2(hd*.48,hh+.008))-.045,a)*sd;
      c=mix(c,mix(vec3(.093),vec3(.49,.50,.52),smoothstep(-.006,.008,hh)),ar(max(hd-.079,abs(hh)-.014),a)*sd);
      c=mix(c,vec3(.022,.022,.023),ar(o.y-sl-uK6.z,a)); c=mix(c,vec3(.36,.30,.22),CARDIRT*smoothstep(sl+.34,sl,o.y)*(.6+.8*vn(vec2(o.z*2.+o.x,o.y*5.)))); if(uK2.w>.5){ c=mix(c,vec3(.75,.30,.03),ar(max(abs(o.z-uK1.x-.30)-.045,abs(o.y-bl+.20)-.013),a)*sd); if(o.x<0.) c*=1.-.6*li(abs(length(max(abs(vec2(o.z-uK0.x-r*.35,o.y-bl+.17))-.045,0.))-.035),.005,a)*sd; }
      if(uK7.w>1.5){ float b=ar(max(abs(o.y-.70)-.06,abs(o.z+.25)-.80),a)*sd; c=mix(c,mix(vec3(.03),vec3(.88,.88,.84),mod(floor(o.z/.08)+floor((o.y-.70)/.06),2.)),b); }
      float fz=uK5.x-o.z, rz=o.z-uK5.y; vec4 F=uKf, B=uKb;
      if(fz<.6){
        // Recessed grille, vanes and the lower intakes. Vans have square corners.
        float tall=step(2.5,uKg.w), small=step(1.5,uKg.w)*(1.-tall);
        float y=o.y-uKg.y, g=carPanel(vec2(o.x,y+.013),vec2(uKg.x+y*(.40-.63*small-.34*tall),uKg.z+.021),.032+.021*small);
        float gf=step(fz,.275), face=ar(g,a)*gf;
        float slat=fract((y+.08)/(.036+.022*tall)), bars=li(abs(slat-.65)*.04,.004+.003*tall,a);
        vec3 chrome=mix(vec3(.083,.09,.10),vec3(.54,.56,.575),smoothstep(.48,.8,slat));
        c=mix(c,mix(vec3(.008,.01,.013),chrome,bars*(.47+.36*tall)),face);
        c=mix(c,vec3(.28,.30,.32)*(.74+.45*smoothstep(-.01,.01,y)),li(abs(g),.009,a)*gf);
        c=mix(c,vec3(.016),li(abs(g-.012),.005,a)*gf); sh*=1.-.92*face;
        float ly=o.y-uK7.x, lo=carPanel(vec2(o.x,ly),vec2(w*(.532+.035*small)-ly*.58,.065+.018*small),.025);
        float vent=ar(lo,a)*gf;
        c=mix(c,vec3(.009)+vec3(.061)*li(abs(fract(ly*27.)-.5)*.037,.005,a),vent);
        c*=1.-.54*li(abs(lo-.01),.007,a)*gf; sh*=1.-.9*vent;
        if(uK2.y>.5){
          vec2 fp=vec2(ax-w*.739,ly-.007);
          float fog=carPanel(vec2(fp.x-fp.y*.52,fp.y),vec2(.112,.064),.026);
          float fogLamp=length(fp), slot=step(fz,.42)*ar(fog,a);
          c=mix(c,vec3(.013,.016,.018),slot); c=mix(c,vec3(.295,.32,.36),ar(fogLamp-.03,a)*slot);
          c=mix(c,vec3(.64,.66,.69),li(abs(fogLamp-.031),.005,a)*slot);
          sh*=1.-.64*slot; carE+=vec3(.95,.95,.85)*ar(fogLamp-.024,a)*slot*uNight*1.6;
        }
        float u=(ax-F.x)/(F.y-F.x), h=o.y-uK5.z-(ax-F.x)*(.127-.057*tall)-fz*.05;
        float l=max(max(F.x-ax-h*.21,ax-F.y),max(abs(h)-F.z*(1.+.24*u)-.002,fz-F.w+h*.32));
        float m=ar(l,a), am=smoothstep(F.w-.087,F.w-.04,fz);
        vec2 p=vec2(ax-mix(F.x,F.y,.25),h-.008);
        float k=min(length(p),length(p-vec2((F.y-F.x)*.30,-.006))+.005), r=min(.046,F.z*.715);
        vec3 lens=mix(vec3(.014,.021,.032),vec3(.166,.19,.21),smoothstep(-.03,.06,h));
        lens=mix(lens,vec3(.76,.79,.80),li(abs(k-r),.006,a));
        lens=mix(lens,vec3(.037,.069,.096)+vec3(.25,.31,.34)*smoothstep(.0,r,k),ar(k-r+.009,a));
        lens+=vec3(.89,.91,1.)*li(abs(k-.015),.006,a)*smoothstep(-.004,.014,h);
        lens=mix(lens,vec3(.78,.29,.036),am*.87);
        float led=li(abs(l+.014),.0065,a)*(1.-am)*(1.-smoothstep(-.019,.015,h+.009*u));
        lens=mix(lens,vec3(.76,.88,.99),led);
        c=mix(c,vec3(.012),li(abs(l),.008,a)); c=mix(c,lens,m);
        carE+=m*vec3(.90,.965,1.)*(led*(.53+1.65*uNight)+(1.-am)*uNight*(.097+3.55*ar(k-r,a)+.51*exp(-k*18.)));
        sh*=1.-m*.48;
      }
      if(rz<.6){
        // The tailgate seam and licence recess continue round the rear corners.
        float y=o.y-uK7.y, w1=uK2.z>.5?w*.694:w*.78;
        float seam=carPanel(vec2(o.x,max(0.,-y+.25)),vec2(w1-.123*(o.y-bl),.343),.05);
        c*=1.-.68*li(abs(seam),.006,a)*step(rz,.30)*step(o.y,bl);
        float frame=carPanel(vec2(o.x,y-.002),vec2(.317+y*.285,.096),.039);
        c*=1.-.43*ar(frame,a)*step(rz,.21);
        c*=1.+.29*li(abs(frame-.004),.01,a)*step(.023,y)*step(rz,.21);
        if(uK2.z<.5&&uK2.y>.5){ // pickup
          float grip=carPanel(vec2(o.x,o.y-.955),vec2(.127,.043),.018);
          c=mix(c,vec3(.012),ar(grip,a)); c=mix(c,vec3(.17),ar(grip+.017,a)*step(.959,o.y));
          c*=1.-.20*li(abs(o.y-.854),.034,a)*step(ax,w1);
        }
        float dx=(ax-B.x)/(B.y-B.x), ly=o.y-uK5.w-min(.026,rz*.15)*smoothstep(.2,.9,dx);
        float l=max(max(B.x-ax-ly*.23,ax-B.y),max(abs(ly)-B.z*(.92+.23*dx),rz-B.w+ly*.18));
        float bar=uK7.w>.5&&uK7.w<1.5?ar(max(ax-B.x,abs(ly-B.z*.41)-.023),a):0.;
        float m=ar(l,a), insideL=ar(l+.023,a);
        float prism=li(abs(fract((ax+rz)*38.)-.5)*.026,.005,a);
        float rev=ar(max(abs(ax-B.x-.069)-.047,abs(ly+B.z*.39)-min(.028,B.z*.28)),a);
        float led=li(abs(l+.020),.009,a)*smoothstep(.04,.18,dx)+.87*li(abs(ly-B.z*.41),.008,a)*insideL;
        vec3 lc=mix(vec3(.046,.002,.004),vec3(.31,.004,.009),insideL*(.79+.19*prism));
        lc=mix(lc,vec3(.90,.033,.021),min(led,1.)); lc=mix(lc,vec3(.50,.51,.52)*(.72+prism*.4),rev);
        lc+=vec3(.18,.061,.051)*li(abs(ly-B.z*.74),.004,a);
        c=mix(c,vec3(.027,.012,.015),bar); c=mix(c,vec3(.33,.003,.006),bar*li(abs(ly-B.z*.41),.008,a));
        c=mix(c,vec3(.009),li(abs(l),.009,a)); c=mix(c,lc,m);
        carE+=vec3(1.,.021,.008)*(bar*(.016+.26*uNight)+m*(1.-rev)*(.038+led*(.19+uNight*1.45)+insideL*(.10*uNight+vB*2.35)));
        sh*=1.-.63*m;
        float lip=o.y-sl-.116, trim=ar(lip-.061-.019*smoothstep(.35,.71,ax),a)*(1.-smoothstep(.10,.34,rz));
        c=mix(c,vec3(.018,.020,.022)*(.8+.29*step(.7,fract(ax/.109))),trim); sh*=1.-.89*trim;
        c=mix(c,vec3(.39,.012,.009),ar(max(abs(ax-w*.728)-.081,abs(lip-.065)-.014),a)*uK2.y);
      }
      if((fz<.45||rz<.3)&&abs(n.z)>.3){
        // Generic embossed markings. No real registrations.
        float y=o.y-(fz<.6?uK7.x:uK7.y), plate=carPanel(vec2(o.x,y),vec2(.251,.057),.012);
        float X=fz<.6?-o.x:o.x, side=step(.211,X), x=X+.022, cell=floor(x/.051+.5), d=abs(x-cell*.051);
        float digit=li(abs(max(d-.014,abs(y)-.031)),.005,a)*step(abs(cell),3.5)*step(.4,abs(cell));
        digit*=1.-step(2.5,abs(cell))*step(.00001,-sign(cell)*y*(x-cell*.051));
        digit=max(digit,li(abs(y),.005,a)*step(d,.015)*step(1.5,abs(cell)));
        digit=max(digit,ar(length(vec2(abs(x)-.206,y-.024))-.005,a));
        vec3 ink=mix(vec3(.73,.73,.67),vec3(.037,.041,.042),digit);
        ink=mix(ink,vec3(.015,.068,.18),side); c=mix(c,vec3(.01),ar(plate-.014,a)); c=mix(c,ink,ar(plate,a));
        carE+=ink*ar(plate,a)*uNight*(rz<.3?.24:.047); sh*=1.-ar(plate,a);
      }
    }
    c*=1.+.25*li(abs(dw-r*1.22),.024,a)*sz;
    float flare=li(abs(dw-r*1.15),.013+min(.032,uK6.z*.7),a)*sz; c=mix(c,vec3(.019,.018,.018),flare*(uK6.z>0.?.92:.36)); sh*=1.-.82*flare; if(arch>.5) discard; // an open arch, the wheel stands in it
    c=mix(c,vec3(.007),arch); c=mix(c,vec3(.010),smoothstep(-.35,-.7,n.y)); sh*=1.-arch;
  }
  // Only the cars with a driver light their lamps. Parked lenses still reflect the street.
  carE*=step(.0005,vB);
  if(gl+sh<=0.) return;
  carL=gl; vec3 R=reflect(V,N);
  float f=pow(1.-clamp(dot(-V,N),0.,1.),4.), su=pow(max(0.,dot(R,uSun)),430.)*day*(1.-uWx.w);
  // Use the same moving sky and street for the clear coat and the glass.
#ifdef STANDARD
  float coat=clamp((.26-roughness)*6.,0.,1.);
  vec3 paint=mix(vec3(.044+.021*coat),c*.78,pow(metalness,1.4));
  paint=mix(paint,vec3(.61),f);
  carE+=c*(.021+.14*day)*(.90-.43*max(0.,N.y))*(1.+metalness*.73);
#else
  vec3 paint=vec3(.054+.46*f);
#endif
  vec3 rf=bodyView(R,day,mix(1.05,.17,gl));
  float k=streetFade(vW.xz);
  if(k>0.&&uNight>.01){
    vec3 lit=bounce(street(vW.xz,.80))*k;
    carE+=lit*(c+.038)*(.087+.207*max(N.y,0.));
    carE+=lit*pow(max(0.,R.y),5.)*.195*(gl+.36*sh);
  }
  c*=1.-.15*sh*(1.-.36*smoothstep(-.12,.56,N.y));
#ifndef LOW
  if(uWx.x>.16&&a<.014&&N.y>.1){
    vec2 p=(o.xz+o.y*vec2(.3,1.))*72.;
    float seed=h21(floor(p)), bead=length(fract(p)-.5);
    carE+=vec3(.16,.18,.20)*li(abs(bead-.22),.059,a*63.)*step(.78,seed)*uWx.x*(1.-smoothstep(.002,.014,a))*(.42+day);
  }
#endif
  carE+=rf*(gl*(vP>6.5?.69:.155+.68*f)+sh*paint)+vec3(1.,.95,.86)*su*(gl*2.4+sh*CARSUN);
}
`;
// what the small things of the street are made of.  aP: 10 carpet (aC = u, v, which), 11 sun panel (u, v), 12 leaves, 13 cloth, 14 wood, 15 heaped fruit, 16 louvres, 17 a mesh dish, 18 a bush in bloom
const DECO = `
vec3 decoE=vec3(0.);
vec3 raised(vec3 c,vec2 q,vec2 h,float a){ vec2 z=abs(q)-h; float d=max(z.x,z.y), up=z.y>z.x?sign(q.y):-sign(q.x)*.6; c*=1.+.07*sA(d,a); return c*(1.+.42*up*sL(abs(d),.020,a)); } // a panel that stands out
// b: the colour in the low three bits, then what it is: 0 metal gate, 1 iron scrolls before glass, 2 carved wood, 3 ribbed gate, 4 a balcony's door, 5 iron railing, 6 stone balusters, 7 a fan; 64 someone is home
vec3 joinery(vec2 uv,int b,float hw,vec3 v,vec3 N){
  int t=(b>>3)&7, ci=b&7; float H=t<4?2.6:t<5?3.:t<7?1.:.56, home=step(63.5,float(b))*uNight, day=1.-uNight; vec2 p=vec2((uv.x-.5)*2.*hw,uv.y*H); float a=(fwidth(p.x)+fwidth(p.y))*.5+1e-4, x=abs(p.x), y=p.y, n=vn(p*3.+hw*9.);
  vec3 K=ci<1?vec3(.055,.165,.155):ci<2?vec3(.145,.055,.020):ci<3?vec3(.60,.58,.53):ci<4?vec3(.030,.105,.045):ci<5?vec3(.20,.022,.026):ci<6?vec3(.060,.072,.085):ci<7?vec3(.36,.235,.085):vec3(.028,.030,.034), G=ci==2||ci==6?vec3(.20,.13,.05):vec3(.66,.44,.13), c;
  if(t==5){ float e=a<.022?.115:a<.05?.23:.46, w=max(.011,a*.55), m=step(.93,y)+step(abs(y-.10),.018+a*.3); m+=step(abs(fract(p.x/e)-.5)*e,w); if(a<.05){ vec2 g=vec2((fract(p.x/.46)-.5)*.46,y-.52); m+=step(abs(length(g)-.17),w)+step(abs(length(g)-.075),w); } m+=step(hw-x,.03); if(m<.5) discard; return K*.55*(y>.93?1.5:1.)*(.85+.3*n); }
  if(t==6){ float e=.25, z=abs(fract(p.x/e)-.5)*e, q=(y-.12)/.72, w=.030+.050*smoothstep(0.,.25,q)*smoothstep(.75,.30,q)+.025*smoothstep(.86,.98,q); float m=step(.84,y)+step(y,.12)+step(z,w)+step(hw-x,.10); if(m<.5) discard; vec3 s=vec3(.66,.60,.49); return s*(.86+.2*n)*(y>.84||y<.12||hw-x<.10?1.:1.08-5.*z)*(1.-.35*sL(abs(y-.84),.02,a)); }
  if(t==7){ c=vec3(.62,.61,.57)*(.9+.16*n); vec2 q=p-vec2(-hw*.27,.28); float r=length(q), an=atan(q.y,q.x), f=1.-smoothstep(.02,.08,a); c=mix(c,vec3(.035,.038,.042)*(1.+1.4*f*step(.55,fract(an*.7958+r*1.6))),sA(r-.215,a)); c=mix(c,vec3(.40),f*sA(r-.215,a)*max(sL(abs(fract(r/.045)-.5)*.045,.005,a),sL(abs(fract(an*1.9099)-.5)*r*.52,.005,a))); c=mix(c,vec3(.40),sL(abs(r-.225),.012,a)+sA(r-.04,a)); float sv=step(hw*.52,p.x)*sA(hw-.05-p.x>0.?0.:1.,a); c*=1.-.45*f*sv*step(.5,fract(y/.06))*step(.08,y)*step(y,.48); c=mix(c,vec3(.10,.25,.50),sA(max(abs(p.x-hw*.76)-.05,abs(y-.50)-.015),a)*f); return c*(1.-.45*sA(min(hw-x,min(y,H-y))-.012,a)); }
  if(t==4){ vec3 st=vec3(.63,.57,.46)*(.90+.16*n), fr=ci<3?vec3(.72,.71,.67):ci<5?vec3(.17,.09,.045):vec3(.10,.105,.115); float w=hw-.17, h=H-.20; c=st*(1.-.30*sL(abs(max(x-w,y-h)-.02),.025,a)); float in1=sA(max(x-w,y-h),a); vec2 q=p+vec2(dot(v,vec3(N.z,0.,-N.x)),v.y)/max(.25,-dot(v,N))*.10; float cu=fract(hw*37.3+float(ci)*.37), cv=sA(w*(1.-.75*cu)-abs(q.x),a); vec3 cl=mix(vec3(.62,.57,.48),vec3(.38,.16,.13),step(.7,fract(cu*7.)))*(.66+.34*abs(sin(q.x*24.))); vec3 gl=mix(mix(vec3(.022,.026,.030),vec3(.075,.068,.058),smoothstep(h,0.,y)),cl*.42,cv);
    float m=max(sL(x,.045,a),max(sA(w-x-.075,a),max(sA(h-y-.075,a),sA(y-.10,a)))); m=max(m,sL(abs(y-2.18),.03,a)); m=max(m,step(y,.52)*sA(.50-y+.02,a)*0.); float bd=smoothstep(.16,.10,abs(fract((q.x*.8+q.y*.5)*.42+cu*3.)-.5)); gl+=uSkyA*day*(.10+.11*bd)*(1.-.5*cv); c=mix(c,mix(gl,fr,m),in1); decoE=mix(vec3(1.,.72,.40),cl*1.6,cv*.7)*home*in1*(1.-m)*.62*(.55+.45*smoothstep(0.,h,y)); c=mix(c,vec3(.55,.50,.40),sL(max(abs(x-.085),abs(y-1.08)-.09),.014,a)); return c*(1.-.35*sA(y-.02,a)); }
  c=K*(.86+.26*n); float dx=x-hw*.5; vec3 day3=uSkyA*day;
  if(t==0){ c=raised(c,vec2(dx,y-.66),vec2(hw*.5-.16,.42),a); c=raised(c,vec2(dx,y-1.80),vec2(hw*.5-.16,.58),a); c=raised(c,vec2(dx,y-1.80),vec2(hw*.5-.27,.47),a); float d=abs(dx)*1.5+abs(y-1.80); c=mix(c,G,sL(abs(d-.40),.020,a)+sL(abs(d-.30),.010,a)); vec2 q=vec2(dx,y-1.80); float r=length(q), an=atan(q.y,q.x); c=mix(c,G*(.8+.5*step(0.,sin(an*8.))),sA(r-.13,a)); c=mix(c,G*.5,sA(r-.045,a)); c=mix(c,G,sL(abs(abs(dx)*1.7+abs(y-.66)-.34),.014,a)+sA(length(vec2(dx,y-.66))-.05,a)); for(int i=0;i<2;i++){ vec2 k=vec2(abs(dx)-(hw*.5-.24),abs(y-1.80)-.44); c=mix(c,G,sA(length(k)-.035,a)*.5); } }
  else if(t==1){ c=raised(c,vec2(dx,y-.60),vec2(hw*.5-.13,.40),a); c=mix(c,G,sL(abs(abs(dx)*1.6+abs(y-.60)-.32),.014,a)); float in1=sA(max(abs(dx)-hw*.5+.13,abs(y-1.76)-.62),a); vec3 gl=vec3(.13,.15,.15)*(.8+.5*vn(p*26.))+day3*.16*(.6+.8*smoothstep(1.2,2.3,y)); vec2 g=(fract(vec2(dx,y-1.14)/.31)-.5)*.31; float r=length(g), s=sL(abs(r-.115),.011,a)+sL(abs(length(g-vec2(.0,.05))-.05),.009,a)+sL(abs(abs(g.x)-.155),.012,a)+sL(abs(abs(g.y)-.155),.010,a); s=min(1.,s); c=mix(c,mix(gl,mix(K*.7,G,.55*step(r,.11)),s),in1); decoE=vec3(1.,.72,.40)*home*in1*(1.-s)*.40; }
  else if(t==2){ vec3 w=ci==2||ci==0||ci==3?vec3(.22,.105,.042):mix(K,vec3(.20,.09,.035),.75); c=w*(.70+.55*vn(vec2(p.x*34.,y*1.7+n)))*(.9+.2*n); float dr=hw*.56, s=sA(dr-x+.05,a); vec2 q=vec2(x-dr*.5,y); for(int i=0;i<3;i++){ float Y=.40+.72*float(i); c=mix(c,raised(c,vec2(q.x,y-Y),vec2(dr*.5-.10,.27),a),1.-s); c=mix(c,raised(c,vec2(q.x,y-Y),vec2(dr*.5-.18,.18),a),1.-s); } float g1=sA(max(max(dr+.12-x,x-hw+.10),max(.75-y,y-2.42)),a), tr=0.; c=mix(c,raised(c,vec2(x-(hw+dr)*.5,y-.40),vec2((hw-dr)*.5-.10,.24),a),s); float ld=max(sL(abs(fract((x+y)/.24)-.5)*.17,.008,a),sL(abs(fract((x-y)/.24)-.5)*.17,.008,a)); vec3 gl=mix(vec3(.10,.10,.09)+day3*.12,vec3(.42,.27,.09),ld); c=mix(c,gl,g1); decoE=vec3(1.,.68,.34)*home*g1*(1.-ld)*.55; c*=1.-.55*sL(abs(x-dr-.03),.018,a); }
  else { float f=1.-smoothstep(.02,.06,a); c*=1.+f*(.30*sin(p.x/.105*6.283)); for(int i=0;i<3;i++) c=mix(c,K*1.25,sL(abs(y-.16-1.12*float(i)),.05,a)); float wk=max(abs(p.x-hw*.45)-.44,abs(y-1.08)-.96); c*=1.-.6*sL(abs(wk),.012,a); c=mix(c,G,sA(length(vec2(p.x-hw*.45+.33,y-1.1))-.04,a)); }
  if(t<3){ c*=1.-.75*sL(x,.010,a); c=mix(c,G,sL(max(abs(x-.10),abs(y-1.18)-.16),.018,a)); }
  c*=1.-.5*sA(min(hw-x,H-y)-.045,a); c=mix(c,vec3(.24,.20,.15),.45*smoothstep(.45,.0,y)*vn(p*vec2(5.,2.))); decoE+=c*vec3(1.,.76,.48)*uNight*(.10+.62*smoothstep(0.,2.6,y)*(1.-.45*x/hw)); return c*(1.-.4*sA(y-.03,a)); }
vec3 deco(vec3 c,float P){ vec3 n=normalize(vNormal); if(P>18.5){ vec3 N=n*mat3(viewMatrix), v=normalize(vW-cameraPosition); int b=int(c.b*255.+.5); // 19 a shop front, 20 a stand full of goods, 21 a gate, a balcony's door or railing, a cooler's fan
    if(P<19.5){ vec2 p=vec2((c.r-.5)*5.2,c.g*3.); float a=(fwidth(p.x)+fwidth(p.y))*.5+1e-4; vec3 k=shop(p,vB,b&31,float(b>>5)*.131+.07,step(7.,float(b>>5)),vec3(dot(v,vec3(N.z,0.,-N.x)),v.y,-dot(v,N)),a); decoE=shopE; return k; }
    if(P>20.5) return joinery(c.rg,b,vB,v,N); vec2 p=c.rg*2.55; float a=(fwidth(p.x)+fwidth(p.y))*.5+1e-4; vec3 k=wares(p,b,.23,a); decoE=b==32?k*vec3(.9,1.,1.08)*mix(.35,.9,uNight):k*vec3(1.,.82,.6)*uNight*.5; return k; } vec2 q=vW.xz; float a=fwidth(q.x)+fwidth(q.y)+fwidth(vW.y), fd=1.-smoothstep(.02,.14,a), day=1.-uNight;
  if(P<10.5){ vec2 u=vec2(c.r,c.g*1.36); float s=floor(c.b*4.99+.01), w=fwidth(u.x)+fwidth(u.y)+1e-4, f1=1.-smoothstep(.02,.09,w), e=min(min(u.x,1.-u.x),min(u.y,1.36-u.y)); vec3 A=s<.5?vec3(.30,.018,.028):s<1.5?vec3(.40,.055,.022):s<2.5?vec3(.020,.055,.17):s<3.5?vec3(.17,.018,.065):vec3(.46,.20,.04), B=s==2.?vec3(.42,.05,.03):vec3(.03,.05,.13), I=vec3(.66,.52,.32);
    #define ST(x) smoothstep(-w,w,x)
    vec3 k=A; float rp=abs(fract((abs(u.x-.5)>abs(u.y-.68)-.18?u.y:u.x)*9.)-.5); k=mix(k,I,ST(e-.035)*(1.-ST(e-.050))); k=mix(k,B,ST(e-.050)); k=mix(k,I,ST(.030-abs(e-.105)-abs(rp-.0)*.09)*ST(e-.05)); k=mix(k,I,ST(e-.155)); k=mix(k,A*1.15,ST(e-.170)); // borders
    vec2 m=abs(u-vec2(.5,.68)); float d=m.x*1.25+m.y*.80, st=floor(m.y*26.)/26.; d=m.x*1.25+st*.80; float in1=ST(e-.17); vec2 g=abs(fract(u*vec2(9.,9.))-.5); k=mix(k,mix(I,B,step(.5,fract(floor(u.x*9.)*.5+floor(u.y*9.)*.5))),in1*ST(.17-g.x-g.y)*f1*.85); // small flowers
    k=mix(k,I,in1*ST(.345-d)); k=mix(k,B,in1*ST(.325-d)); k=mix(k,A*1.4,in1*ST(.235-d)); k=mix(k,I,in1*ST(.12-d)); k=mix(k,B,in1*ST(.075-d)); if(u.y<.03||u.y>1.33) k=mix(vec3(.62,.56,.44),k*.6,step(.5,fract(u.x*46.))*f1*.8); // steps and a fringe
    return k*(.84+.30*vn(u*7.+s*9.))*(1.+(vn(u*70.)-.5)*.35*f1); }
  if(P<11.5){ vec2 g=abs(fract(c.rg*vec2(6.,9.))-.5); vec3 k=mix(vec3(.012,.026,.075),vec3(.03,.065,.16),vn(floor(c.rg*vec2(6.,9.))+3.)); vec2 w=fwidth(c.rg)*vec2(6.,9.); k=mix(k,vec3(.30,.34,.38),max(smoothstep(.47-w.x,.5,g.x),smoothstep(.47-w.y,.5,g.y))*.7*(1.-smoothstep(.2,.6,w.x+w.y))); float e=min(min(c.r,1.-c.r),min(c.g,1.-c.g)); k=mix(vec3(.55,.56,.57),k,smoothstep(.018,.03,e)); vec3 v=normalize(vW-uCam); return k+day*vec3(.16,.22,.30)*(.35+.65*smoothstep(.35,.75,vn(q*.7+v.xz*3.))); }
  if(P<12.5){ vec2 b=vec2(q.x+vW.y*.8,q.y-vW.y*.7); float l=vn(b*7.)*.5+vn(b*17.+3.)*.5, r=abs(dot(n,normalize(vViewPosition))); if(r<.55&&l<(.55-r)*1.0) discard; return c*mix(.92,.42+1.18*smoothstep(.22,.78,l),fd)*(.72+.42*clamp(viewMatrix[1].y*n.y+viewMatrix[1].z*n.z,0.,1.)); }
  if(P<13.5){ float t=dot(q,vec2(.8,.6)); return c*(1.+fd*(.13*sin(t*15.+sin(vW.y*5.+q.x*3.)*1.4)+.07*sin(t*41.+vW.y*13.)))*(.92+.16*vn(q*2.3)); }
  if(P<14.5){ float s=abs(n.y)>2.?0.:1.; vec2 b=vec2(dot(q,vec2(.71,.70))*2.1,vW.y*17.+dot(q,vec2(-.7,.71))*13.); return c*(.80+.42*vn(b))*(1.-.28*fd*smoothstep(.10,.03,abs(fract(b.y*.42)-.5))); }
  if(P<15.5){ vec2 b=q/.115+vec2(vW.y*3.,0.); vec2 i=floor(b), f=fract(b)-.5; float h=h21(i), d=length(f-(vec2(h,fract(h*7.3))-.5)*.2); float g=1.-smoothstep(.3,.9,a/.115); return mix(c*.86,c*(.78+.5*h)*(1.30-2.6*d*d)*(1.-.62*smoothstep(.36,.52,d))+vec3(.18)*smoothstep(.16,.03,length(f-vec2(-.13,.12)))*day,g); }
  if(P<16.5) return c*(1.-.45*fd*step(.5,fract(vW.y*17.)));
  if(P>17.5) return bloom(c,vW,normalize(vNormal)*mat3(viewMatrix),a*.6);
  float r=vn(q*3.)*.3; vec2 m=abs(fract(vec2(dot(q,vec2(.7,.7))+vW.y,dot(q,vec2(-.7,.7))-vW.y)*13.)-.5); return c*(.80+.2*r)*(1.-.30*fd*smoothstep(.36,.5,max(m.x,m.y))); }
`;
// The instance colour already tells us the phase. Light only its round lens.
const SIGNAL = `
if(aP>60.5&&aP<63.5){
  float phase=instanceColor.g<.3?61.:instanceColor.r>.5?62.:63.;
  bool on=abs(aP-phase)<.5; vP=on?3.:0.; vB=on?.072:0.;
  vC=on?vC*.96:vec3(.012,.016,.021)+vC*.029;
}`;
// vehicles, trees, posts: per-instance paint applied where aP = 1, glow where aP = 2 (head) / 3 (tail)
export function propMat(o = {}) {
  const { cut, lit, leaf, car, snow = .94, ...rest } = o, own = leaf || car, deco = cut && !own; const Mt = rest.std ? T.MeshStandardMaterial : T.MeshLambertMaterial; delete rest.std;
  if (leaf === 1 && !twig.value) makeTwig();
  const m = new Mt({ color: 0xffffff, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, car || {}); if (leaf === 1) s.uniforms.uTwig = twig; s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', AIR);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute float iB;varying vec3 vC;varying float vP,vB;varying vec3 vW;'+(leaf ? 'varying vec4 vO;varying vec3 vT,vNo;' + SWAY : car ? 'varying vec3 vO,vN,vE;' : ''))
      .replace('#include <color_vertex>', `float aP=floor(aC.w*255.+.5);vC=aC.rgb;vP=aP;vB=iB;${leaf ? 'vO=vec4(position,seedOf(instanceMatrix));vNo=normal;vT=vec3(1.);' : car ? 'vO=position;vN=normal;{mat4 Q=modelMatrix;\n#ifdef USE_INSTANCING\nQ=Q*instanceMatrix;\n#endif\nvE=position-(cameraPosition-Q[3].xyz)*mat3(Q);}' : ''}\n#ifdef USE_INSTANCING_COLOR\nif(aP>.5&&aP<1.5||aP>4.5&&aP<5.5) vC=aC.rgb*instanceColor.rgb;${leaf ? 'vT=instanceColor.rgb;' : car || deco ? '' : SIGNAL}\n#endif`)
      .replace('#include <begin_vertex>', leaf ? '#include <begin_vertex>\ntransformed+=sway(position,vP,vO.w);' : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vP,vB;varying vec3 vW;uniform float uTime,uNight,uCut;uniform vec3 uCar,uCam;'+(deco?'uniform vec3 uSkyA;':'')+NOISE+(leaf ? 'varying vec4 vO;\n' + V3 : car ? 'varying vec3 vO,vN;uniform vec3 uSun,uSkyA,uSkyB,uGlow;uniform vec4 uK0,uK1,uK2,uK3,uK4,uK5,uK6,uK7,uKf,uKb,uKg,uWh;varying vec3 vE;\n' + SKY.slice(0, SKY.indexOf('vec3 water(')) : ''))
      .replace('void main() {', (car ? 'float ar(float d,float a){return 1.-smoothstep(-a,a,d);}\nfloat li(float d,float w,float a){return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4));}\n' + CARF.replace('CARDIRT', rest.metalness === undefined ? '.26' : '.10').replace('CARSUN', rest.metalness === undefined ? '2.6' : '.0') : deco ? BLOOM + SHOP + DECO : leaf === 1 ? BLOOM + FOLIAGE : leaf === 2 ? PALM : '') + 'void main() {')
      .replace('#include <color_fragment>', `${cut ? (leaf ? TREE_CUT : CUT) : ''}diffuseColor.rgb*=${deco ? '(vP>9.5?deco(vC,vP):vC)' : leaf === 1 ? 'foliage()' : leaf === 2 ? 'palm()' : 'vC'};${car ? 'car(diffuseColor.rgb);' : ''}if(vP<1.5${car ? '||vP>4.5&&vP<5.5' : leaf ? '||vP>8.5' : deco ? '||vP>9.5' : ''}) diffuseColor.rgb=white(diffuseColor.rgb,vW,dot(normalize(vNormal),viewMatrix[1].xyz),${snow.toFixed(2)});diffuseColor.rgb*=cloud(vW.xz);`)
      .replace('#include <emissivemap_fragment>', `${car ? 'totalEmissiveRadiance+=carE;' : leaf === 1 ? 'if(vP>.5 && vP<14.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.102,.123,.072)*(1.-uNight);' : deco ? 'totalEmissiveRadiance+=decoE;if(vB>0.&&vP<18.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uNight*vB;' : ''}if(vP>1.5${car ? '&&vP<3.5&&vB>.0005' : leaf ? '&&vP<8.5' : deco ? '&&vP<9.5' : ''}) totalEmissiveRadiance+=vC*(vP>2.5?.3+uNight*1.1+vB*2.6:${lit ? '.12+uNight*2.2);else totalEmissiveRadiance+=diffuseColor.rgb*uNight*.55;' : '.12+uNight*2.2);'}`);
  };
  if (leaf) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;float faceDirection=1.;'); }; } // a leaf is as bright from below
  if (car && rest.metalness !== undefined) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.07,carL);metalnessFactor*=1.-carL;if(vP<.5||vP>5.5){roughnessFactor=.7;metalnessFactor=0.;}'); }; }
  if (lowDetail.on) m.defines = { LOW: 1, ...(m.defines || {}) };
  m.customProgramCacheKey = () => 'prop' + (cut ? 1 : 0) + (lit ? 'n' : '') + (o.std ? 's' : 'l') + (leaf ? 'f' + leaf : '') + (car ? 'c' : '') + snow;
  return m;
}

// soft pools of light under street lamps and in front of cars
let dapple; export function leafShade() { // light falls through between the leaves
  if (dapple) return dapple; dapple = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dapple.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.uniforms.uTwig = twig;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;varying vec4 vO;varying vec3 vK;' + SWAY).replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=vec3(aC.xy,floor(aC.w*255.+.5));vO=vec4(position,seedOf(instanceMatrix));if(vK.z>9.5&&vK.z<11.5&&fract(aC.z*127.5+.25)<.5) transformed=vec3(0.); else transformed+=sway(position,vK.z,vO.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTwig;uniform float uTime,uNight;varying vec4 vO;varying vec3 vK;' + NOISE + V3).replace('void main() {', 'void main() {\nif(vK.z>11.5&&vK.z<12.5){float w=abs(vK.y*2.-1.); if(w>.16&&abs(fract(vK.x*24.-w*2.15)-.5)>.334) discard;}else if(vK.z>8.5&&vK.z<11.5){if(texture(uTwig,vK.xy).a<.34) discard;}else if(vK.z>.5&&vK.z<13.5){ if(vn(vO.xz*2.6+vO.y*vec2(1.9,-1.3)+vO.w)<.37) discard; }'); }; dapple.customProgramCacheKey = () => 'leafShade'; return dapple;
}
export const poolMat = new T.ShaderMaterial({
  fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uNight: U.uNight, uWx: U.uWx, uNo: U.uNo }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -9000, // about 25 cm nearer than it is, so that no hump in the road cuts it
  vertexShader: `attribute vec2 aQ;attribute vec3 aC;
#ifdef USE_INSTANCING_COLOR
attribute float iBeam;
#endif
varying vec2 q,asphalt;varying vec3 c;varying vec4 lamp;
void main(){
  q=aQ; c=aC; lamp=vec4(0.); asphalt=vec2(0.); vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
  p=instanceMatrix*p; asphalt=p.xz;
  #ifdef USE_INSTANCING_COLOR
    c*=instanceColor; lamp.w=iBeam;
  #else
    vec3 src=instanceMatrix[3].xyz, v=cameraPosition-src;
    float r=length(instanceMatrix[0].xyz), h=r<8.?r*.60:7.68, d=length(v.xz);
    vec2 e=v.xz/max(d,.01); lamp=vec4(dot(e,q),dot(vec2(-e.y,e.x),q),min(.71,d*h/((h+abs(v.y))*r)),-1.);
    c=mix(c,vec3(.44,.425,.375),smoothstep(.31,.63,fract(floor(src.x/170.)*.381+floor(src.z/170.)*.613)));
    if(position.y>.5){ // soft light around the bulb, on the same mesh as the pool below it
      vec4 eye=modelViewMatrix*vec4(src+vec3(0.,h,0.),1.);
      eye.xy+=q*min(2.,1.14+.006*d); lamp.w=-2.; gl_Position=projectionMatrix*eye; return;
    }
  #endif
#endif
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`,
  fragmentShader: `uniform float uNight,fogNear,fogFar;uniform vec4 uWx;uniform sampler2D uNo;varying vec2 q,asphalt;varying vec3 c;varying vec4 lamp;
void main(){
  float d=length(q), wet=uWx.x, k=lamp.w, a=max(0.,1.-d), v=a*a;
  if(k< -1.5) v=1.44*exp(-98.*d*d)+(.35+.28*uWx.w+.15*uWx.z)*a*a*a;
  else if(k< -.5){
    v=.55*max(0.,1.-d*d)*max(0.,1.-d*d)/(1.+4.*d*d);
    if(wet>.01){ // the reflection runs from the lamp towards the eye
      float z=lamp.x-lamp.z, grain=texture2D(uNo,asphalt*.027).r-.5, fl=grain*.043;
      float x=abs(lamp.y+fl), glow=.42*exp(-38.*x*x)+.61*exp(-400.*x*x)+.57*exp(-1700.*x*x);
      v+=wet*glow*exp(-z*z*4.5)*(1.-smoothstep(.74,1.,d))*(.83+.73*grain);
    }
  } else if(k>.5){
    float ax=abs(q.x), y=q.y;
    if(k<1.5||k>3.5){ // paired dipped beams
      float w=.16+.38*smoothstep(-.74,.95,y), x=(ax-.23)/w, t=(y+.22)*1.4;
      v=exp(-x*x*1.32-t*t)*smoothstep(-.84,-.6,y)*(1.-smoothstep(.65,1.,y))*(.69+.20*wet);
      v+=wet*.62*exp(-x*x*8.-t*t*2.2);
    } else { // twin tail lamps and their longer streaks under braking
      float x=ax-.35, t=y-.42;
      v=(.48*exp(-x*x*10.-t*t*3.)+(.48+wet*.94)*exp(-x*x*85.-t*t*(9.-6.*wet)))*(.82+.85*(k-2.));
    }
    if(wet>.01) v*=1.+wet*.43*(texture2D(uNo,asphalt*.021).r-.5);
    v*=1.-smoothstep(.83,1.,max(ax,abs(y)));
  } else v=a*a+wet*(a*a*a*a*.56+a*a*.14);
  gl_FragColor=vec4(c*v*uNight*(1.-smoothstep(fogNear,fogFar,1./gl_FragCoord.w)),1.);
}`
});

// shop signs and hoardings: a painted texture that lights up after dark
export function signMat(map, letters) { // letters: only the writing, no board behind it
  return patch(new T.MeshLambertMaterial({ map, side: T.DoubleSide, ...(letters ? { alphaTest: .4 } : {}) }), { cut: true, fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*(.06+uNight*.95);' }, letters ? 'signA' : 'sign');
}
// Car contact, the foot of a wall and the inside of a parapet share one material.
export const shadeMat = new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uWall: U.uWall, uCam: U.uCam, uCar: U.uCar, uCut: U.uCut }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  vertexShader: `attribute vec3 aS;varying vec3 v,vW;
void main(){v=aS;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
  p=instanceMatrix*p;
#endif
  vW=(modelMatrix*p).xyz;gl_Position=projectionMatrix*modelViewMatrix*p;
}`,
  fragmentShader: `varying vec3 v,vW;uniform vec3 uCam,uCar;uniform float uCut,fogNear,fogFar;uniform vec4 uWall;
void main(){
  float a;
  if(v.z>.5){
    vec2 q=max(abs(v.xy)-vec2(.53,.61),0.)/vec2(.47,.39);
    a=min(.94,.78*pow(max(0.,1.-length(q)),1.27)+.36*(1.-smoothstep(.056,.22,length((abs(v.xy)-vec2(.59,.47))*vec2(1.,1.42)))));
  } else if(v.z<-.1){
    ${CUT}
    a=v.z<-.75?.46*(1.-smoothstep(.38,1.,max(abs(v.x),abs(v.y)))):.42*(1.-v.x)*(1.-v.x);
  } else { a=1.-v.x; a=.50*a*a*a+.10*a; }
  gl_FragColor=vec4(.02,.02,.035,a*(1.-smoothstep(fogNear,fogFar,1./gl_FragCoord.w)));
}` });
// people: instanceColor = top, iC = trousers + step phase, iD = hair or scarf + how far they stride;  aC.w = 0 skin, 1 top, 2 trousers, 3 hair;  aL = swing
// People: a walk with hips, knees, elbows and a turning trunk, and the clothes and faces drawn on
const PV = `
attribute vec4 iC,iD;attribute float aL;
float who(){ return fract(dot(iC.rgb,vec3(91.7,37.3,57.1))+dot(iD.rgb,vec3(23.9,71.3,11.7))); }
void turn(inout vec3 p,inout vec3 n,float y,float a){ float c=cos(a),s=sin(a); p=vec3(p.x,y+(p.y-y)*c+p.z*s,p.z*c-(p.y-y)*s); n=vec3(n.x,n.y*c+n.z*s,n.z*c-n.y*s); }
vec3 pose(inout vec3 p,inout vec3 n){ float j=mod(aL+.5,10.)-.5,o=floor(aL/10.+.01),a=iD.w,s=sin(iC.w),c=cos(iC.w),w=who(); vec3 q=p; if(j>5.5&&j<6.5) q.y+=.4; else if(j>7.5) q.y+=.74;
  if(o>.5){ bool on=o<1.5?w<.24:o<2.5?w>.80:o<3.5?fract(w*7.7)<.66:fract(w*7.7)>=.66; if(!on){ p=vec3(0.,1.,0.); return q; } }
  if(j>.5&&j<2.5){ float e=j<1.5?1.:-1.,f=max(0.,c*e); turn(p,n,.49,-(.95*f+.10)*a*(1.-smoothstep(.43,.55,p.y))); turn(p,n,.88,a*(.42*s*e+.24*f)*(1.-smoothstep(.80,.95,p.y))); }
  else if(j>2.5&&j<4.5){ float e=j<3.5?1.:-1.; turn(p,n,1.12,(.16+a*(.22-.20*s*e))*(1.-smoothstep(1.06,1.18,p.y))); turn(p,n,1.38,-.46*a*s*e*(o>.5?.4:1.)*(1.-smoothstep(1.33,1.42,p.y))); }
  else if(j>4.5&&j<5.5) turn(p,n,.92,.34*a*s*clamp(p.x/.13,-1.,1.)*(1.-smoothstep(.35,.95,p.y)));
  float still=1.-min(1.,a); bool up=j<.5||j>2.5&&j<4.5||j>5.5&&j<6.5||j>7.5;
  if(up){ float t=.12*a*s*smoothstep(.9,1.35,q.y)*(1.-smoothstep(1.42,1.52,q.y)); if(j<.5||j>5.) t+=still*smoothstep(1.46,1.54,q.y)*.55*sin(iC.w*.21+w*6.3); float k=cos(t),l=sin(t); p.xz=vec2(p.x*k+p.z*l,p.z*k-p.x*l); n.xz=vec2(n.x*k+n.z*l,n.z*k-n.x*l); p.z+=.05*a*smoothstep(.9,1.5,q.y)+still*.004*sin(iC.w)*smoothstep(1.,1.2,q.y)*(1.-smoothstep(1.3,1.45,q.y)); }
  p.y-=.88*(1.-cos(.42*a*s)); return q; }`;
const PF = `
  { float P=floor(vP+.5),x=vL.x,y=vL.y,z=vL.z,s=vL.w,ax=abs(x),w=max(fwidth(y),fwidth(x)),fd=(1.-smoothstep(.012,.05,w)),s2=fract(s*17.31),s3=fract(s*41.73),cl=0.; vec3 c=vC,sk=mix(vec3(.64,.36,.22),vec3(.38,.175,.09),s2);
  #define LN(d,r) ((1.-smoothstep((r)-w*.3,(r)+w,abs(d)))*min(1.,(r)*2.5/w))
  if(P>3.5&&P<4.5||P>5.5&&P<7.5){ c=sk; if(P<6.9&&z>.03&&y>1.48){ bool man=P<5.,kid=fract(vP)>.2; float ex=ax-.032; // eyes, brows, mouth, and for many men a beard or a moustache
      if(man&&!kid&&s3>.45){ float b=(1.-smoothstep(1.556,1.578,y+ax*-.32)); c=mix(c,vec3(.035,.026,.022),b*(s3>.75?.85:.38)); } if(man&&!kid&&s3>.3) c=mix(c,vec3(.03,.022,.018),LN(y-1.566,.008)*step(ax,.034));
      c=mix(c,vec3(.80,.78,.74),LN(y-1.622,.008)*LN(ex,.015)); c=mix(c,vec3(.03,.02,.015),LN(y-1.622,.009)*LN(ex,.007)); c=mix(c,vec3(.04,.03,.025),LN(y-1.645+(ax-.03)*(ax-.03)*7.,man?.006:.004)*LN(ex,.020)); c=mix(c,man?sk*vec3(.80,.52,.50):vec3(.42,.07,.07),LN(y-1.546,.006)*step(ax,.022)); c*=1.-.22*LN(y-1.612,.02)*LN(ax-.03,.022); }
    if(y>1.40&&y<1.50) c*=.66; }
  else if(P<1.5&&P>.5){ cl=1.; bool arm=ax>.186&&y<1.36; if(s3<.30){ float v=.010+.078*smoothstep(1.02,1.42,y); if(z>.02&&!arm&&ax<v){ c=s2<.5?vec3(.80,.79,.76):vec3(.42,.52,.66); c*=1.-.35*LN(x,.004); if(s2<.3) c=mix(c,vec3(.22,.03,.04),LN(x,.017)*step(y,1.40)); } else { c*=.62; if(z>.02&&!arm) c*=1.-.45*LN(ax-v,.006); } }
    else { if(s3<.46) c*=.80+.40*step(.5,fract(y*13.)); else if(s3<.60) c*=(.78+.3*step(.5,fract(y*17.)))*(.84+.3*step(.5,fract(x*17.+.25))); else if(s3>.88&&!arm) c=mix(c,c*.35+.35,LN(y-1.24,.03)); if(z>.02&&!arm&&s3<.8) c*=1.-.4*LN(x,.005); if(y>1.425) c=c*.8+.10; if(s2<.48&&arm&&y<1.17){ c=sk; cl=0.; } } if(!arm&&y<.86) c*=.72; }
  else if(P<2.5&&P>1.5){ cl=1.; c*=1.-.45*(1.-smoothstep(.0,.07,ax))*step(y,.80); c*=1.+.18*LN(ax-.095,.006)*step(0.,z)-.30*LN(y-.085,.008); }
  else if(P<3.5&&P>2.5){ cl=.8; c*=.90+.22*sin(y*70.+ax*46.+z*25.)*fd; }
  else if(P<5.5&&P>4.5){ c=mix(vec3(.012,.009,.008),vec3(.10,.045,.02),s2*s2); c*=.8+.5*fd*sin(x*420.+z*150.+y*9.)*.5; }
  else if(P<8.5&&P>7.5){ cl=1.; bool arm=ax>.186&&y<1.36&&y>.86; if(!arm&&z>0.) c*=1.-.45*LN(x,.005); if(s3<.5) c*=1.-.42*LN(y-1.045,.020)*(arm?0.:1.); else if(s3<.72) c=mix(c,c*.4+.22,step(.70,sin(x*62.)*sin(y*55.+z*60.))*step(y,1.40)*fd); c=mix(c,c*.55+.12*s2,LN(y-.19,.016)); }
  else if(P<9.5&&P>8.5){ cl=1.; bool arm=ax>.186&&y<1.36; float v=.014+.07*smoothstep(1.02,1.42,y); if(z>.02&&!arm&&ax<v) c=vec3(.74,.72,.66); else { c*=1.+.10*step(.5,fract(x*42.))*fd; if(z>.02&&!arm) c*=1.-.4*LN(ax-v,.006); if(z>.05&&!arm) c*=1.-.35*LN(y-1.22,.006)*step(.05,ax); } }
  else if(P<10.5&&P>9.5){ cl=1.; bool arm=ax>.186; if(arm&&y<1.18&&y<1.36){ c=sk; cl=0.; } else { if(arm&&y<1.2||y>1.43) c=c*.4+.5; if(!arm&&abs(z)>.05){ float n=max(LN(ax-.035,.011),LN(x,.010)*step(.5,s2))*step(1.12,y)*step(y,1.32); c=mix(c,vec3(.85),n); } } }
  else if(P<11.5&&P>10.5){ cl=1.; if(y<.56){ c=y<.36?vC*.5+.4:sk; if(y<.36) c*=1.-.4*LN(y-.33,.01); cl=0.; } }
  else if(P<12.5&&P>11.5){ float f=fract(y*22.+x*2.2*sign(z)); c=mix(c,vec3(.55,.44,.28),.35*step(.5,s2)); c*=.62+.62*f; c=mix(c,vec3(.50,.10,.09)+.1*s3,step(.78,sin(x*70.+z*50.)*sin(y*90.))*fd*.7); }
  else if(P<13.5&&P>12.5){ float t=atan(x,z),f=fract(y*19.+t*.33); if(s2<.6) c=mix(c,vec3(.03),.8*step(.5,fract(y*34.+t*2.))*step(.45,fract(t*5.-y*20.))*fd+.35*(1.-fd)); c*=.66+.5*f; }
  else if(P<14.5&&P>13.5){ c=s3<.45?vec3(.018,.016,.016):s3<.75?vec3(.085,.04,.02):vec3(.62,.61,.59); if(y<.018) c=s3<.75?vec3(.01):vec3(.8); c*=1.+.6*LN(y-.074,.006); }
  else if(P<15.5&&P>14.5){ c=s2<.4?vec3(.12,.05,.025):s2<.7?vec3(.02,.02,.022):vec3(.34,.05,.05); c*=1.-.45*LN(y-.86,.006); c=mix(c,vec3(.75,.58,.25),LN(y-.84,.010)*LN(z+.02,.014)); }
  else if(P>15.5){ c=s2<.5?vec3(.78,.78,.76):s2<.8?vec3(.10,.28,.55):vec3(.62,.16,.12); c*=.86+.2*sin(z*60.+y*22.); c=mix(c,vec3(.12,.36,.20),.8*LN(y-.52,.05)*LN(z-.02,.05)*step(s2,.5)); }
  c*=1.+cl*fd*(.075*sin(y*31.+sin(x*19.+s*40.+y*7.)*2.6+z*17.)+.06*sin(x*37.+y*12.+sin(y*21.+s*9.)*1.5-z*29.)); if(cl>.5&&P!=2.) c*=mix(.70,1.,smoothstep(.0,.045,abs(ax-.186)))*.12+.88; diffuseColor.rgb*=c; }`;
export function personMat(lit) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;varying vec3 vC;varying vec4 vL;varying float vP;' + PV)
      .replace('#include <color_vertex>', 'float aP=floor(aC.w*255.+.5);vP=aP==4.&&length(instanceMatrix[1].xyz)<.8?4.3:aP;vC=aP<.5?aC.rgb:aP<1.5||aP>7.5&&aP<10.5?aC.rgb*instanceColor.rgb:aP<2.5||aP>10.5&&aP<11.5?aC.rgb*iC.rgb:aP<3.5||aP>11.5&&aP<13.5?aC.rgb*iD.rgb:aC.rgb;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pp=position;vL.xyz=pose(pp,objectNormal);vL.w=who();')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=pp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying vec4 vL;varying float vP;').replace('#include <color_fragment>', PF); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*uNight*${lit ? '.95' : '.16'};`);
  };
  m.customProgramCacheKey = () => 'person' + (lit ? 1 : 0); return m;
}
let shade; export function personShade() { // the shadow walks along
  if (shade) return shade; shade = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); shade.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + PV).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 pn=vec3(0.,1.,0.);pose(transformed,pn);'); }; shade.customProgramCacheKey = () => 'personShade'; return shade;
}
export function birdMat() {
  const m = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;attribute float aF;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=aF*sin(uTime*13.+instanceMatrix[3].x*.7+instanceMatrix[3].z)*.42;'); };
  m.customProgramCacheKey = () => 'bird'; return m;
}

// jets that rise and fall together, lit in turning colours after dark;  aJ = phase, height, hue
export function jetMat() {
  return new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
uniform float uTime,uNight;
attribute vec4 aJ;
varying vec2 q;
varying vec3 vc;
varying float vA;
void main(){
  vec3 p=position;
  float t=uTime*.62, a=.5+.5*sin(t*1.7+aJ.x), b=.5+.5*sin(t*.53+aJ.x*2.), g=.5+.5*sin(t*.21);
  float h=aJ.y*(.30+.70*mix(a,b,g));
  vec3 k=.55+.45*cos(6.283*(aJ.z+t*.09+vec3(0.,.33,.67)));
  vc=mix(vec3(.89,.96,1.),k*1.38,uNight*.84);
  if(uv.x>1.5){
    q=position.xz; vA=-1.-aJ.x*.013;
    p.xz*=min(aJ.w,.84+h*.125); p.y=.24-instanceMatrix[3].y; // .02 m above the pool
  } else {
    q=uv; vA=.35+.55*p.y;
    float wave=sin(uv.x*18.85-uTime*2.2+aJ.x);
    p.xz*=(.49+.077*h)*(1.+.17*wave);
    p.x+=sin(uTime*1.3+aJ.x)*.06*p.y*p.y;
    p.y*=h*(1.+.022*wave*smoothstep(.3,.68,uv.y));
  }
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
}`,
    fragmentShader: `
uniform float uTime,uNight;
varying vec2 q;
varying vec3 vc;
varying float vA;
void main(){
  if(vA<0.){
    float r=length(q), d=uTime*4.1+vA*30.;
    float splash=sin(19.*q.x+d)*cos(15.*q.y-.72*d);
    float w=sin(25.*r-d+1.08*splash);
    float ring=pow(max(0.,w),5.)*(1.-smoothstep(.04,.27,fwidth(r)));
    float a=(1.-smoothstep(.28,1.,r))*(.12+.22*uNight+.20*ring+.067*splash);
    gl_FragColor=vec4(vc,a+.43*(1.-smoothstep(0.,.23,r)));
  } else {
    float n=q.x*34., s=fract(sin(floor(n)*12.99)*437.58), t=q.y*7.5-uTime*3.3+s;
    float jet=1.-smoothstep(.29,.69,q.y), fine=1.-smoothstep(.4,1.3,fwidth(n));
    float spray=smoothstep(.16,.85,s)*smoothstep(.28,.47,fract(t))*(1.-smoothstep(.48,.85,fract(t)));
    float a=.092+.20*jet+mix(.17,.16*s+.81*spray,fine);
    a*=1.-.83*smoothstep(.55,.96,q.y);
    gl_FragColor=vec4(mix(vc,vec3(.99,1.,1.),jet*.46),a*(.47+.62*vA));
  }
}` });
}
