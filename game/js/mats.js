// Shared uniforms and the patched materials that draw ground, roads and buildings.
import * as T from '../lib/three.module.min.js';

const noise = () => { const n = 256, d = new Uint8Array(n * n); let a = 20241; for (let i = 0; i < d.length; i++) { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = t >>> 17; } const x = new T.DataTexture(d, n, n, T.RedFormat); x.wrapS = x.wrapT = T.RepeatWrapping; x.magFilter = x.minFilter = T.LinearFilter; x.needsUpdate = true; return x; };
export const U = {
  uNo: { value: noise() },
  uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 }, uCar: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uCut: { value: 1 }, uWarm: { value: 0 }, uSun: { value: new T.Vector3(-.5, .8, .4) }, uFar: { value: 0 }, uEdge: { value: new T.Vector4(-1e9, -1e9, 1e9, 1e9) }, // how open the view is once the city lies behind you; where the flat ground stops
  uSkyA: { value: new T.Color(.5, .6, .65) }, uSkyB: { value: new T.Color(.1, .25, .5) }, uGlow: { value: new T.Color(0, 0, 0) }, // the sky at the horizon, overhead, and round the sun
  uWx: { value: new T.Vector4() }, uCap: { value: 0 } // the weather: how wet, how snowed in, how dusty, how overcast; and whether the mountains wear their winter snow
};

const NOISE = `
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
vec3 bloom(vec3 c,vec3 o,vec3 n,float a){ n=abs(n); vec2 q=(n.y>.55?o.xz:n.x>n.z?o.zy:o.xy)/.145; vec3 g=vec3(.085,.165,.035)*(.45+1.1*vn(q*1.7)); float near=1.-smoothstep(.035,.11,a); vec3 far=mix(g,c,.18+.62*vn(q*.45)); if(near<=0.) return far;
  vec2 i=floor(q), f=fract(q)-.5; float h=h21(i); f-=(vec2(h,fract(h*7.7))-.5)*.3; float d=length(f), t=atan(f.y,f.x), r=.43*(.72+.28*abs(cos(t*2.5+h*9.)))*(.75+.35*fract(h*3.3)), on=step(.26,h)*(1.-smoothstep(r-.05,r,d)); vec3 p=c*(.72+.55*smoothstep(.05,.4,d)+.2*(fract(h*17.)-.5)); p=mix(p,vec3(.75,.50,.06),1.-smoothstep(.06,.10,d)); return mix(far,mix(g,p,on),near); }
`;
// what a pane of glass or a ripple of water sees when it looks along r
const RAIN = `
vec2 rings(vec2 p){ // where the drops land
  vec2 o=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(i==0?1.9:2.7)+float(i)*7.3, g=floor(q), f=fract(q)-.5; float h=h21(g+float(i)*31.), t=uTime*1.15+h, k=fract(t); f-=(vec2(h21(g+floor(t)*3.1),h21(g+floor(t)*5.7+9.))-.5)*.5; float d=length(f)+1e-4, e=d-k*.42; o+=f/d*sin(e*52.)*smoothstep(.075,0.,abs(e))*(1.-k)*(1.-k); } return o; }
vec3 soak(vec3 c,vec2 p,float hold,out vec3 m){ // wet ground: darker, puddles in the hollows, the sky lying in both
  float fw=fwidth(p.x)+fwidth(p.y), near=1.-smoothstep(.10,.34,fw), pd=smoothstep(.50,.66,vn(p*.17+3.)*.62+vn(p*.83+11.)*.38)*uWx.x*hold; vec3 V=normalize(vW-uCam); vec2 rp=near>0.&&uWx.x>.6?rings(p)*near:vec2(0.);
  vec3 N=normalize(vec3(rp.x*.9+(vn(p*2.2)-.5)*.10*(1.-pd),1.,rp.y*.9+(vn(p*2.2+9.)-.5)*.10*(1.-pd))), R=reflect(V,N); R.y=abs(R.y); float f=pow(1.-max(0.,dot(-V,N)),3.2), k=uWx.x*mix(.05+.40*f,.20+.78*f,pd);
  m=skyc(R)*k*(1.-.25*uNight); return c*mix(1.,mix(.60,.40,pd),uWx.x); }
`;
const SKY = `
vec3 skyc(vec3 r){ float y=max(r.y,0.),g=max(dot(r,uSun),0.); vec3 c=mix(uSkyA,uSkyB,1.-exp(-y*2.6));
  #ifdef LOW
  return c*1.06+uGlow*pow(g,7.)*.45;
  #endif
  float n=vn(r.xz/(y+.22)*1.5+uTime*.012)*.65+vn(r.xz/(y+.22)*3.7)*.35; c=mix(c,uSkyA*1.25+.10*(1.-uNight),smoothstep(.5,.78,n)*.55*smoothstep(.02,.2,y)); return c+uGlow*(pow(g,7.)*.45+pow(g,90.)*2.2); }
vec3 water(vec3 c,vec2 p,out vec3 m){ // ripples, the sky in them, sparks of sun
  float fd=1.-smoothstep(.12,.7,fwidth(p.x)+fwidth(p.y)), t=uTime*.7; vec2 q=p*1.15+t*vec2(.6,.35), q2=p*2.6-t; vec2 gr=vec2(vn(q+vec2(.35,0.))-vn(q-vec2(.35,0.)),vn(q+vec2(0.,.35))-vn(q-vec2(0.,.35)))+.6*vec2(vn(q2+vec2(.4,0.))-vn(q2-vec2(.4,0.)),vn(q2+vec2(0.,.4))-vn(q2-vec2(0.,.4)));
  vec3 V=normalize(vW-uCam), N=normalize(vec3(-gr.x*.34*fd,1.,-gr.y*.34*fd)), R=reflect(V,N); R.y=abs(R.y); float f0=.04+.96*pow(1.-max(0.,dot(-V,N)),4.5); m=skyc(R)*min(.62,f0*.95+.05); vec3 h=normalize(uSun-V); m+=(uGlow*1.4+vec3(1.,.95,.85)*.8*(1.-uNight))*pow(max(0.,dot(N,h)),340.)*2.4; return mix(c*.62,vec3(.02,.17,.22),.35)*(.86+.28*fb(p*.09)); }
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
  float fz=pow(1.-min(1.,V.z),3.), band=smoothstep(.18,.10,abs(fract((p.x*.7+p.y*.5)*.40+sd*3.+V.x*.3)-.5)); shopE+=uSkyA*day*gl*(.040+.050*band+.42*fz); shopG=gl; if(door*gl>0.) shopE*=.93;
  vec3 r=mix(fr,pl*(.85+.3*vn(p*3.+sd*20.))*(1.-.3*sL(abs(fract(p.x/.6)-.5)*.6,.01,a)),bs*(1.-f)); r=mix(r,vec3(.02),gl); float hx=p.x-dx-(dx>0.?-.38:.38); return mix(r,vec3(.62,.60,.55),sL(max(abs(hx),abs(p.y-1.12)-.24),.022,a)*step(p.y,2.)); }
`;
export const lowDetail = { on: false };
// the same dice in here and in the shader, to the last bit, so that whoever builds a house knows where its windows are
export const hi = (a, b, s) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, -2048144777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h & 1023) / 1023; };
const DICE = 'float hi(int a,int b,int s){ uint h=uint(a)*374761393u+uint(b)*668265263u+uint(s)*2246822519u; h=(h^(h>>13u))*1274126177u; h^=h>>16u; return float(h&1023u)/1023.; }\n';
export function patch(m, { vHead = '', vMain = '', fHead = '', fColor = '', fEmit = '', fFog = '', uniforms = null, cut = false, flat = false, back = false, soaks = false, snow = 'diffuseColor.rgb=white(diffuseColor.rgb,vW,UP,1.);' }, id) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms); if (fFog) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', fFog);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n${vMain}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform float uTime,uNight,uCut,uWarm,uFar;uniform vec4 uEdge;uniform vec3 uCar,uCam,uSun,uSkyA,uSkyB,uGlow;\n${NOISE}${fHead}\n${soaks ? 'vec3 mir2=vec3(0.);' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${back ? 'if(!gl_FrontFacing&&vH>0.&&vB.z<10.5&&vB.y<vH-1.3) discard;' : ''}${cut ? CUT : ''}${fColor}\n${soaks ? 'if(uWx.x>.004) diffuseColor.rgb=soak(diffuseColor.rgb,vW.xz,1.,mir2);' : ''}${snow.replace('UP', 'dot(normalize(vNormal),viewMatrix[1].xyz)')}\ndiffuseColor.rgb*=cloud(vW.xz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${fEmit}${soaks ? 'totalEmissiveRadiance+=mir2;' : ''}`);
    if (flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  if (lowDetail.on) m.defines = { ...(m.defines || {}), LOW: 1 };
  m.customProgramCacheKey = () => id;
  return m;
}
// dither away anything between the camera and the car, and anything right in front of the lens
const CUT = `
{ vec3 ab=uCam-uCar; float L=length(ab); vec3 d=ab/L; float t=dot(vW-uCar,d); float r=length(vW-uCar-d*t);
  float eye=clamp(2.-uCut*2.,0.,1.); float k=smoothstep(mix(3.,1.2,eye),mix(7.,2.8,eye),r+max(0.,3.-t)*6.); if(t<2.) k=1.;
  k=min(k,mix(1.,smoothstep(.40,.56,1.-t/L+ .06),clamp(uCut*2.-1.,0.,1.))); k=mix(1.,k,min(1.,uCut*2.)); k=min(k,smoothstep(.9,2.6,length(vW-uCam))); // uCut 1: from above, .5: at eye level, where the camera itself keeps out of the houses
  float b=fract(dot(floor(gl_FragCoord.xy),vec2(.7548776662,.56984029)));
  if(k<.98 && b>=k) discard; }
`;

// ---------------------------------------------------------------- ground & areas
// what lies on open land when you look closely; it melts away with distance, long before it could flicker
export const BARE = 'bare(p)', WILD = `
vec3 bare(vec2 p){ float n=fb(p*.017), f=fb(p*.35), g=vn(p*2.4); // the dry earth of the plain
  vec3 c=mix(vec3(.56,.455,.325),vec3(.67,.575,.43),n); c=mix(c,vec3(.47,.44,.27),smoothstep(.55,.85,fb(p*.045+40.))*.55); { float e=fb(p*.15+60.), y=fb(p*.021+90.); c=mix(c,mix(vec3(.50,.46,.25),vec3(.66,.56,.33),g),smoothstep(.52,.66,e)*smoothstep(.35,.6,y)*.5); c*=1.-.10*smoothstep(.6,.72,1.-e); }
  float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.10,.42,fw); c*=1.+(vn(p*6.3)*.5+vn(p*17.)*.5-.5)*.42*fd; float gv=smoothstep(.52,.70,vn(p*.085+70.)*.7+vn(p*.4+2.)*.3); c=mix(c,vec3(.50,.47,.42)*(.72+.56*vn(p*11.)),gv*.55*(.35+.65*fd)); // grit, and stretches of gravel
  { float r=fb(p*.055+17.); c*=.88+.24*r; } return c*(.80+.28*f+.14*g); }
const vec2 SH=vec2(.62,-.5); // which way shadows fall on the ground
vec3 wild(vec3 c,vec2 p,float dry){ float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.10,.36,fw); if(fd<=0.) return c; float day=1.-uNight*.75;
#ifndef LOW
  { vec2 g=floor(p/46.); float a=h21(g+3.), t=a*6.28, o=(h21(g+9.)-.5)*20.; vec2 q=p-(g+.5)*46.; float u=dot(q,vec2(cos(t),sin(t))), v=dot(q,vec2(-sin(t),cos(t)))-o+sin(u*.09+a*9.)*2.2, w=min(abs(v-.75),abs(v+.75)); c*=1.-.13*step(.45,a)*smoothstep(.17,.05,w)*(1.-smoothstep(13.,21.,abs(u)))*(.55+.45*step(.4,fract(u*3.2)))*fd; } // where a car once turned
#endif
  { vec2 q=p*1.15, i=floor(q), r=fract(q)-.5; float a=h21(i), b=h21(i+17.3); r-=(vec2(b,fract(b*7.31))-.5)*.5; float s=.06+.16*fract(a*13.7)*b, on=step(.62,a); vec2 e=r*vec2(1.,1.+.6*b); c*=1.-.3*on*day*fd*(1.-smoothstep(s*.7,s*1.25,length(e-SH*s*.9))); c=mix(c,mix(vec3(.60,.55,.46),vec3(.44,.41,.36),fract(a*31.))*(.92-.5*dot(e,SH)/s),on*fd*(1.-smoothstep(s*.8,s,length(e)))); } // stones
  { float pa=smoothstep(.42,.72,vn(p*.075+11.)*.6+vn(p*.23+31.)*.4); pa*=pa; vec2 q=p*.62, i=floor(q), r=fract(q)-.5; float a=h21(i+5.), b=h21(i+31.); r-=(vec2(b,fract(b*9.13))-.5)*.36; float R=.13+.19*fract(a*57.7), on=step(a,(.025+.95*pa)*dry), d=length(r), an=atan(r.y,r.x), bl=R*(.42+.58*abs(sin(an*(3.5+floor(b*4.))+a*90.)))*(.74+.26*sin(an*3.+b*40.))*(.82+.36*fract(sin(floor(an*4.+a*9.)*12.99+a*78.)*43.7)); c*=1.-.24*on*day*fd*(1.-smoothstep(R*.35,R*.95,length(r-SH*R*.7))); c=mix(c,mix(vec3(.46,.45,.20),vec3(.76,.63,.34),b)*(.62+.66*d/R),on*fd*(1.-smoothstep(bl*.8,bl,d))); } // tufts of dry grass
  return c; }
vec3 turf(vec3 c,vec2 p,float wildness){ { float l=vn(p*.027+7.)*.5+vn(p*.10+19.)*.35+vn(p*.33+4.)*.15; c=mix(c,c*vec3(1.30,1.12,.74),smoothstep(.50,.74,l)*.60*wildness); c=mix(c,c*vec3(.70,.84,.70),smoothstep(.48,.26,l)*.70); } // dry and lush stretches
  float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.12,.42,fw), f2=1.-smoothstep(.03,.12,fw); if(fd<=0.) return c;
  float m=vn(p*.9)*.5+vn(p*2.9+3.)*.5; c*=1.+(m-.5)*.50*fd; c=mix(c,c*vec3(1.16,1.05,.62),smoothstep(.56,.8,vn(p*.5+21.))*.5*fd);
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
  if (areas) { m.depthWrite = false; m.depthTest = false; } // painted straight after the ground and before all else, so it can never sink into it from far away
  return patch(m, {
    vHead: areas ? 'attribute float aK;varying float vK;' : '', vMain: areas ? 'vK=aK;' : '',
    fHead: WILD + (areas ? SKY + 'varying float vK;vec3 mir=vec3(0.);' : ''), fEmit: areas ? 'totalEmissiveRadiance+=mir;' : '', snow: `{ float wt=uWx.x*${areas ? 'step(.5,abs(vK-15.))' : '1.'}; diffuseColor.rgb*=1.-.36*wt*(.75+.5*vn(vW.xz*.21)); diffuseColor.rgb=white(diffuseColor.rgb,vW,1.,${areas ? 'abs(vK-15.)<.5?.10:1.' : '1.'}); }`,
    fColor: areas ? `
      vec2 p=vW.xz; float n=fb(p*.12), f=fb(p*.9); vec3 c=diffuseColor.rgb;
      if(vK<.5){ float a=floor(h21(floor(p/180.))*4.)*.7854, w=fwidth(p.x)+fwidth(p.y), g1=1.-smoothstep(.25,1.2,w), g2=1.-smoothstep(.06,.30,w); vec2 r=vec2(dot(p,vec2(cos(a),sin(a))),dot(p,vec2(-sin(a),cos(a)))); r.x+=(vn(p*.06)-.5)*1.1; float s=sin(r.x*4.2), t=vn(p*.014+5.); c*=.95+.13*s*g1; c=mix(c,c*vec3(1.06,.98,.8),n); c=mix(c,c*vec3(1.18,1.05,.78),smoothstep(.55,.75,t)*.6); c=mix(c,c*vec3(.72,.74,.62),smoothstep(.45,.25,t)*.6); c*=1.+(vn(p*5.)-.5)*.45*g2; c=mix(c,vec3(.34,.36,.13)*(.7+.6*vn(p*9.)),g2*smoothstep(.25,.85,s)*smoothstep(.42,.62,vn(vec2(r.x*.4,r.y*2.6)))*.7); c*=1.-.25*g1*smoothstep(.55,.2,abs(abs(fract(r.x/24.)*24.-12.)-.9)); }
      else if(vK<1.5||abs(vK-7.)<.5){ c*=.72+.55*f; }
      else if(abs(vK-8.)<.5){ c*=.94+.1*step(.5,fract(p.x/9.)); }
      else if(abs(vK-15.)<.5) c=water(c,p,mir);
      else if(abs(vK-14.)<.5){ c*=.42+.1*n+.04*f; c=mix(c,vec3(.62),.75*step(.965,fract(p.x/2.7))*step(.45,fract(p.y/11.))); }
      else if(abs(vK-11.)<.5){ vec2 q=abs(fract(p/1.6)-.5); c*=.93+.09*step(q.x,.47)*step(q.y,.47); c*=.94+.1*h21(floor(p/1.6)); }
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
      if(vW.y<.10) discard; vec2 p=vW.xz; float n=fb(p*.06), f=fb(p*.8), up=smoothstep(4.,26.,vW.y), a=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.12,.5,a), an=atan(p.y,p.x)*70., rr=length(p);
      vec3 b=bare(p), c=mix(vec3(.60,.47,.31),vec3(.70,.55,.36),n); float g=vn(vec2(an,rr*.045))*.6+vn(vec2(an*2.7+9.,rr*.11))*.4, gr=vn(p*5.)*.5+vn(p*13.)*.5;
      c*=1.-.30*smoothstep(.52,.30,g)*smoothstep(1.5,7.,vW.y); c=mix(c,c*1.16,smoothstep(.62,.8,g)); c*=1.+(gr-.5)*.40*fd; // gullies washed out by the rain, loose stones
      c=mix(c,vec3(.40,.40,.21)*(.75+.5*gr),smoothstep(.50,.72,f*.6+vn(p*1.9)*.4)*(1.-up)*.75); c=mix(c,vec3(.36,.36,.19),step(.80,vn(p*1.3+50.))*step(.5,vn(p*4.+3.))*fd*.6); c*=.84+.26*f;
      if(vW.y>23.6) c=b*vec3(.98,.94,.88); diffuseColor.rgb=mix(b,c,smoothstep(.3,3.,vW.y));` }, 'mound');
}

// ---------------------------------------------------------------- roads
// aR = lateral, along, half width, type;  aE = distance to start junction, to end junction, signal at start, signal at end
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
        c=sm?mix(vec3(.245,.236,.222),vec3(.285,.272,.250),n):mix(vec3(.205,.203,.204),vec3(.236,.231,.226),n); float age=vn(p*.011+5.); c*=.92+.20*age;
        float gr=vn(p*8.)*.45+vn(p*21.)*.55; c*=1.+(gr-.5)*.46*fd; c=mix(c,vec3(.46,.44,.41),step(.80,gr)*.30*fd); c*=.96+.08*g; // the grit in it
        vec2 rp=jn?p:vec2(x,s); float cell=floor(rp.y/(sm?14.:21.)), sd=floor(hw*37.)+(jn?floor(p.x/21.)*7.:0.), h1=h21(vec2(cell,sd)), h2=h21(vec2(cell+.5,sd+3.)), h3=h21(vec2(cell+9.,sd+7.)), pr=sm?14.:21.; if(jn) rp.x=mod(p.x,21.)-10.5;
        { vec2 pc=vec2((h1-.5)*min(hw,9.)*1.5,(cell+.25+.5*h2)*pr), sz=vec2(.35+h3*1.0,.5+fract(h1*7.)*2.4); vec2 q=abs(rp-pc)-sz; float d=max(q.x,q.y)+(vn(p*3.)-.5)*.08, on=step(jn?.6:.40,fract(h2*13.)); c=mix(c,c*(.66+.55*h3)+.012,ar(d,a)*on); c=mix(c,vec3(.085,.083,.082),li(abs(d),.035,a)*on*.8); } // where it was dug up and mended, sealed with tar
        if(!jn){ float tx=(fract(sd*.37+floor(s/160.)*.31)-.5)*hw*1.3, d=abs(x-tx)-.34; float on=step(.55,fract(sd*.71+floor(s/160.)*.43)); c=mix(c,c*.80,ar(d,a)*on); c=mix(c,vec3(.10),li(abs(d),.02,a)*on*.6); } // a trench for pipes, along the street
        #ifndef LOW
        { vec2 pj=p+(vec2(vn(p*1.9+3.),vn(p*1.9+40.))-.5)*1.5; float d1=abs(vn(pj*.36+3.)-.5), d2=abs(vn(pj*1.1+17.)-.5)+.10*vn(p*3.); c=mix(c,vec3(.085),(smoothstep(.009+a*.05,.0,d1)*smoothstep(.56,.66,vn(p*.085+30.))+smoothstep(.068,.052,d2)*smoothstep(.70,.78,vn(p*.045+60.))*.6)*fd*.55); } // cracks
        #endif
        c*=1.-.24*smoothstep(.66,.86,vn(p*.42+8.)*.7+vn(p*1.7)*.3)*step(.45,vn(p*.05+9.)); // oil
        if(!jn){ float edge=smoothstep(hw-(sm?1.1:.9),hw,abs(x)+(vn(vec2(s*.35,x))-.5)*.5); c=mix(c,vec3(.50,.42,.31)*(.8+.3*g),edge*(.30+.30*n)); if(sm){ float q=abs(abs(x)-hw*.42); c=mix(c,c*1.13+.01,smoothstep(.7,.1,q)*.6); } } // dust at the kerb, tracks worn pale
        float fade=smoothstep(7.,9.,min(vE.x,vE.y)); float w=0.;
        if(t<1.5){
          float N=max(1.,floor((2.*hw-.6)/3.3+.03)); float lw=(2.*hw-.7)/N; float q=(x+hw-.35)/lw; float i=floor(q+.5);
          float dash=step(fract(s/9.),.42), tk=(abs(fract(q)-.5)-.24)*8.; c=mix(c,c*1.16+.008,exp(-tk*tk)*.75); c*=1.-.20*exp(-pow((fract(q)-.5)*9.,2.))*(.4+.8*k); // polished by wheels, dark with oil between them
          if(i>.5&&i<N-.5) w=ln((q-i)*lw,.08)*dash;
          w=max(w,ln(abs(x)-hw+.35,.08));
          if(t>.5){ if(mod(N,2.)>.5) w=max(w*step(.6,abs(abs(x)-0.)),ln(x,.09)*dash); w=max(w,ln(abs(x)-.16,.07)*step(1.5,N)*step(mod(N,2.),.5)); }
        }
        w*=fade*(.50+.50*smoothstep(.22,.55,vn(p*2.4+7.)*.6+gr*.4));
        float cb=ar(length(p-vec2(104.,272.))-116.,1.5); if(cb>0.&&t<5.5){ // round the old square the streets are laid with small dark setts, in fans
          float fx=p.x/2.4, fn=floor(fx), ar2=(fract(fx)-.5)*2.; vec2 q=vec2(p.x+.05*vn(p*3.),p.y+.55*ar2*ar2+(mod(fn,2.))*.07)/vec2(.17,.15); float rw=floor(q.y); q.x+=.5*mod(rw,2.)+.3*h21(vec2(rw,fn)); vec2 id=floor(q), u=(fract(q)-.5)*vec2(.17,.15); float h=h21(id), fs=1.-smoothstep(.03,.12,a);
          vec3 cc=mix(vec3(.175,.178,.182),vec3(.215,.212,.205),n)*(1.+(h-.5)*.55*(.25+.75*fs)); cc*=.90+.18*age; cc=mix(cc,cc*vec3(1.25,1.2,1.1),smoothstep(.62,.8,vn(p*.31+4.))*.6); cc*=1.-.52*fs*smoothstep(-.012,.012,max(abs(u.x)-.070,abs(u.y)-.060)); cc*=1.+.16*fs*smoothstep(.05,.0,length(u)); c=mix(c,cc,cb); w*=1.-cb; }
        // zebra crossings where there are traffic lights
        float z=vE.z>.5?vE.x:1e3; z=min(z,vE.w>.5?vE.y:1e3);
        if(t<1.5&&z>8.5&&z<12.) w=max(w,step(fract(x/1.1),.55)*step(abs(x),hw-.5)*.85);
        if(t<1.5){ // stop line, then an arrow in each lane, before the lights
          float N=max(1.,floor((2.*hw-.6)/3.3+.03)),lw=(2.*hw-.7)/N,q=(x+hw-.35)/lw,l=floor(q); bool up=vE.w>.5&&vE.y<vE.x; float za=up?vE.y:vE.z>.5?vE.x:1e3; bool mine=t<.5?up:(up?x>0.:x<0.);
          if(mine&&za<30.){ w=max(w,step(12.9,za)*step(za,13.35)*step(abs(x),hw-.4)); float ax=(fract(q)-.5)*lw,ay=za-17.; float st=step(0.,ay)*step(ay,4.2)*step(abs(ax),.09), hd=step(-1.5,ay)*step(ay,.1)*step(abs(ax),(ay+1.5)*.34);
            float side=l>N-1.5&&N>1.5?1.:l<.5&&N>1.5&&t<.5?-1.:0.; if(side!=0.){ float bx=ax*side; hd=step(abs(ay-1.1),.5*(1.-clamp((bx-.45)/.75,0.,1.)))*step(.45,bx)*step(bx,1.2); st=max(st*step(.95,ay),step(abs(ay-1.1),.1)*step(0.,bx)*step(bx,.5)); } w=max(w,max(st,hd)*.9); }
        }
        vec2 mc=floor(p/23.); vec2 mo=(vec2(h21(mc),h21(mc+7.))-.5)*14.+(mc+.5)*23.; float md=length(p-mo); if(md<.42&&vW.y<40.) c=mix(vec3(.13),vec3(.19),step(.5,fract((p.x+p.y)*4.)))*step(md,.38)+vec3(.09)*step(.38,md);
        c=mix(c,vec3(.80,.79,.74),w*.85);
      } else if(t<3.5){ c=mix(vec3(.60,.49,.35),vec3(.52,.42,.29),n)*(.85+.25*g); c*=1.-.18*ln(abs(x)-.8,.28); }
      else if(t<4.5){ vec2 q=abs(fract(p/1.2)-.5); c=vec3(.66,.58,.47)*(.88+.1*step(max(q.x,q.y),.46)+.1*h21(floor(p/1.2))); }
      else if(t<7.5){ float a=max(fwidth(p.x),fwidth(p.y))*.7+1e-4, fd=1.-smoothstep(.06,.26,a), pal=h21(floor(p/420.)+11.), rw=floor(s/.24), bx=x/.48+.5*mod(rw,2.); vec2 id=vec2(floor(bx),rw), q=vec2(fract(bx),fract(s/.24)); float h=h21(id), o=abs(x)-hw; // laid with small stones, grey, yellow or red by the quarter
        vec3 c1=t<6.5?vec3(.56,.53,.47):vec3(.51,.47,.40), c2=pal<.35?vec3(.55,.33,.25):pal<.6?vec3(.62,.51,.29):vec3(.41,.40,.38); float mo=t<6.5?step(.5,fract(s/3.6))*step(.75,o)*step(o,1.95)+step(.5,fract(floor(o/.24)*.5))*step(o,.8)*.0:step(.70,h)*.5; c=mix(c1,c2,mo*(.35+.45*step(.35,pal)))*(.86+.20*n);
        c*=1.+(h-.5)*.26*(.25+.75*fd); c*=1.-.30*max(li(min(q.x,1.-q.x)*.48,.010,a),li(min(q.y,1.-q.y)*.24,.010,a)); c=mix(c,vec3(.52,.43,.31),smoothstep(.55,.8,vn(p*.7+4.))*.38); c*=1.-.45*smoothstep(.16,.0,o+.02)*step(-.5,o);
        if(t>6.5){ float kb=ar(abs(o-.16)-.13,a); c=mix(c,vec3(.60,.58,.53)*(.88+.16*g)*(1.-.35*li(min(fract(s),1.-fract(s)),.02,a)),kb); } // the kerb, stone by stone
        if(t<6.5){ float kb=1.-step(.42,abs(abs(x)-hw-.1)); c=mix(c,mix(vec3(.78,.55,.10),vec3(.82,.80,.74),step(.5,fract(s/2.4)))*(1.-.42*smoothstep(.45,.8,vn(vec2(s*1.7,x*6.)))),kb*step(5.,min(vE.x,vE.y))); } }
      else if(t<8.5){ c=vec3(.66,.63,.57)*(.82+.2*n+.1*g); c*=.93+.07*step(.06,fract(s/6.)); }
      else { c=mix(vec3(.24),vec3(.30),n)*(.93+.1*g); float w=ln(x,.45)*step(fract(s/50.),.6); w=max(w,ln(abs(x)-hw+1.,.45)); c=mix(c,vec3(.85),w*.8); }
      diffuseColor.rgb=c;`,
    fEmit: '', flat: wall, snow: wall ? 'diffuseColor.rgb*=1.-.22*uWx.x;' : `{ float sn=snowAt(vW); if(sn>.004){ // wheels keep two dark tracks open in every lane
      float x=vR.x, hw=vR.z, t=vR.w, d; if(t<1.5){ float N=max(1.,floor((2.*hw-.6)/3.3+.03)), lw=(2.*hw-.7)/N, q=fract((x+hw-.35)/lw); d=(abs(abs(q-.5)-.24)*lw)/.60-step(abs(q-.5),.24)*.42*vn(vec2(floor((x+hw-.35)/lw)*7.,vR.y*.03)); } else if(t<2.5) d=min(abs(abs(x)-hw*.5-.72),abs(abs(x)-hw*.5+.72))/.5; else if(t>4.5&&t<5.5) d=.55+1.1*vn(vW.xz*.32); else d=9.;
      d+=(t<2.5?vn(vec2(x*1.3+4.,vR.y*.11))*.75+vn(vec2(x*3.,vR.y*.5))*.35-.5:vn(vW.xz*.6)-.5)*.9; float open=(1.-smoothstep(.7,1.35,d))*.92; vec3 slush=diffuseColor.rgb*.8+vec3(.05); diffuseColor.rgb=white(mix(diffuseColor.rgb,slush,sn),vW,1.,1.-open); mir2*=1.-sn*(1.-open); } }`
  }, wall ? 'wall' : 'road');
}

// ---------------------------------------------------------------- the landmarks' own walls and roofs
// 11 Erbil brick, 12 the minaret's patterned brick, 13 mirror glass, 13.25 glazed hall, 14 stone with tall arched windows, 15 corrugated vault, 16 flats with balconies, 17 mall panels, 18 rows of seats, 19 patterned dome, 20 plain but floodlit, 21 water, 22 falling water;  flags: -2 glows after dark, -3 chasing lights
// an opening in a wall, with depth, a frame, curtains, a reveal the sun reaches into, and the street in the glass.  q: metres from the middle of its foot line; ww half width; s0 sill, s1 head;
// arc: how fast the head falls to the sides (below 0: pointed); dep depth; r three random numbers; fc and fr colour and width of the frame; mx, my distance of the bars.  gives back how much of the pixel is glass
const HOLE = `
vec3 gQ=vec3(0.,0.,1.),gT=vec3(1.,0.,0.); float gA=.01;
float hd(float x,float s1,float arc){return s1-abs(arc)*pow(x,arc<0.?1.6:2.);}
float hole(inout vec3 c,vec2 q,float ww,float s0,float s1,float arc,float dep,vec3 r,vec3 fc,float fr,float mx,float my){
  float a=gA, day=1.-uNight, ax=abs(q.x), op=ar(max(ax-ww,max(s0-q.y,q.y-hd(ax,s1,arc))),a); if(op<.004) return 0.;
  vec3 V=normalize(vW-uCam); vec2 p=q+clamp(vec2(dot(V,gT),V.y)/max(.2,-dot(V,gQ))*dep,-dep*2.2,dep*2.2)*(1.-smoothstep(.09,.28,a)); float px=abs(p.x), d=max(px-ww,max(s0-p.y,p.y-hd(px,s1,arc))), ins=ar(d,a), lz=dot(uSun,gQ);
  vec3 rv=c*(p.y<s0?1.04:px>ww?.50+.55*max(0.,dot(uSun,-gT*sign(p.x)))*day:.36); vec2 ls=p+vec2(dot(uSun,gT),uSun.y)/max(lz,.16)*dep; float su=lz>0.?ar(max(abs(ls.x)-ww,ls.y-hd(min(abs(ls.x),ww),s1,arc)),.04+a):0.;
  float f=ar(-d-fr,a); if(mx>0.) f=max(f,li(abs(fract(p.x/mx+.5)-.5)*mx,fr*.45,a)); if(my>0.) f=max(f,li(abs(fract((p.y-s0)/my+.5)-.5)*my,fr*.45,a));
  float ki=fract(r.y*29.7), cw=fract(r.y*7.31), cv=ki<.24?ar(mix(s0,s1,cw*.7+.2)-p.y,a):ki<.60?ar(ww*(.95-.7*cw)-px,a):0.; vec3 cc=mix(vec3(.80,.76,.68),vec3(.52,.55,.55),step(.6,r.z));
  cc*=ki<.24?.86+.14*mix(.5,step(.5,fract(p.y/.11)),1.-smoothstep(.02,.06,a)):.74+.26*mix(.6,abs(sin(p.x*21.+r.x*9.)),1.-smoothstep(.03,.09,a)); vec3 g=mix(vec3(.030,.038,.046),cc*(.30+.34*su*day),cv*.9);
  c=mix(c,mix(rv,mix(g,fc*(.52+.5*su),f),ins),op); vec3 R=reflect(V,normalize(gQ+(r-.5)*.07)); R.y=.05+abs(R.y)*.55; float gz=pow(1.-min(1.,abs(dot(V,gQ))),3.), bd=smoothstep(.16,.10,abs(fract((p.x*.8+p.y*.55)*.31+r.x*3.)-.5)), pg=op*ins*(1.-f);
  mir+=mix(uSkyA*vec3(.46,.41,.35),skyc(normalize(R)),.45+.4*bd)*pg*(.19+.10*bd+.45*gz)*(1.-.6*cv); return pg; }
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
            if(k>11.2&&k<11.35){ // the tall fronts of the Citadel: slits along the top, small vents, a row of arched windows, brick diamonds, little square holes lower down
              float t=H-y, bw=2.0+.6*fract(sd*7.3), id=floor(u/bw), z=(fract(u/bw)-.5)*bw, pg=0.; vec3 r=vec3(h21(vec2(id,sd*71.)),h21(vec2(id*3.,sd*37.)),h21(vec2(id,sd*13.+4.))); c=mix(c,c*vec3(.84,.79,.75),smoothstep(.42,.72,fb(vec2(u*.3,y*.2)+sd*60.))*.55); c=mix(c,c*vec3(1.14,1.12,1.08),smoothstep(.55,.8,vn(vec2(u*.22,y*.35)+sd*33.))*.6); c*=1.-.24*smoothstep(.5,.85,vn(vec2(u*1.9,y*.12)+sd*20.))*smoothstep(6.,.3,t);
              if(sd>.12){ float gu=fract(u/2.7)*2.7; c*=1.-.55*ar(abs(fract(u/.22)-.5)*.22-.05,a)*ar(abs(t-.75)-.36,a)*ar(abs(gu-1.35)-1.05,a)*step(.35,fract(sd*5.7)); c*=1.-.25*li(abs(t-1.28),.035,a);
                c=mix(c,vec3(.06,.045,.035),ar(max(abs(z)-.12,abs(t-2.05)-.21),a)*step(.2,r.y)*.9); float ac=r.z>.45?-1.9:0., ww=.33+.07*fract(sd*11.); c*=1.-.22*li(abs(max(abs(z)-ww-.16,abs(t-3.95)-1.12)),.03,a)*step(.16,r.x);
                if(r.x>.16) pg=hole(c,vec2(z,y),ww,H-4.85,H-3.05,ac,.26,r,vec3(.19,.14,.10),.045,ww,.45); c*=1.-.28*li(abs(t-5.3),.04,a);
                vec2 q=vec2(u,y)/.62; float on=ar(abs(t-6.15)-.52,a)*step(.4,fract(sd*3.1)); c*=1.+on*.24*(max(li(abs(fract(q.x+q.y)-.5),.13,a/.62),li(abs(fract(q.x-q.y)-.5),.13,a/.62))-.45);
                if(H>8.&&r.y>.25) c=mix(c,vec3(.055,.04,.03),ar(max(abs(z)-.19,abs(t-7.7)-.24),a)*.92);
              } else { float gu=mod(u,13.)-6.5, cz=(fract(gu/1.15)-.5)*1.15; if(abs(gu)<2.3) pg=hole(c,vec2(cz,y),.27,H-3.3,H-1.9,-1.9,.5,r,vec3(.10),.0,0.,0.); }
              c=mix(c,vec3(.56,.47,.36)*(.7+.5*vn(vec2(u*2.,y*3.))),smoothstep(.9,-.5,y-3.2+1.6*vn(vec2(u*.5,sd*9.)))*.55); glowW=pg*step(.78,r.y)*.7; glowC=vec3(1.,.68,.36); }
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
            float pg=hole(c,vec2(z,y),.80,1.3,h1,-1.5,.34,r,vec3(.27,.22,.16),.055,.8,0.), sp=ar(.40-abs(fy-.90)*3.5,a)*step(y,h1-1.5)*step(2.2,y); vec3 pc=vec3(.30,.25,.18)*(.7+.5*step(.12,abs(fract(z/.8)-.5))); c=mix(c,pc,pg*sp); mir*=1.-.85*pg*sp;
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
                if(r.z>.72){ float cl2=floor((z+1.4)/.55), h3=h21(vec2(cl2,fl2+bay*7.)), dn=.55+.45*h3; vec3 lc=.50+.28*cos(6.283*(h3*3.+vec3(0.,.33,.67))); float ld=ar(max(abs(fract((z+1.4)/.55)-.5)*.55-.21,max(1.98-dn-yy,yy-1.98)),a)*step(-1.4,z)*step(z,1.35); c=mix(c,lc*(.35+.55*lz),ld*op); mir*=1.-ld; pg*=1.-ld; } // washing on the line
                if(kd<.58){ c=mix(c,wl*(1.06-.10*step(.5,fract(yy/.25))),rl); mir*=1.-rl; pg*=1.-rl; } else if(kd<.80){ float b2=li(abs(fract(z/.13)-.5)*.13,.012,a)*rl; c=mix(c,vec3(.09),b2); mir*=1.-b2; } else { c=mix(c,c*.5+vec3(.10,.16,.17),rl*.6); mir+=skyc(vec3(0.,.35,0.)+gN*.4)*rl*.10; }
                c=mix(c,vec3(.55,.55,.53)*(.5+.6*lz),hr*.9); mir*=1.-hr; } }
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
            else if(k<21.5){ c=water(c,vW.xz,mir); mir+=vec3(.02,.34,.42)*uNight*step(.5,sd)*(.62+.38*vn(vW.xz*.7+uTime*.25)); } // pools and channels, some with lamps under the water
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
          c*=1.-.26*st; c=mix(c,vec3(.52,.43,.31),smoothstep(.5,.8,n)*.32); }
        else if(vH>-1.5&&k>36.5) c=bloom(c,vW,gQ,gA); else if(vH>-1.5&&k>33.5){ float x=vB.x,y=vB.y,a=gA,f1=1.-smoothstep(.03,.16,a); // tanks and cooling machines on the roofs
          if(k<34.5){ if(abs(gN.y)<.6){ float r=abs(fract(y/.26)-.5)*.26; c*=1.-.34*f1*smoothstep(.045,.0,r)+.14*f1*smoothstep(.09,.13,r); c*=1.-.20*smoothstep(.5,.85,vn(vec2(x*5.,y*.5)+vW.xz*.2)); } c=mix(c,c*vec3(.62,.55,.48),smoothstep(.55,.85,vn(vW.xz*.9+vW.y))*.35); }
          else if(k<35.5){ c*=1.-.42*f1*step(.45,fract(y*9.5))*step(.14,y); c*=1.-.35*li(abs(fract(x/1.1)-.5)*1.1,.02,a); c*=.92+.14*n; }
          else { vec2 q=vec2((fract(x/1.0+.5)-.5)*1.0,y); float d=length(q),t=atan(q.y,q.x); c*=1.-.72*(1.-smoothstep(.29,.29+a,d)); c+=.10*f1*step(d,.28)*smoothstep(.1,.5,sin(t*5.+d*6.))+.16*(1.-smoothstep(.05,.05+a,d)); c*=1.-.3*li(abs(d-.32),.015,a); } }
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
          c*=1.+.10*ar(.13-abs(y-fl*fh),a)*step(.35,q3)*step(1.,fl)-.20*ar(abs(y-fl*fh+.20)-.07,a)*step(.35,q3)*step(1.,fl); // a ledge at each floor, and its shade
          if(q1>.35) c=mix(c,c*vec3(.66,.64,.62),ar(y-.62,a)); c*=1.-.22*smoothstep(.55,.95,vn(vec2(u*3.1,y*.22)+sd*20.))*smoothstep(2.6,.2,dc); // a dark foot; what the rain washed down from the top
          { float bd=bw*.5-abs(px), bi=floor(u/bw+.5), on=step(h21(vec2(bi+sd*19.,7.)),.17)*step(y,H-.5)*step(.25,y); c*=1.-.30*on*ar(abs((px>0.?-bd:bd)-.07)-.05,a); c=mix(c,vec3(.50,.49,.46),on*li(bd,.04,a)*.9); } // a drainpipe
          // the window: an opening with depth, frame, curtains, and the street in the glass
          float s0=q3>.84?.30:.98, s1=2.52+.22*q2, has=step(k<.5?.17:.05,r)*step(fl*fh+s1+.34,H)*step(k>1.5&&k<2.5?fh+.9:-9.,y), ww=(.56+.34*q1)*(k<.5?1.:1.12)*mix(1.,.62,step(.86,r)), arc=q3<.16?.42/ww:0.;
          vec3 Tg=vec3(gN.z,0.,-gN.x); Tg*=dot(dFdx(vW),Tg)*dFdx(u)+dot(dFdy(vW),Tg)*dFdy(u)<0.?-1.:1.; vec2 of=clamp(vec2(dot(V,Tg),V.y)/max(.2,-dot(V,gN))*.19,-.42,.42)*(1.-smoothstep(.07,.2,a));
          float dO=max(abs(px)-ww,max(s0-py,py-(s1-arc*px*px))), op=ar(dO,a)*has; vec2 pp=vec2(px,py)+of; float dP=max(abs(pp.x)-ww,max(s0-pp.y,pp.y-(s1-arc*pp.x*pp.x))), pa=op*ar(dP,a), lz=dot(uSun,gN), day=1.-uNight;
          if(q2>.42) { c=mix(c,c*1.10+.05,ar(dO-.13,a)*has); c*=1.-.24*has*ar(abs(dO-.16)-.025,a); } // stone round it
          c=mix(c,c*1.12+.06,has*ar(max(abs(px)-ww-.12,abs(py-s0+.06)-.05),a)); c*=1.-.34*has*ar(max(abs(px)-ww-.10,abs(py-s0+.18)-.06),a); // the sill and its shade
          c*=1.-.20*has*step(py,s0-.1)*smoothstep(ww+.05,ww-.2,abs(px))*smoothstep(.42,.8,vn(vec2(u*7.,y*.5)+sd*3.))*smoothstep(-.4,s0,py); // and the dirt that runs down from it
          if(op>.004){
            vec3 rv=c*(pp.y<s0?1.04:abs(pp.x)>ww?.50+.55*max(0.,dot(uSun,-Tg*sign(pp.x)))*day:.36), fc=q1<.5?vec3(.74,.73,.69):q1<.78?vec3(.20,.115,.06):vec3(.36,.37,.38);
            vec2 ls=pp+vec2(dot(uSun,Tg),uSun.y)/max(lz,.16)*.19; float su=lz>0.?ar(max(abs(ls.x)-ww,ls.y-s1),.04+a):0.;
            float e=-dP, fr=max(ar(e-.055,a),li(abs(pp.x),.028,a)); if(q2>.5) fr=max(fr,li(abs(pp.y-s1+.52),.024,a)*step(1.6,s1-s0));
            float cw=fract(r2*7.31), ki=fract(r2*29.7), cv=ki<.22?ar(mix(s0,s1,cw*.8)-pp.y,a):ki<.72?ar(ww*(.95-.80*cw)-abs(pp.x),a):0.; vec3 cc=mix(vec3(.80,.76,.68),mix(vec3(.62,.40,.30),vec3(.42,.52,.56),step(.5,fract(r*31.))),step(.72,fract(r*17.)));
            cc*=ki<.22?.86+.14*mix(.5,step(.5,fract(pp.y/.11)),1.-smoothstep(.02,.06,a)):.74+.26*mix(.6,abs(sin(pp.x*21.+r*9.)),1.-smoothstep(.03,.09,a)); vec3 gl=mix(mix(vec3(.030,.038,.046),vec3(.085,.085,.08),smoothstep(s1,s0,pp.y)),cc*(.30+.34*su*day),cv*.92);
            c=mix(c,mix(rv,mix(gl,fc*(.52+.5*su),fr),ar(dP,a)),op); vec3 R=reflect(V,normalize(gN+(vec3(r,r2,ki)-.5)*.09)); R.y=.05+abs(R.y)*.55; float gz=pow(1.-min(1.,abs(dot(V,gN))),3.), band=smoothstep(.16,.10,abs(fract((pp.x*.8+pp.y*.55)*.42+r*3.)-.5)); float pg=pa*(1.-fr);
            float ln=pp.y+of.y*2.-s0-(s1-s0)*(.30+.22*fract(r2*3.7))-.20*step(.5,fract((pp.x+of.x*3.)*.42+r2*5.)), hz=smoothstep(-a-.05,a+.05,ln)*step(-.35,V.y)+step(V.y,-.35)*(.55+.45*smoothstep(-.02-a,.02+a,ln)); mir+=mix(uSkyA*vec3(.36,.29,.21)*(.8+.4*fract(r2*17.)),skyc(normalize(R)),hz*(.72+.28*band))*pg*(.15+.09*band+.45*gz)*(1.-.62*cv); glowW=pg*step(.62,r2)*mix(1.,.62,cv)*(.50+.62*smoothstep(s0,s1,pp.y))*(1.-.35*ar(length((pp-vec2(ww*(r-.5),s0+.25))*vec2(1.,.7))-.42,.08)*step(.5,q1)); glowC=mix(vec3(1.,.66,.30),vec3(1.,.86,.62),r)*mix(vec3(1.),cc*1.25,cv);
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
            if(band>.5){ float m=li(bw*.5-abs(z),.035,a)*step(.74,yy)*step(yy,2.74); c=mix(c,vec3(.24,.25,.27),m); mir*=1.-m; pg*=1.-m; } }
          glowW=pg*step(.66,r.y)*(.45+.5*r.x); glowC=mix(vec3(1.,.62,.28),vec3(1.,.86,.66),r.x);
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
        if(k<14.5||(k>15.5&&k<17.5)||(k>19.5&&k<20.5)){ c*=mix(.62,1.,smoothstep(0.,2.6,y)); if(y>H-.25) c*=1.12; }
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
// aP: 0 bark, 1 the inside of a crown, 10 a spray of leaves, 11 of needles (aC = u, v, which), 13 a cypress, 14 a bush in bloom, 15 a street tree's bark, now and then limed white at the foot
const FOLIAGE = `
varying vec3 vT,vNo;uniform vec3 uSun;
float spray(vec2 g,out float v){ float m=0.; v=.8; for(int i=0;i<3;i++){ vec2 q=g+float(i)*vec2(.5,.37), c=floor(q), f=fract(q)-.5; float h=h21(c+float(i)*17.), t=h*6.283; f-=(vec2(fract(h*5.7),fract(h*9.1))-.5)*.3; f=vec2(f.x*cos(t)+f.y*sin(t),f.y*cos(t)-f.x*sin(t)); float e=length(f*vec2(1.85,4.0+3.*f.x)), k=1.-smoothstep(.88,1.,e); if(k>m){ m=k; v=.62+.50*fract(h*13.)+.30*(1.-smoothstep(.0,.06,abs(f.y))); } } return m; }
vec3 foliage(){ if(!gl_FrontFacing&&(vP<9.5||vP>11.5)) discard; vec3 o=vO.xyz; float s=vO.w, fw=max(max(fwidth(o.x),fwidth(o.y)),fwidth(o.z)), day=1.-uNight; vec3 V=normalize(vW-cameraPosition);
  if(vP<.5||vP>14.5){ float b=vn(vec2((o.x+o.z)*17.+s,o.y*2.3))*.6+vn(vec2((o.x-o.z)*31.,o.y*6.))*.4; vec3 c=vC*(.55+.85*b); if(vP>14.5&&fract(s*3.7)<.26) c=mix(c,vec3(.72,.71,.66)*(.82+.25*b),step(o.y,1.12+.08*vn(vec2((o.x+o.z)*20.,s)))); return c; }
  if(vP>13.5) return bloom(vT,o+s,vNo,fw)*mix(.55,1.1,smoothstep(.0,.6,o.y));
  float back=pow(max(dot(V,uSun),0.),3.)*day, rim=abs(dot(normalize(vNormal),mat3(viewMatrix)*V)); vec3 c;
  if(vP>12.5){ float t=atan(o.z,o.x), e=vn(vec2(t*6.+s,o.y*1.5))*.5+vn(vec2(t*17.,o.y*4.2+s))*.5; if(rim<.62&&e<(.62-rim)*.98) discard; c=vC*vT*(.34+1.22*smoothstep(.25,.75,e)); }
  else if(vP>9.5){ vec2 q=vC.rg*2.-1.; float r=length(q); if(r>1.1) discard; float k=floor(vC.b*255.+.5), v=.9, m, hue=fract(s*.37); vec2 g=q*3.5+k*vec2(1.7,2.3); if(r>.72+.42*vn(g*.9+k)) discard; float w=fwidth(g.x)+fwidth(g.y);
    if(vP>10.5){ vec2 a=fract(g*.8)-.5; float h=h21(floor(g*.8)), t=atan(a.y,a.x)*7.+h*9., l=length(a); m=w>.7?step(.42,w>1.8?vn(g*.9):vn(g*1.4)):step(abs(fract(t*.9)-.5),.17+.13*(1.-l*2.))*step(l,.56); v=.7+.6*l+.25*h; c=mix(vec3(.066,.135,.036),vec3(.095,.165,.050),hue); }
    else {
    #ifdef LOW
      m=step(.38,vn(g*1.3)*.75+vn(g*2.6)*.25);
    #else
      m=w>.8?step(.38,w>1.8?vn(g*.9):vn(g*1.3)*.75+vn(g*2.6)*.25):spray(g,v);
    #endif
      c=mix(vec3(.100,.196,.034),vec3(.142,.212,.044),hue); }
    if(m<.5) discard; c*=vT*v*mix(.66,1.24,smoothstep(2.1,5.4,o.y)); back*=1.6; }
  else { vec3 p=o+vec3(s,0.,0.); float f1=1.-smoothstep(.05,.16,fw), l=v3(p*3.1),
  #ifdef LOW
    m=vn(p.xz*9.5+p.y*vec2(7.,-9.)),
  #else
    m=v3(p*9.5+7.),
  #endif
    e=l*.5+m*.5; if(rim<.70&&e<(.70-rim)*.98) discard; c=vC*(.46+.95*smoothstep(.25,.75,mix(l,e,f1))); c=mix(c,c*vec3(1.30,1.16,.74),smoothstep(.55,.8,m)*.6*f1);
  #ifndef LOW
    if(fw<.07){ vec3 n=abs(vNo); float v, k=spray((n.y>max(n.x,n.z)?p.xz:n.x>n.z?p.zy:p.xy)*3.3,v); c*=mix(1.,mix(.46,1.15*v,k),1.-smoothstep(.03,.07,fw)); }
  #endif
     }
  return c*(1.+back*vec3(1.1,.85,.1)); }
`;
// palm fronds: a flat strip each, cut into leaflets
const PALM = `if(vP<.5&&vO.y<5.6){ float t=atan(vO.z,vO.x)*1.5915, y=vO.y*3.4, fw=fwidth(y); vec2 q=abs(fract(vec2(t*.8+y*.5,t*.8-y*.5))-.5); float e=max(q.x,q.y); diffuseColor.rgb*=mix(.86,(.72+.55*(1.-smoothstep(.0,.42,e)))*(1.-.55*smoothstep(.38,.48,e)),1.-smoothstep(.15,.6,fw))*(.8+.35*vn(vec2(t*4.,y))); }
if(vP>.5&&vP<1.5){ float r=length(vO.xz), t=atan(vO.z,vO.x)*2.5464791, w=(t-floor(t+.5))*.3926991*r, aw=abs(w), q=(r-aw*.62)*9., d=abs(fract(q)-.5), fw=fwidth(q); if(aw>.028&&fw<1.1&&d>.36+.10*smoothstep(.1,0.,aw)-aw*.10) discard; diffuseColor.rgb*=(.62+.75*smoothstep(.02,.5,aw))*(1.-.35*smoothstep(.12,.36,d)*(1.-smoothstep(.4,1.,fw))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.44,.20),step(aw,.03)*.8); }
`;
// cars: the body is a smooth shell, everything on it is drawn here in metres, so it stays sharp at any size.  aP 1 body, 5 the part with the windows, 6 wheels, 7 plain glass
const CARF = `
vec3 carE=vec3(0.); float carL=0.;
// what a car mirrors: sky, a line of houses and trees, the road
vec3 street(vec3 R,float day){ vec3 road=vec3(.20,.185,.16)*(day*.8+.06), s=skyc(vec3(R.x,max(R.y,.02),R.z));
  #ifdef LOW
  return mix(road,s,smoothstep(-.12,.10,R.y));
  #else
  vec2 d=normalize(R.xz+1e-4); float h=.05+.13*vn(d*3.7+vW.xz*.011)+.11*smoothstep(.60,.66,vn(d*11.+vW.xz*.017)), k=vn(d*23.+vW.xz*.03); vec3 b=mix(vec3(.27,.225,.165),vec3(.10,.14,.07),step(.62,k))*(.65+.6*vn(vec2(k*9.,R.y*22.)))*(day*.85+.05)+vec3(1.,.72,.34)*uNight*.30*smoothstep(.70,.95,vn(d*37.+vW.xz*.05))*smoothstep(.0,.05,R.y);
  return mix(road,mix(b,s,smoothstep(h-.02,h+.02,R.y)),smoothstep(-.05,.01,R.y));
  #endif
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
    slab(t,c,o,v,vec3(x,yh-.42,z-.17),vec3(.22,.32,.065),seat); slab(t,c,o,v,vec3(x,yh+.01,z-.19),vec3(.12,.07,.04),seat);
    float some=K<.5?(s>0.?1.:step(.62,h)):step(uK7.z>.3?.45:.86,h); if(some*dr>.5){ vec3 sh=h<.3?vec3(.52,.52,.50):h<.55?vec3(.10,.17,.32):h<.8?vec3(.06,.065,.07):vec3(.20,.055,.05); if(K<.5&&s>0.) sh=sd.z<.4?vec3(.50,.51,.50):sd.z<.7?vec3(.12,.20,.34):vec3(.09,.09,.10);
      hit(t,c,o,v,vec3(x,yh-.27,z+.01),vec3(.225,.135,.115),sh); slab(t,c,o,v,vec3(x,yh-.52,z),vec3(.175,.25,.10),sh); hit(t,c,o,v,vec3(x,yh,z+.03),vec3(.078,.115,.10),vec3(.44,.27,.18)); hit(t,c,o,v,vec3(x,yh+.045,z+.005),vec3(.084,.095,.105),vec3(.022,.017,.014)); if(K<.5&&s>0.){ hit(t,c,o,v,vec3(x-.19,yh-.38,z+.24),vec3(.05,.07,.22),sh); hit(t,c,o,v,vec3(x+.19,yh-.38,z+.24),vec3(.05,.07,.22),sh); } } } }
  vec3 wn=vec3(0.,.42,-.907), wc=vec3(sx,yh-.36,hz+.46); float wt=dot(wc-o,wn)/dot(v,wn), wr=abs(length(o+v*wt-wc)-.175); if(wt>0.&&wt<t&&wr<.017) c=vec3(.035);
  return c; }
#endif
void car(inout vec3 c){
  vec3 o=vO, n=normalize(vN); float ax=abs(o.x), a=max(max(fwidth(o.x),fwidth(o.y)),fwidth(o.z))*.6+1e-4, day=1.-uNight, gl=0., sh=0.;
  vec3 N=normalize(normalize(vNormal)*mat3(viewMatrix)), V=normalize(vW-cameraPosition);
  if(vP>5.5&&vP<6.5){ // tyre and rim
    vec2 q=o.zy-vec2(uWh.x,uWh.w), q2=o.zy-vec2(uWh.y,uWh.w), q3=o.zy-vec2(uWh.z,uWh.w); if(dot(q2,q2)<dot(q,q)) q=q2; if(dot(q3,q3)<dot(q,q)) q=q3; float r=uK0.z, d=length(q)/r, e=a/r, t=atan(q.y,q.x);
    c=vec3(.020,.020,.022); if(abs(n.x)>.5){ c*=1.+.9*li(abs(d-.84),.02,e); float K=uKg.w, rim=ar(d-.685,e), E=e*3.+.03; c*=1.+.5*li(abs(d-.93),.012,e);
      if(K>3.5){ float s1=max(li(abs(fract(t*1.5915+d*.9)-.5)*d*.63,.012,e),li(abs(fract(t*1.5915-d*.9)-.5)*d*.63,.012,e)), on=max(max(s1,ar(d-.17,e)),ar(.70-d,e)); if(on<.4) discard; c=mix(vec3(.40,.41,.43),c,ar(.78-d,e)); c=mix(c,vec3(.16,.16,.17),ar(d-.17,e)); }
      else { vec3 al=vec3(.50,.51,.53), gap=mix(vec3(.018),vec3(.15,.145,.14)*(.8+.3*sin(d*90.)*(1.-smoothstep(.0,.03,e))),ar(abs(d-.36)-.19,e)); float sp; // a brake disc shows between the spokes
        if(K<.5){ float g=abs(fract(t*.79577)-.5)*2.; sp=smoothstep(-E,E,(g-.52)+(.24-abs(d-.45))*.25)*smoothstep(-E,E,.16-abs(g-.78)+.15+.12*(d-.4)); sp=smoothstep(.35-E,.35+E,.5+.5*cos(t*5.)+.22*(1.-d)-.14)*(1.-.9*smoothstep(.06+E*.4,.0,abs(fract(t*.79577+.5)-.5))*step(.26,d)); }
        else if(K<1.5){ al=vec3(.34,.35,.36); sp=1.-ar(length(vec2(fract(t*1.2732)-.5,(d-.50)*1.9))-.17,E*.6); gap=vec3(.02); }
        else if(K<2.5) sp=smoothstep(.42-E,.42+E,.5+.5*cos(t*10.)+.3*(.5-d)); else sp=smoothstep(.40-E,.40+E,.5+.5*cos(t*6.)+.10);
        sp=max(max(sp,ar(.605-d,e)),ar(d-.20,e)); vec3 m=mix(gap,al*(.62+.55*smoothstep(.15,.68,d))*(1.+.25*sin(t+o.y*2.)),sp); m*=1.-.45*li(abs(d-.60),.012,e); m=mix(m,vec3(.17,.17,.18),ar(d-.105,e)); m*=1.-.7*ar(length(vec2(fract(t*.79577)-.5,(d-.155)*3.))-.10,e*2.)*step(.11,d)*step(d,.2); // bolts
        c=mix(c,m,rim); sh=.8*rim*sp; } }
    else { c*=1.-.45*step(.6,fract(t*18.))*(1.-smoothstep(.01,.06,e))*step(.02,abs(fract(o.x*18.)-.5)); }
  } else if(vP>8.5){ c*=.80+.30*vn(o.xz*3.)+.22*vn(o.xz*19.); } // a load of sand
  else if(vP>7.5){ float b=o.y/.19, L=abs(n.x)>.5?o.z:o.x; c*=(.74+.40*h21(vec2(floor(b),floor(L/1.08+.52)+n.x)))*(.80+.40*vn(vec2(L*2.,o.y*34.)))*(1.-.65*li(abs(fract(b)-.5)*.19-.087,.008,a)); } // boards
  else if(vP>6.5) { c=vec3(.022,.028,.032); gl=1.; }
  else if(vP>4.5){ // windows, pillars, roof
    float y0=uK4.x,y1=uK4.y,h=clamp((o.y-y0)/(y1-y0),0.,1.),hw=mix(uK4.z,uK4.w,h),zf=mix(uK3.y,uK3.w,h),zr=mix(uK3.x,uK3.z,h);
    float lw=length(vec2(uK3.y-uK3.w,y1-y0)), lr=length(vec2(uK3.z-uK3.x,y1-y0)), md=(uK3.z+uK3.w)*.5-o.z; // up along the glass, so that upright ones come out as clean as sloping ones
    float dW=max(max(ax-hw+.085,md),max(.07-h*lw,(h-1.)*lw+.03+.045*lw)), dR=max(max(ax-hw+.10,-md),max(.09+.42*step(.5,uK6.w)-h*lr,(h-1.)*lr+.05+.045*lr)), dS=max(max(max(y0+.045-o.y,o.y-y1+uK7.z),max(o.z-zf+.13,zr+.15-o.z)),hw-.07-ax);
    float d=min(dW,min(dR,dS)), pil=max(li(abs(o.z-uK1.y),.035,a),uK6.w>0.?li(abs(fract(o.z/uK6.w)-.5)*uK6.w,.04,a):li(abs(o.z-uK1.z),.03,a)*uK6.y); gl=ar(d,a)*(1.-pil*step(dS,min(dW,dR)));
    c=mix(c,vec3(.016),max(li(abs(d-.006),.014,a),ar(dS,a)*pil)); c=mix(c,vec3(.52,.53,.55),li(abs(o.y-y0-.022),.008,a)*step(dS,.05)*step(uK3.x+.25,o.z)*step(o.z,uK3.y-.25)*uK2.w); c*=1.-.40*li(abs(ax-uK4.w*.83),.009,a)*step(uK3.z,o.z)*step(o.z,uK3.w);
    float rf=max(ax-uK4.w*.62,abs(o.z-uK3.w+.42)-.24); if(uK6.x>.5&&h>.8){ gl=max(gl,ar(rf,a)); c=mix(c,vec3(.02),li(abs(rf),.012,a)); }
    vec3 in_=vec3(.012,.013,.014); if(dW<dR&&dW<dS){ in_=mix(in_,vec3(.052,.050,.047),smoothstep(.42,.50,1.-h)); vec2 s=vec2(ax-uK4.w*.52,(1.-h)*lw-.16); in_=mix(in_,vec3(.060,.056,.050),ar(length(max(abs(s)-vec2(.09,.03),0.))-.06,a+.01)*.8); } else if(dR<dS) in_=mix(in_,vec3(.045,.043,.040),smoothstep(.45,.6,1.-h)*.8);
    #ifndef LOW
    if(gl>.01&&a<.03){ vec3 k=inside(o,normalize(vE),fract(vC*vec3(7.13,17.7,29.3)+vC.brg*3.7)); k*=dW<dR&&dW<dS?1.25:dR<dS||o.z<uK1.y?.55:.95; in_=mix(k,in_,smoothstep(.012,.03,a)); if(dW<dR&&dW<dS) in_=mix(in_,vec3(.012,.020,.030),smoothstep(.80,.92,h)*.8); else if(dR<dS) in_=mix(in_,in_*.5+vec3(.02,.008,.004),li(abs(fract(o.y/.045)-.5)*.045,.004,a)*.6); }
    #endif
    if(uK7.z>.3){ carE+=(in_*2.2+vec3(.040,.032,.020))*gl*uNight*step(.0005,vB); if(o.z>uK3.w-.05&&o.y>y1-.36&&ax<.95&&n.z>.3){ vec2 q=vec2(o.x,o.y-y1+.21), g=floor(q/.034), u=floor(g/vec2(6.,1.)); float on=step(abs(q.y),.095)*step(ax,.86)*step(mod(g.x,6.),4.5)*step(.42,h21(vec2(g.x,g.y)*1.7+3.)+.25*step(1.5,abs(g.y))), dt=1.-smoothstep(.25,.5,length(fract(q/.034)-.5)); float b=ar(max(ax-.95,abs(q.y)-.14),a); in_=mix(in_,vec3(.012),b); gl=max(gl,b*.6); carE+=vec3(1.,.42,.04)*on*mix(.55,dt,1.-smoothstep(.01,.03,a))*(.7+uNight*.5); } }
    c=mix(c,in_,gl); sh=1.-gl;
  } else if(vP>.5&&vP<1.5){ sh=1.; float w=uK0.w, r=uK0.z, bl=uK1.w, sl=uK2.x;
    float dw=min(length(o.zy-uK0.xz),length(o.zy-uK0.yz)), sz=step(w*.70,ax), sd=smoothstep(.5,.75,abs(n.x)), arch=ar(dw-r*1.13,a)*sz;
    if(uK4.y>0.){
      float dl=max(max(li(abs(o.z-uK1.x),.008,a),li(abs(o.z-uK1.y),.008,a)),li(abs(o.z-uK1.z),.008,a))*step(sl+.05,o.y)*step(o.y,bl), z0=min(uK1.x,uK1.z), z1=max(uK1.x,uK1.z); dl=max(dl,li(abs(o.y-sl-.05),.008,a)*step(z0,o.z)*step(o.z,z1))*sd;
      dl=max(dl,li(abs(o.z-uK5.x+.50),.006,a)*sd*step(o.y,uK5.z+.06)); dl=max(dl,li(abs(o.z-uK5.y-.46),.006,a)*sd*step(o.y,uK5.w)); // bumpers
      float up=smoothstep(.55,.8,n.y), hx=w*.76-.06*smoothstep(uK3.y,uK5.x,o.z); dl=max(dl,up*uK2.y*max(li(abs(ax-hx),.008,a)*step(uK3.y,o.z)*step(o.z,uK5.x-.16),li(abs(o.z-uK5.x+.16),.008,a)*step(ax,hx))); dl=max(dl,up*uK2.z*max(li(abs(ax-w*.74),.008,a)*step(o.z,uK3.x),li(abs(o.z-uK5.y-.09),.008,a)*step(ax,w*.74)));
      c*=1.-.78*dl; c*=1.+.16*li(abs(o.y-bl+.20),.022,a)*sd-.14*li(abs(o.y-bl+.245),.022,a)*sd;
      c=mix(c,vec3(.014),ar(abs(o.z-uK3.y-.045)-.05,a)*step(ax,uK4.z-.03)*step(bl-.1,o.y)*uK2.w); // where the wipers lie
      float hd=min(max(abs(o.z-uK1.y-.15)-.075,abs(o.y-bl+.115)-.017),max(abs(o.z-uK1.z-.15)-.075,abs(o.y-bl+.115)-.017)); c=mix(c,vec3(.34,.35,.36),ar(hd,a)*sd*.9);
      c=mix(c,vec3(.022,.022,.023),ar(o.y-sl-uK6.z,a)); c=mix(c,vec3(.36,.30,.22),CARDIRT*smoothstep(sl+.34,sl,o.y)*(.6+.8*vn(vec2(o.z*2.+o.x,o.y*5.)))); if(uK2.w>.5){ c=mix(c,vec3(.75,.30,.03),ar(max(abs(o.z-uK1.x-.30)-.045,abs(o.y-bl+.20)-.013),a)*sd); if(o.x<0.) c*=1.-.6*li(abs(length(max(abs(vec2(o.z-uK0.x-r*.35,o.y-bl+.17))-.045,0.))-.035),.005,a)*sd; }
      if(uK7.w>1.5){ float b=ar(max(abs(o.y-.70)-.06,abs(o.z+.25)-.80),a)*sd; c=mix(c,mix(vec3(.03),vec3(.88,.88,.84),mod(floor(o.z/.08)+floor((o.y-.70)/.06),2.)),b); }
      float fz=uK5.x-o.z, rz=o.z-uK5.y; vec4 F=uKf, B=uKb;
      if(fz<.6){
        float g=max(ax-uKg.x-(o.y-uKg.y)*.45,abs(o.y-uKg.y)-uKg.z), gf=step(fz,.30); c=mix(c,mix(vec3(.010),vec3(.26,.27,.28),max(li(abs(fract(o.y/.042)-.5)*.042,.007,a),.6*li(abs(fract(o.x/.12)-.5)*.12,.005,a))*.8),ar(g,a)*gf); sh*=1.-.9*ar(g,a)*gf; c=mix(c,vec3(.50,.51,.53),li(abs(g),.014,a)*gf); c=mix(c,vec3(.62),ar(length(vec2(o.x,o.y-uKg.y))-.052,a)*gf);
        { float ly=o.y-sl-.115, lo=max(ax-w*.58+ly*.5,abs(ly)-.052); c=mix(c,vec3(.012)+.10*li(abs(fract((o.y+ax*.6)/.05)-.5)*.05,.004,a)+.10*li(abs(fract((o.y-ax*.6)/.05)-.5)*.05,.004,a),ar(lo,a)*gf); sh*=1.-.9*ar(lo,a)*gf; float fg=length(vec2(ax-w*.76,ly*1.15)); if(uK2.y>.5){ float s2=ar(max(abs(ax-w*.76)-.085,abs(ly)-.048),a)*step(fz,.45); c=mix(c,vec3(.014),s2); c=mix(c,vec3(.62,.64,.66),ar(fg-.036,a)*s2); c=mix(c,vec3(.25),li(abs(fg-.036),.006,a)*s2); carE+=vec3(1.,.93,.75)*ar(fg-.030,a)*s2*uNight*.8; } }
        float l=max(max(F.x-ax,ax-F.y),max(abs(o.y-uK5.z-(ax-F.x)*.12)-F.z,fz-F.w)), m=ar(l,a), k1=length(vec2(ax-mix(F.x,F.y,.30),o.y-uK5.z-.01)), k2=length(vec2(ax-mix(F.x,F.y,.66),o.y-uK5.z-.02));
        vec3 lc=mix(vec3(.17,.18,.20),vec3(.70,.73,.76),max(li(abs(k1-.050),.008,a),li(abs(k2-.044),.008,a))); lc=mix(lc,vec3(.55,.60,.66),max(ar(k1-.040,a),ar(k2-.034,a))); lc=mix(lc,vec3(.95,.97,1.),max(ar(length(vec2(ax-mix(F.x,F.y,.30)+.010,o.y-uK5.z-.022))-.014,a),ar(length(vec2(ax-mix(F.x,F.y,.66)+.010,o.y-uK5.z-.032))-.012,a))); float am=smoothstep(.40,.42,fz); lc=mix(lc,vec3(.72,.28,.04),am*.8); float led=ar(max(abs(l+.017)-.007,o.y-uK5.z-(ax-F.x)*.12+F.z*.25),a)*(1.-am); lc=mix(lc,vec3(1.),led); carE+=vec3(.95,.98,1.)*led*m*.55;
        c=mix(c,vec3(.02),li(abs(l),.010,a)); c=mix(c,lc,m); carE+=vec3(1.,.95,.82)*m*(1.-am)*(uNight*(.55+2.4*max(ar(k1-.05,a),ar(k2-.044,a)))+.05); sh*=1.-m*.3; }
      if(rz<.6){
        float l=max(max(B.x-ax,ax-B.y),max(abs(o.y-uK5.w)-B.z,rz-B.w)); if(uK7.w>.5&&uK7.w<1.5) l=min(l,max(ax-B.x,abs(o.y-uK5.w-B.z*.45)-.017)); float m=ar(l,a), in2=ar(max(max(B.x+.03-ax,ax-B.y+.12),abs(o.y-uK5.w+.02)-B.z*.38),a), rev=ar(max(max(B.x+.02-ax,ax-B.x-.10),abs(o.y-uK5.w+B.z*.55)-B.z*.28),a);
        vec3 lc=mix(vec3(.26,.006,.007),vec3(.62,.03,.02),in2); lc*=.80+.35*li(abs(fract(ax/.028)-.5)*.028,.006,a); float led=ar(abs(l+.022)-.008,a); lc=mix(lc,vec3(.95,.10,.07),led); lc=mix(lc,vec3(.62,.60,.58),rev); carE+=vec3(1.,.05,.03)*led*m*(1.-rev)*(.16+uNight*.9+vB*.8); c=mix(c,vec3(.02),li(abs(l),.010,a)); c=mix(c,lc,m); carE+=vec3(1.,.035,.02)*m*(1.-rev)*(.05+uNight*(.35+.8*in2)+vB*(1.1+1.8*in2));
        { float ly=o.y-sl-.075, lo=max(ax-w*.66-ly*.7,abs(ly)-.055); c=mix(c,vec3(.016)*(1.+1.5*step(.7,fract(ax/.16))),ar(lo,a)); sh*=1.-.8*ar(lo,a); c=mix(c,vec3(.45,.01,.01),ar(max(abs(ax-w*.76)-.075,abs(ly-.02)-.014),a)*uK2.y); } }
      float py=fz<.6?uK7.x:uK7.y, pl=max(ax-.255,abs(o.y-py)-.058); if((fz<.45||rz<.3)&&abs(n.z)>.3){ float tx=step(.34,fract(o.x/.062))*step(ax,.20)*step(abs(o.y-py),.030)*step(.02,abs(o.x+.03)); vec3 pc=mix(vec3(.80,.80,.77),vec3(.05),tx*(1.-smoothstep(.02,.05,a))); c=mix(c,vec3(.03),ar(pl-.012,a)); c=mix(c,pc,ar(pl,a)); }
    }
    c*=1.+.20*li(abs(dw-r*1.21),.030,a)*sz; if(arch>.5) discard; // an open arch, the wheel stands in it
    c=mix(c,vec3(.007),arch); c=mix(c,vec3(.010),smoothstep(-.35,-.7,n.y)); sh*=1.-arch;
  }
  carL=gl; vec3 R=reflect(V,N); vec3 rf=street(R,day); float f=pow(1.-clamp(dot(-V,N),0.,1.),4.), su=pow(max(0.,dot(R,uSun)),420.)*day*(1.-uWx.w);
  carE+=rf*(gl*(CARGLASS)+sh*(CARPAINT))+vec3(1.,.95,.86)*su*(gl*5.+sh*CARSUN);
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
// vehicles, trees, posts: per-instance paint applied where aP = 1, glow where aP = 2 (head) / 3 (tail)
export function propMat(o = {}) {
  const { cut, lit, leaf, car, snow = .94, ...rest } = o, own = leaf || car, deco = cut && !own; const Mt = rest.std ? T.MeshStandardMaterial : T.MeshLambertMaterial; delete rest.std;
  const m = new Mt({ color: 0xffffff, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, car || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute float iB;varying vec3 vC;varying float vP,vB;varying vec3 vW;'+(leaf ? 'varying vec4 vO;varying vec3 vT,vNo;' + SWAY : car ? 'varying vec3 vO,vN,vE;' : ''))
      .replace('#include <color_vertex>', `float aP=floor(aC.w*255.+.5);vC=aC.rgb;vP=aP;vB=iB;${leaf ? 'vO=vec4(position,seedOf(instanceMatrix));vNo=normal;vT=vec3(1.);' : car ? 'vO=position;vN=normal;{mat4 Q=modelMatrix;\n#ifdef USE_INSTANCING\nQ=Q*instanceMatrix;\n#endif\nvE=position-(cameraPosition-Q[3].xyz)*mat3(Q);}' : ''}\n#ifdef USE_INSTANCING_COLOR\nif(aP>.5&&aP<1.5||aP>4.5&&aP<5.5) vC=aC.rgb*instanceColor.rgb;${leaf ? 'vT=instanceColor.rgb;' : ''}\n#endif`)
      .replace('#include <begin_vertex>', leaf ? '#include <begin_vertex>\ntransformed+=sway(position,vP,vO.w);' : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vP,vB;varying vec3 vW;uniform float uTime,uNight,uCut;uniform vec3 uCar,uCam;'+(deco?'uniform vec3 uSkyA;':'')+NOISE+(leaf ? 'varying vec4 vO;\n' + V3 : car ? 'varying vec3 vO,vN;uniform vec3 uSun,uSkyA,uSkyB,uGlow;uniform vec4 uK0,uK1,uK2,uK3,uK4,uK5,uK6,uK7,uKf,uKb,uKg,uWh;varying vec3 vE;\n' + SKY.slice(0, SKY.indexOf('vec3 water(')) : ''))
      .replace('void main() {', (car ? 'float ar(float d,float a){return 1.-smoothstep(-a,a,d);}\nfloat li(float d,float w,float a){return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4));}\n' + CARF.replace('CARPAINT', rest.metalness === undefined ? '.05+.45*f' : '.035+.34*f').replace('CARGLASS', rest.metalness === undefined ? '.10+.80*f' : '.05+.50*f').replace('CARDIRT', rest.metalness === undefined ? '.26' : '.10').replace('CARSUN', rest.metalness === undefined ? '2.6' : '.0') : deco ? BLOOM + SHOP + DECO : leaf === 1 ? BLOOM + FOLIAGE : '') + 'void main() {')
      .replace('#include <color_fragment>', `${cut ? CUT : ''}${leaf === 2 ? PALM : ''}diffuseColor.rgb*=${deco ? '(vP>9.5?deco(vC,vP):vC)' : leaf === 1 ? 'foliage()' : 'vC'};${car ? 'car(diffuseColor.rgb);' : ''}if(vP<1.5${car ? '||vP>4.5&&vP<5.5' : deco || leaf ? '||vP>9.5' : ''}) diffuseColor.rgb=white(diffuseColor.rgb,vW,dot(normalize(vNormal),viewMatrix[1].xyz),${snow.toFixed(2)});diffuseColor.rgb*=cloud(vW.xz);`)
      .replace('#include <emissivemap_fragment>', `${car ? 'totalEmissiveRadiance+=carE;' : deco ? 'totalEmissiveRadiance+=decoE;if(vB>0.&&vP<18.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uNight*vB;' : ''}if(vP>1.5${car ? '&&vP<3.5' : deco || leaf ? '&&vP<9.5' : ''}) totalEmissiveRadiance+=vC*(vP>2.5?.3+uNight*1.1+vB*2.6:${lit ? '.12+uNight*2.2);else totalEmissiveRadiance+=diffuseColor.rgb*uNight*.55;' : '.12+uNight*2.2);'}`);
  };
  if (leaf) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;float faceDirection=1.;'); }; } // a leaf is as bright from below
  if (car && rest.metalness !== undefined) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.07,carL);metalnessFactor*=1.-carL;if(vP<.5||vP>5.5){roughnessFactor=.7;metalnessFactor=0.;}'); }; }
  if (lowDetail.on) m.defines = { LOW: 1, ...(m.defines || {}) };
  m.customProgramCacheKey = () => 'prop' + (cut ? 1 : 0) + (lit ? 'n' : '') + (o.std ? 's' : 'l') + (leaf ? 'f' + leaf : '') + (car ? 'c' : '') + snow;
  return m;
}

// soft pools of light under street lamps and in front of cars
let dapple; export function leafShade() { // light falls through between the leaves
  if (dapple) return dapple; dapple = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dapple.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;varying vec4 vO;varying vec3 vK;' + SWAY).replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=vec3(aC.xy,floor(aC.w*255.+.5));vO=vec4(position,seedOf(instanceMatrix));if(vK.z>9.5&&vK.z<11.5&&fract(aC.z*127.5+.25)<.5) transformed=vec3(0.); else transformed+=sway(position,vK.z>9.5?1.:vK.z,vO.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uNight;varying vec4 vO;varying vec3 vK;' + NOISE + V3).replace('void main() {', 'void main() {\nif(vK.z>.5&&vK.z<13.5){ vec2 q=vK.xy*2.-1.; if(vK.z>9.5&&vK.z<11.5&&dot(q,q)>.72) discard; if(vn(vO.xz*2.6+vO.y*vec2(1.9,-1.3)+vO.w)<.37) discard; }'); }; dapple.customProgramCacheKey = () => 'leafShade'; return dapple;
}
export const poolMat = new T.ShaderMaterial({
  uniforms: { uNight: U.uNight, uWx: U.uWx }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -9000, // about 25 cm nearer than it is, so that no hump in the road cuts it
  vertexShader: `attribute vec2 aQ;attribute vec3 aC;varying vec2 q;varying vec3 c;void main(){q=aQ;c=aC;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\n#ifdef USE_INSTANCING_COLOR\nc*=instanceColor;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}`,
  fragmentShader: `uniform float uNight;uniform vec4 uWx;varying vec2 q;varying vec3 c;void main(){float d=length(q);float a=1.-d;if(a<=0.)discard;gl_FragColor=vec4(c*(a*a+uWx.x*(pow(a,9.)*1.1+a*a*.25)+uWx.z*a*.15)*uNight,1.);}`
});

// shop signs and hoardings: a painted texture that lights up after dark
export function signMat(map, letters) { // letters: only the writing, no board behind it
  return patch(new T.MeshLambertMaterial({ map, side: T.DoubleSide, ...(letters ? { alphaTest: .4 } : {}) }), { cut: true, fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*(.06+uNight*.95);' }, letters ? 'signA' : 'sign');
}
// soft shade where a house meets the ground, and under cars.  aS: x how far out (0 wall, 1 gone) for a strip; or x, y across a patch and z = 1
export const shadeMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: 'attribute vec3 aS;varying vec3 v;void main(){v=aS;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',
  fragmentShader: 'varying vec3 v;void main(){float a;if(v.z>.5){vec2 q=max(abs(v.xy)-vec2(.42,.62),0.)/vec2(.58,.38);a=.62*pow(max(0.,1.-length(q)),1.5);}else{a=1.-v.x;a=.50*a*a*a+.10*a;}gl_FragColor=vec4(.02,.02,.035,a);}' });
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
    vertexShader: 'uniform float uTime;attribute vec3 aJ;varying vec2 q;varying float vA;varying vec3 vc;uniform float uNight;void main(){vec3 p=position;q=uv;float t=uTime*.62;float a=.5+.5*sin(t*1.7+aJ.x),b=.5+.5*sin(t*.53+aJ.x*2.),g=.5+.5*sin(t*.21);float h=aJ.y*(.30+.70*mix(a,b,g));p.xz*=.55+.35*h*.22;p.x+=sin(uTime*1.3+aJ.x)*.06*p.y*p.y;p.y*=h;vA=mix(.6,1.,p.y/h);vec3 k=.55+.45*cos(6.283*(aJ.z+t*.09+vec3(0.,.33,.67)));vc=mix(vec3(.90,.97,1.),k*1.5,uNight*.85);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float uTime,uNight;varying vec2 q;varying float vA;varying vec3 vc;void main(){float s=fract(sin(floor(q.x*22.)*12.99)*437.58);float f=fract(q.y*2.3-uTime*1.9+s);float a=(.16+.62*f*(.35+.65*s))*(1.-smoothstep(.72,1.,q.y)*.85);gl_FragColor=vec4(vc,a*mix(.85,1.,uNight));}' });
}
