// Shared uniforms and the patched materials that draw ground, roads and buildings.
import * as T from '../lib/three.module.min.js';

export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uCar: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uCut: { value: 1 }, uWarm: { value: 0 }, uSun: { value: new T.Vector3(-.5, .8, .4) }, uFar: { value: 0 }, uEdge: { value: new T.Vector4(-1e9, -1e9, 1e9, 1e9) }, // how open the view is once the city lies behind you; where the flat ground stops
  uSkyA: { value: new T.Color(.5, .6, .65) }, uSkyB: { value: new T.Color(.1, .25, .5) }, uGlow: { value: new T.Color(0, 0, 0) }, // the sky at the horizon, overhead, and round the sun
  uWx: { value: new T.Vector4() }, uCap: { value: 0 } // the weather: how wet, how snowed in, how dusty, how overcast; and whether the mountains wear their winter snow
};

const NOISE = `
uniform vec4 uWx;uniform float uCap;
float h21(vec2 p){p=fract(mod(p,913.)*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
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
vec3 skyc(vec3 r){ float y=max(r.y,0.),g=max(dot(r,uSun),0.); vec3 c=mix(uSkyA,uSkyB,1.-exp(-y*2.6)); float n=vn(r.xz/(y+.22)*1.5+uTime*.012)*.65+vn(r.xz/(y+.22)*3.7)*.35; c=mix(c,uSkyA*1.25+.10*(1.-uNight),smoothstep(.5,.78,n)*.55*smoothstep(.02,.2,y)); return c+uGlow*(pow(g,7.)*.45+pow(g,90.)*2.2); }
vec3 water(vec3 c,vec2 p,out vec3 m){ // ripples, the sky in them, sparks of sun
  float fd=1.-smoothstep(.12,.7,fwidth(p.x)+fwidth(p.y)), t=uTime*.7; vec2 q=p*1.15+t*vec2(.6,.35), q2=p*2.6-t; vec2 gr=vec2(vn(q+vec2(.35,0.))-vn(q-vec2(.35,0.)),vn(q+vec2(0.,.35))-vn(q-vec2(0.,.35)))+.6*vec2(vn(q2+vec2(.4,0.))-vn(q2-vec2(.4,0.)),vn(q2+vec2(0.,.4))-vn(q2-vec2(0.,.4)));
  vec3 V=normalize(vW-uCam), N=normalize(vec3(-gr.x*.34*fd,1.,-gr.y*.34*fd)), R=reflect(V,N); R.y=abs(R.y); float f0=.04+.96*pow(1.-max(0.,dot(-V,N)),4.5); m=skyc(R)*min(.62,f0*.95+.05); vec3 h=normalize(uSun-V); m+=(uGlow*1.4+vec3(1.,.95,.85)*.8*(1.-uNight))*pow(max(0.,dot(N,h)),340.)*2.4; return mix(c*.62,vec3(.02,.17,.22),.35)*(.86+.28*fb(p*.09)); }
`;
export const lowDetail = { on: false };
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
  return c*(.86+.2*f+.1*g); }
const vec2 SH=vec2(.62,-.5); // which way shadows fall on the ground
vec3 wild(vec3 c,vec2 p,float dry){ float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.10,.36,fw); if(fd<=0.) return c; float day=1.-uNight*.75;
#ifndef LOW
  { vec2 g=floor(p/46.); float a=h21(g+3.), t=a*6.28, o=(h21(g+9.)-.5)*20.; vec2 q=p-(g+.5)*46.; float u=dot(q,vec2(cos(t),sin(t))), v=dot(q,vec2(-sin(t),cos(t)))-o+sin(u*.09+a*9.)*2.2, w=min(abs(v-.75),abs(v+.75)); c*=1.-.13*step(.45,a)*smoothstep(.17,.05,w)*(1.-smoothstep(13.,21.,abs(u)))*(.55+.45*step(.4,fract(u*3.2)))*fd; } // where a car once turned
#endif
  { vec2 q=p*1.15, i=floor(q), r=fract(q)-.5; float a=h21(i), b=h21(i+17.3); r-=(vec2(b,fract(b*7.31))-.5)*.5; float s=.06+.16*fract(a*13.7)*b, on=step(.62,a); vec2 e=r*vec2(1.,1.+.6*b); c*=1.-.3*on*day*fd*(1.-smoothstep(s*.7,s*1.25,length(e-SH*s*.9))); c=mix(c,mix(vec3(.60,.55,.46),vec3(.44,.41,.36),fract(a*31.))*(.92-.5*dot(e,SH)/s),on*fd*(1.-smoothstep(s*.8,s,length(e)))); } // stones
  { float pa=smoothstep(.42,.72,vn(p*.075+11.)*.6+vn(p*.23+31.)*.4); pa*=pa; vec2 q=p*.62, i=floor(q), r=fract(q)-.5; float a=h21(i+5.), b=h21(i+31.); r-=(vec2(b,fract(b*9.13))-.5)*.36; float R=.13+.19*fract(a*57.7), on=step(a,(.025+.95*pa)*dry), d=length(r), an=atan(r.y,r.x), bl=R*(.42+.58*abs(sin(an*(3.5+floor(b*4.))+a*90.)))*(.74+.26*sin(an*3.+b*40.))*(.82+.36*fract(sin(floor(an*4.+a*9.)*12.99+a*78.)*43.7)); c*=1.-.24*on*day*fd*(1.-smoothstep(R*.35,R*.95,length(r-SH*R*.7))); c=mix(c,mix(vec3(.46,.45,.20),vec3(.76,.63,.34),b)*(.62+.66*d/R),on*fd*(1.-smoothstep(bl*.8,bl,d))); } // tufts of dry grass
  return c; }
vec3 turf(vec3 c,vec2 p,float wildness){ float fw=fwidth(p.x)+fwidth(p.y), fd=1.-smoothstep(.12,.42,fw), f2=1.-smoothstep(.03,.12,fw); if(fd<=0.) return c;
  float m=vn(p*.9)*.5+vn(p*2.9+3.)*.5; c*=1.+(m-.5)*.62*fd; c=mix(c,c*vec3(1.16,1.05,.62),smoothstep(.56,.8,vn(p*.5+21.))*.5*fd);
#ifndef LOW
  if(f2>0.) c*=1.+(vn(vec2(dot(p,vec2(.8,.6))*13.,dot(p,vec2(-.6,.8))*3.))-.5)*.4*f2; // blades
#endif
  { vec2 q=p*.8, i=floor(q), r=fract(q)-.5; float a=h21(i+2.), b=h21(i+71.), pa=smoothstep(.48,.72,vn(p*.11+5.)); r-=(vec2(b,fract(b*5.77))-.5)*.7; float on=step(a,(.05+.5*pa)*wildness), d=length(r), k=fract(b*23.); vec3 w=k<.4?vec3(.93,.92,.86):k<.75?vec3(.95,.76,.16):vec3(.82,.16,.10); c*=1.-.3*on*fd*(1.-smoothstep(.06,.15,length(r-SH*.06))); c=mix(c,d<.03?vec3(.85,.62,.1):w,on*fd*(1.-smoothstep(.06,.09,d))); } // daisies and poppies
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
      if(vK<.5){ float a=floor(h21(floor(p/180.))*4.)*.7854; float s=sin(dot(p,vec2(cos(a),sin(a)))*2.1); c*=.93+.07*s; c=mix(c,c*vec3(1.06,.98,.8),n); }
      else if(vK<1.5||abs(vK-7.)<.5){ c*=.72+.55*f; }
      else if(abs(vK-8.)<.5){ c*=.94+.1*step(.5,fract(p.x/9.)); }
      else if(abs(vK-15.)<.5) c=water(c,p,mir);
      else if(abs(vK-14.)<.5){ c*=.42+.1*n+.04*f; c=mix(c,vec3(.62),.75*step(.965,fract(p.x/2.7))*step(.45,fract(p.y/11.))); }
      else if(abs(vK-11.)<.5){ vec2 q=abs(fract(p/1.6)-.5); c*=.93+.09*step(q.x,.47)*step(q.y,.47); c*=.94+.1*h21(floor(p/1.6)); }
      else c*=.84+.26*n+.12*f;
      if(abs(vK-1.)<.5||abs(vK-4.)<.5||abs(vK-5.)<.5||abs(vK-7.)<.5||abs(vK-10.)<.5||abs(vK-13.)<.5) c=turf(c,p,abs(vK-7.)<.5?.3:abs(vK-5.)<.5?.75:1.);
      else if(vK<.5||abs(vK-2.)<.5||abs(vK-3.)<.5||vK>15.5) c=wild(c,p,vK<.5?.35:.8);
      diffuseColor.rgb=c;` : `
      vec2 p=vW.xz; if(p.x<uEdge.x||p.x>uEdge.z||-p.y<uEdge.y||-p.y>uEdge.w) discard; diffuseColor.rgb=wild(bare(p),p,1.);`
  }, 'gnd' + (areas ? 1 : 0));
}
export function moundMat() {
  return patch(new T.MeshLambertMaterial({ color: 0xffffff }), {
    fHead: '', fColor: `
      vec2 p=vW.xz; float n=fb(p*.06), f=fb(p*.8), up=smoothstep(4.,26.,vW.y);
      vec3 c=mix(vec3(.60,.47,.31),vec3(.70,.55,.36),n); c=mix(c,vec3(.42,.44,.22),smoothstep(.42,.75,f)*(1.-up)*.8);
      c*=.8+.3*f; if(vW.y>23.6) c=vec3(.66,.55,.41)*(.85+.25*f); diffuseColor.rgb=c;` }, 'mound');
}

// ---------------------------------------------------------------- roads
// aR = lateral, along, half width, type;  aE = distance to start junction, to end junction, signal at start, signal at end
// types: 0 divided carriageway, 1 two-way main, 2 small street, 3 dirt, 4 paving, 5 junction, 6 kerb main, 7 kerb small, 8 concrete wall, 9 runway
export function roadMat(stencil, wall) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  if (stencil) { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.NotEqualStencilFunc; }
  return patch(m, {
    vHead: 'attribute vec4 aR;attribute vec4 aE;varying vec4 vR,vE;', vMain: 'vR=aR;vE=aE;', soaks: !wall, fHead: SKY + RAIN + 'varying vec4 vR,vE;\nfloat ln(float d,float w){float a=fwidth(d)+.001;return 1.-smoothstep(w-a*.5,w+a*.5,abs(d));}',
    fColor: `
      vec2 p=vW.xz; float t=vR.w, x=vR.x, s=vR.y, hw=vR.z, n=fb(p*.14), g=vn(p*3.1), k=vn(p*.6); vec3 c;
      if(t<2.5||(t>4.5&&t<5.5)){
        c=mix(vec3(.225,.22,.22),vec3(.285,.275,.262),n); if(t>1.5&&t<2.5) c=mix(vec3(.30,.285,.262),vec3(.37,.345,.305),n);
        c*=.9+.14*g; c*=1.-.16*smoothstep(.62,.8,k)*step(.5,vn(p*.031+9.));
        if(t<4.5){ float edge=smoothstep(hw-1.3,hw,abs(x)); c=mix(c,vec3(.52,.44,.33),edge*(.18+.25*n)); }
        float fade=smoothstep(7.,9.,min(vE.x,vE.y)); float w=0.;
        if(t<1.5){
          float N=max(1.,floor((2.*hw-.6)/3.3+.03)); float lw=(2.*hw-.7)/N; float q=(x+hw-.35)/lw; float i=floor(q+.5);
          float dash=step(fract(s/9.),.42); c*=1.-.10*exp(-pow((abs(fract(q)-.5)-.24)*8.,2.))*(.5+k);
          if(i>.5&&i<N-.5) w=ln((q-i)*lw,.08)*dash;
          w=max(w,ln(abs(x)-hw+.35,.08));
          if(t>.5){ if(mod(N,2.)>.5) w=max(w*step(.6,abs(abs(x)-0.)),ln(x,.09)*dash); w=max(w,ln(abs(x)-.16,.07)*step(1.5,N)*step(mod(N,2.),.5)); }
        }
        w*=fade*(.6+.4*g);
        // zebra crossings where there are traffic lights
        float z=vE.z>.5?vE.x:1e3; z=min(z,vE.w>.5?vE.y:1e3);
        if(t<1.5&&z>8.5&&z<12.) w=max(w,step(fract(x/1.1),.55)*step(abs(x),hw-.5)*.85);
        if(t<1.5){ // stop line, then an arrow in each lane, before the lights
          float N=max(1.,floor((2.*hw-.6)/3.3+.03)),lw=(2.*hw-.7)/N,q=(x+hw-.35)/lw,l=floor(q); bool up=vE.w>.5&&vE.y<vE.x; float za=up?vE.y:vE.z>.5?vE.x:1e3; bool mine=t<.5?up:(up?x>0.:x<0.);
          if(mine&&za<30.){ w=max(w,step(12.9,za)*step(za,13.35)*step(abs(x),hw-.4)); float ax=(fract(q)-.5)*lw,ay=za-17.; float st=step(0.,ay)*step(ay,4.2)*step(abs(ax),.09), hd=step(-1.5,ay)*step(ay,.1)*step(abs(ax),(ay+1.5)*.34);
            float side=l>N-1.5&&N>1.5?1.:l<.5&&N>1.5&&t<.5?-1.:0.; if(side!=0.){ float bx=ax*side; hd=step(abs(ay-1.1),.5*(1.-clamp((bx-.45)/.75,0.,1.)))*step(.45,bx)*step(bx,1.2); st=max(st*step(.95,ay),step(abs(ay-1.1),.1)*step(0.,bx)*step(bx,.5)); } w=max(w,max(st,hd)*.9); }
        }
        vec2 mc=floor(p/23.); vec2 mo=(vec2(h21(mc),h21(mc+7.))-.5)*14.+(mc+.5)*23.; float md=length(p-mo); if(md<.42&&vW.y<40.) c=mix(vec3(.13),vec3(.19),step(.5,fract((p.x+p.y)*4.)))*step(md,.38)+vec3(.09)*step(.38,md);
        #ifndef LOW
        float cr=abs(vn(p*.9+3.)-.5)+abs(vn(p*2.7)-.5)*.35; c*=1.-.28*smoothstep(.035,.0,cr)*step(.5,vn(p*.05+2.));
        #endif
        c=mix(c,vec3(.80,.79,.74),w*.85);
      } else if(t<3.5){ c=mix(vec3(.60,.49,.35),vec3(.52,.42,.29),n)*(.85+.25*g); c*=1.-.18*ln(abs(x)-.8,.28); }
      else if(t<4.5){ vec2 q=abs(fract(p/1.2)-.5); c=vec3(.66,.58,.47)*(.88+.1*step(max(q.x,q.y),.46)+.1*h21(floor(p/1.2))); }
      else if(t<7.5){ vec2 q=abs(fract(p/.9)-.5); c=(t<6.5?vec3(.64,.60,.53):vec3(.57,.515,.43))*(.9+.07*step(max(q.x,q.y),.45)+.1*n);
        if(t<6.5){ float kb=1.-step(.42,abs(abs(x)-hw-.1)); c=mix(c,mix(vec3(.17),vec3(.86,.84,.78),step(.5,fract(s/2.4))),kb*step(5.,min(vE.x,vE.y))); } }
      else if(t<8.5){ c=vec3(.66,.63,.57)*(.82+.2*n+.1*g); c*=.93+.07*step(.06,fract(s/6.)); }
      else { c=mix(vec3(.24),vec3(.30),n)*(.93+.1*g); float w=ln(x,.45)*step(fract(s/50.),.6); w=max(w,ln(abs(x)-hw+1.,.45)); c=mix(c,vec3(.85),w*.8); }
      diffuseColor.rgb=c;`,
    fEmit: '', flat: wall, snow: wall ? 'diffuseColor.rgb*=1.-.22*uWx.x;' : `{ float sn=snowAt(vW); if(sn>.004){ // wheels keep two dark tracks open in every lane
      float x=vR.x, hw=vR.z, t=vR.w, d; if(t<1.5){ float N=max(1.,floor((2.*hw-.6)/3.3+.03)), lw=(2.*hw-.7)/N, q=fract((x+hw-.35)/lw); d=(abs(abs(q-.5)-.24)*lw)/.60-step(abs(q-.5),.24)*.42*vn(vec2(floor((x+hw-.35)/lw)*7.,vR.y*.03)); } else if(t<2.5) d=min(abs(abs(x)-hw*.5-.72),abs(abs(x)-hw*.5+.72))/.5; else if(t>4.5&&t<5.5) d=.55+1.1*vn(vW.xz*.32); else d=9.;
      d+=(t<2.5?vn(vec2(x*1.3+4.,vR.y*.11))*.75+vn(vec2(x*3.,vR.y*.5))*.35-.5:vn(vW.xz*.6)-.5)*.9; float open=(1.-smoothstep(.7,1.35,d))*.92; vec3 slush=diffuseColor.rgb*.8+vec3(.05); diffuseColor.rgb=white(mix(diffuseColor.rgb,slush,sn),vW,1.,1.-open); mir2*=1.-sn*(1.-open); } }`
  }, wall ? 'wall' : 'road');
}

// ---------------------------------------------------------------- the landmarks' own walls and roofs
// 11 Erbil brick, 12 the minaret's patterned brick, 13 mirror glass, 14 stone with tall arched windows, 15 corrugated vault, 16 flats with balconies, 17 mall panels, 18 rows of seats, 19 patterned dome, 20 plain but floodlit, 21 water, 22 falling water;  flags: -2 glows after dark, -3 chasing lights
const LANDMARK = `
        if(k>10.5){ float a=max(fw.x,fw.y);
          if(k<12.5){ float bh=k<11.5?.26:.2, r2=floor(y/bh), bx=u/(bh*2.2)+mod(r2,2.)*.5; vec2 q=vec2(fract(bx),fract(y/bh)); float fd=1.-smoothstep(.05,.22,a);
            c*=.95+.15*(h21(vec2(floor(bx),r2)+sd*9.)-.5)*(.35+.65*fd); c*=1.-fd*.24*(1.-step(.08,q.x)*step(.16,q.y)); c*=.9+.2*fb(vec2(u*.22,y*.16)+sd*31.);
            if(k>11.5){ // raised brick laid in diamonds, chevrons and keys between thin bands, with blue-glazed bricks set in
              float b=floor(y/3.9), t=fract(y/3.9)*3.9, m=mod(b+floor(sd*3.),3.); vec2 d=vec2(u,t)/1.3; float e1=.5-abs(fract(d.x+d.y)-.5), e2=.5-abs(fract(d.x-d.y)-.5), w=a/1.3, on=0., bl=0.;
              if(m<.5){ on=max(li(e1,.13,w),li(e2,.13,w)); bl=li(length(vec2(.5)-vec2(e1,e2)),.15,w); }
              else if(m<1.5){ float z=fract((t+abs(fract(d.x)-.5)*1.7)/.78); on=li(abs(z-.5),.24,a/.78); bl=li(abs(z-.02),.07,a/.78)+li(abs(z-.98),.07,a/.78); }
              else { on=max(li(e1,.1,w),li(abs(e2-.25),.08,w)); bl=li(e2,.07,w)*step(.3,e1); }
              c*=mix(.80,1.24,on); c=mix(c,vec3(.05,.27,.42),min(1.,bl)*.8);
              float bd=step(t,.62); c=mix(c,vec3(.62,.44,.27)*(.85+.3*step(.5,fract(u/.42))),bd); c=mix(c,vec3(.05,.27,.40),bd*max(li(abs(t-.31),.11,fw.y)*step(.35,vn(vec2(u*4.5,b*3.))),0.)); }
          } else if(k<13.5){ // glass that mirrors the sky and the city across the street, and shows lit rooms after dark
            float bw=1.5+sd*.6; vec2 cell=vec2(floor(u/bw),floor(y/3.4)), q=vec2(fract(u/bw),fract(y/3.4)); float r=h21(cell+sd*50.), r3=h21(cell*vec2(.37,1.)+7.), far=smoothstep(.35,1.1,a), mu=max(li(min(q.x,1.-q.x)*bw,.045,fw.x),li(min(q.y,1.-q.y)*3.4,.09,fw.y));
            vec3 V=normalize(vW-uCam), N=normalize(gN+(vec3(r,h21(cell+3.1),r3)-.5)*.05*(1.-far)), R=reflect(V,N); float gz=pow(1.-min(1.,abs(dot(V,gN))),3.), up=clamp(vW.y*.0085,0.,1.); R.y+=.40+.42*up; R=normalize(R);
            float az=atan(R.x,R.z)*9., sk=.40+.13*h21(vec2(floor(az),2.))+.07*h21(vec2(floor(az*2.7),5.)); float city=1.-smoothstep(sk-.012,sk+.012,R.y+.10*vn(vec2(u*.3,y*.2)));
            vec3 g=skyc(R); g=mix(g,uSkyA*vec3(.40,.35,.30)*(.8+.5*h21(vec2(floor(az),7.))),city*.62); float sp=mix(step(q.y,.22),.22,far);
            c=mix(c*.34,vec3(.38,.36,.33),step(.93,r3)*.4*(1.-far)); c=mix(c,c*.8,sp); c=mix(c,vec3(.55,.58,.60),mu*.6); mir=g*(.46+.44*gz)*(1.-mu*.8)*(1.-sp*.45)*(.90+.2*r)*mix(vec3(1.),c/(max(c.r,max(c.g,c.b))+.01),.45);
            float on=step(.56,h21(floor(cell*vec2(.34,1.))+sd*13.)); glowW=(1.-mu)*on*(.3+.7*r)*step(.2,q.y)*.8; glowC=mix(vec3(1.,.70,.38),vec3(.86,.93,1.),step(.72,r3));
          } else if(k<14.5){ // pale stone, tall windows under pointed arches
            float z=fract(u/3.2)-.5, fy=fract(y/3.5), az=abs(z)*3.2, hd=max(az-.80,y-(H-2.1)+pow(az,1.6)*1.5); float op=ar(max(hd,1.3-y),a), sp=smoothstep(.76-a*.3,.80,fy); c*=1.-.10*li(abs(fract(y/1.15)-.5)*1.15-.555,.02,fw.y); c*=.94+.12*h21(vec2(floor(u/1.6+.5*mod(floor(y/1.15),2.)),floor(y/1.15)));
            c*=1.+.16*ar(max(hd-.26,1.-y),a)*(1.-op); c*=1.-.30*ar(max(hd-.05,1.2-y),a)*(1.-op); float mm=max(li(az,.05,fw.x),li(abs(fy-.38),.02,fw.y)); c=mix(c,c*.60,op*sp); win=op*(1.-sp)*(1.-mm); c=mix(c,vec3(.34,.30,.24),op*(1.-sp)*mm); glowW=win*step(.42,h21(vec2(floor(u/3.2),floor(y/3.5))+sd*17.)); glowC=vec3(1.,.74,.42);
          } else if(k<15.5){ // curved metal sheets: ribs, joints, a little rust, clear panels that shine from below at night
            float rb=1.-smoothstep(.08,.3,fw.x); c*=1.-.16*rb*(.5+.5*sin(u*22.)); vec2 sh=vec2(floor(u/1.7),floor(y/1.3)); float r=h21(sh+sd*40.); c*=sd>.9?.95+.08*r:.84+.26*r; c*=1.-.3*li(min(fract(u/1.7),1.-fract(u/1.7))*1.7,.035,fw.x);
            float old=step(sd,.9); c=mix(c,vec3(.42,.24,.13),smoothstep(.60,.86,vn(vec2(u*.35,y*.8)+sd*70.))*.55*old); float cl=step(.80,h21(vec2(sh.x,3.)+sd*11.))*old; c=mix(c,vec3(.72,.76,.70),cl*.75); glowW=cl*.8; glowC=vec3(1.,.72,.38);
            c+=vec3(1.,.93,.8)*pow(max(0.,dot(normalize(uSun-normalize(vW-uCam)),gN)),46.)*.55*(1.-uNight);
          } else if(k<16.5){ // homes: a balcony on every floor
            float fh=3.3, fl2=floor(y/fh), bw=4.1; vec2 q=vec2(fract(u/bw),fract(y/fh)); float bay=floor(u/bw), r=h21(vec2(bay,fl2)+sd*60.), solid=step(.5,h21(vec2(bay,sd*20.))); float top2=step(y,H-1.2)*step(3.2,y);
            float rail=step(.05,q.y)*step(q.y,.34), door=step(.34,q.y)*step(q.y,.82)*step(.1,q.x)*step(q.x,.9)*(1.-li(abs(q.x-.5)*bw,.05,fw.x)); c=mix(c,c*.74,step(.34,q.y)*step(q.y,.9)*top2); c=mix(c,mix(vec3(.50,.62,.66),c*1.16,solid),rail*top2*.85); c*=1.-.35*li(min(q.y,1.-q.y)*fh,.09,fw.y); c*=1.-.25*li(min(q.x,1.-q.x)*bw,.09,fw.x);
            win=door*top2*.85; glowW=door*top2*step(.60,r); glowC=mix(vec3(1.,.66,.32),vec3(1.,.88,.68),h21(vec2(fl2,bay)+3.));
          } else if(k<17.5){ // big pale panels, bays of glass, a bright ground floor of shop windows
            vec2 pn=vec2(floor(u/3.),floor(y/1.5)); float bay=floor(u/12.), gb=step(.62,h21(vec2(bay,sd*33.))); c*=.93+.1*h21(pn+sd*9.); c*=1.-.14*max(li(min(fract(u/3.),1.-fract(u/3.))*3.,.03,fw.x),li(min(fract(y/1.5),1.-fract(y/1.5))*1.5,.03,fw.y));
            float px=fract(u/12.)*12.; float up=gb*step(1.,px)*step(px,11.)*step(5.2,y)*step(y,H-2.2), low=step(.4,y)*step(y,4.)*step(.12,fract(u/6.))*step(fract(u/6.),.94); float mu=max(li(abs(fract(u/1.5)-.5)*1.5-.70,.05,fw.x),li(abs(fract(y/1.7)-.5)*1.7-.80,.05,fw.y));
            win=max(up*(1.-mu),low*.9); glowW=max(up*(1.-mu)*.55,low); vec3 gd=.5+.3*cos(6.283*(h21(vec2(floor(u/6.),sd*21.))+vec3(0.,.33,.67))); glowC=mix(vec3(1.,.84,.6),mix(vec3(1.,.86,.66),gd,.45),low); c=mix(c,c*.7,step(4.,y)*step(y,4.5));
          } else if(k<18.5){ // seats in rows with stairs between the blocks
            float s2=step(fract(u/13.),.09); vec2 q=vec2(fract(u/.55),fract(y/.85)), id=floor(vec2(u/.55,y/.85)); float fd=1.-smoothstep(.1,.45,a), h1=h21(id+3.); vec3 st=c*(.9+.2*h21(id)); st*=mix(1.,.45+.55*step(.16,q.x)*step(.3,q.y),fd);
            if(sd>.5){ float hop=.5+.5*sin(uTime*(2.+3.*h1)+h1*40.); vec3 pc=.5+.45*cos(6.283*(h1*7.+vec3(0.,.33,.67))); pc=mix(pc,vec3(.92,.80,.20),step(.55,fract(h1*13.))); float man=step(.42,h1)*(1.-smoothstep(.30,.42,length((q-vec2(.5,.45+.18*hop))*vec2(1.,.8)))); st=mix(st,pc*(.75+.35*q.y),man*(.35+.65*fd)); } // a crowd
            c=mix(st,vec3(.55,.53,.49),s2); { float fl=floor(uTime*7.); vec2 fi=id+fl*vec2(17.,31.); mir+=vec3(1.,1.,.95)*step(.9992,h21(fi))*uNight*2.2*step(.5,sd); } // phones flashing in the dark
          } else if(k>19.5){ if(k<20.5) c*=.94+.1*fb(vec2(u*.8,y*.8)); // plain stone that the floodlights reach
            else if(k<21.5){ c=water(c,vW.xz,mir); mir+=vec3(.02,.34,.42)*uNight*step(.5,sd)*(.62+.38*vn(vW.xz*.7+uTime*.25)); } // pools and channels, some with lamps under the water
            else if(k>22.5) c*=.93+.13*vn(vW.xz*1.7)*vn(vW.xz*.21+4.)+.04*vn(vW.xz*7.); // a pitch or a track
            else { float s1=vn(vec2(u*5.,y*.9+uTime*3.4)), s2=vn(vec2(u*12.,y*1.7+uTime*5.)); c=mix(c,vec3(.94,.98,1.),smoothstep(.35,.85,s1*.6+s2*.55)); mir=uSkyA*.16*s1; } // falling water
          } else { // glazed dome: a net of leaf shapes between ribs, brighter toward the crown;  u = turns, y = 0 rim to 1 crown
            float n=20., x=u*n, sx=1.-y*.9; vec2 d=vec2(x,y*5.2); float e1=abs(fract(d.x*.5+d.y)-.5), e2=abs(fract(d.x*.5-d.y)-.5), w=max(fw.x*n*.5,fw.y*5.2); float net=max(li(.5-e1,.045,w),li(.5-e2,.045,w)), dot2=li(length(vec2(.5)-vec2(.5-e1,.5-e2))-.0,.13,w);
            float rb=li(min(fract(x*.5),1.-fract(x*.5))*2.,.10,fw.x*n); c*=.86+.25*vn(vec2(x*3.,y*30.)); c=mix(c,c*.6+vec3(.42,.36,.20)*.9,net*.55*step(y,.93)); c=mix(c,vec3(.80,.62,.26),rb*.55); c=mix(c,vec3(.80,.62,.26),step(y,.045)+step(.93,y)); c+=vec3(1.,.95,.85)*pow(max(0.,dot(normalize(uSun-normalize(vW-uCam)),gN)),60.)*.5*(1.-uNight);
          } }`;

// ---------------------------------------------------------------- buildings
// aB = metres along wall, metres above base, kind, seed;  aH = total height (negative on roofs/props)
export function buildMat() {
  return patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), {
    cut: true, back: true, vHead: 'attribute vec4 aB;attribute float aH;varying vec4 vB;varying float vH;', vMain: 'vB=aB;vH=aH;', fHead: SKY + 'varying vec4 vB;varying float vH;\nfloat glowW=0.;vec3 glowC=vec3(0.),mir=vec3(0.);\nfloat ar(float d,float a){return 1.-smoothstep(-a,a,d);}\nfloat li(float d,float w,float a){return (1.-smoothstep(w-a,w+a,d))*min(1.,w*2./max(a,1e-4));}',
    fColor: `
      vec3 c=diffuseColor.rgb; float k=vB.z, sd=floor(vB.w*251.+.5)/251.; vec2 fw=fwidth(vB.xy); vec3 gN=normalize(cross(dFdx(vW),dFdy(vW)));
      if(vH<0.){ float n=fb(vW.xz*.5+sd*40.), g=vn(vW.xz*3.); c*=.84+.2*n+.08*g; if(vH>-1.5&&abs(k-3.)<.5) c*=.9+.12*step(.5,fract((vW.x+vW.z)*.7)); }
      else{
        float u=vB.x, y=vB.y, H=vH; c*=.93+.1*fb(vec2(u*.7,y*.7)+sd*50.);
        float fh=k>.5&&k<1.5?3.4:3.45; float fl=floor(y/fh); float top=step(y,H-1.);
        vec3 glass=mix(vec3(.13,.17,.20),vec3(.30,.40,.46),.4+.6*vn(vec2(u*.5,y*.8)+sd*9.)); float win=0.;
        c*=1.-.10*smoothstep(.55,.9,vn(vec2(u*1.6,y*.12)+sd*20.))*smoothstep(0.,H,y); if(k<2.5) c*=1.-.16*step(abs(y-fh*floor(y/fh+.5)),.07)*step(1.,y);
        if(k<.5||abs(k-5.)<.5||(k>1.5&&k<2.5)){
          float bw=k<.5?3.3+sd:2.9; vec2 q=vec2(fract(u/bw),fract(y/fh)); float r=h21(vec2(floor(u/bw)+sd*77.,fl+sd*31.));
          win=step(.26,q.x)*step(q.x,.76)*step(.3,q.y)*step(q.y,.78)*step(k<.5?.25:.05,r)*top;
          float fr=step(.2,q.x)*step(q.x,.82)*step(.24,q.y)*step(q.y,.84)*step(k<.5?.25:.05,r)*top-win; c=mix(c,c*1.12+.03,fr);
          float lit=step(.62,h21(vec2(floor(u/bw)*3.1+sd*11.,fl*7.+sd*5.))); glowW=win*lit; glowC=mix(vec3(1.,.66,.30),vec3(1.,.86,.62),r);
          if(k>1.5&&k<2.5&&y<fh+.9){ // shop fronts: glass below, lit signboard above
            float bay=floor(u/5.2),h=h21(vec2(bay,sd*91.)),px=fract(u/5.2); float shut=step(.86,h); float b=step(3.,y)*step(y,4.1); win=step(.35,y)*step(y,2.85)*step(.05,px)*step(px,.95);
            float mull=step(.03,abs(fract(px*3.)-.5)-.44)*win; float sy=fract(y/.62),gi=h21(vec2(floor(u*3.2),floor(y/.62)+bay)); vec3 tint=.5+.3*cos(6.283*(h21(vec2(bay,sd*17.))+vec3(0.,.33,.67))); vec3 goods=mix(vec3(.30,.25,.19),mix(tint,vec3(.62,.56,.46),gi*.6)*(.55+.45*gi),step(.12,sy)*step(sy,.35+.5*gi)*step(.08,fract(u*3.2))); c=mix(c,c*.55,b); if(shut>.5){ c=mix(c,vec3(.50,.53,.55)*(.8+.25*step(.5,fract(y*5.))),win); win=0.; } else { c=mix(c,vec3(.12),mull); win*=1.-mull; c=mix(c,goods*.5,win*.72); }
            glowW=win*.8*step(.18,h); glowC=mix(vec3(1.,.74,.42),vec3(.80,.90,1.),step(.7,h))*(.16+1.05*goods); win*=.45; }
        } else if(k<1.5){ // towers
          float bw=1.7+sd*1.3; vec2 q=vec2(fract(u/bw),fract(y/fh)); float band=step(.5,fract(sd*7.3));
          win=mix(step(.14,q.x)*step(q.x,.86),1.,band)*step(.2,q.y)*step(q.y,.8)*top*step(.8,y); float cell=h21(vec2(floor(u/bw)+sd*7.,fl)); float c2=h21(vec2(floor(u/(bw*2.))+sd*7.,fl*1.7)); glowW=win*step(.66,c2)*(.45+.5*cell); glowC=mix(vec3(1.,.62,.28),vec3(1.,.86,.66),cell);
        } else if(abs(k-3.)<.5){ c*=.88+.14*step(.5,fract(u/.9)); float q=fract(u/9.); win=step(.3,q)*step(q,.7)*step(y,4.)*.0; if(q>.32&&q<.68&&y<4.) c*=.62; }
        else if(abs(k-4.)<.5||abs(k-6.)<.5){ float q=fract(u/3.6)-.5; float a=step(1.2,y)*step(y+ q*q*9.,4.6); win=a*step(abs(q),.2)*top; glowW=win; glowC=vec3(1.,.75,.38); }
        else if(abs(k-7.)<.5){ // Citadel brick: courses and arched niches
          float r2=floor(y/.32); vec2 q=vec2(fract(u/.7+mod(r2,2.)*.5),fract(y/.32)); c*=.86+.16*step(.06,q.x)*step(.12,q.y)+.08*h21(vec2(floor(u/.7),r2));
          float z=fract(u/4.6)-.5; float a=step(1.,y)*step(y+z*z*16.,min(H-.8,5.2)); float in2=a*step(abs(z),.24); c*=1.-.34*in2; win=in2*step(abs(z),.09)*step(2.2,y)*step(y,3.9); glowW=win*step(.4,h21(vec2(floor(u/4.6),sd*9.))); glowC=vec3(1.,.62,.26); }
        else if(k>8.5&&k<9.5){ c=mix(c,vec3(.75,.85,.82),.6); }
        else if(k>9.5&&k<10.5){ float q=fract(u/7.); win=step(.05,q)*step(q,.95)*step(1.,y)*step(y,H*.62); float sb=step(H*.7,y)*step(y,H-1.6)*step(.3,fract(u/38.))*step(fract(u/38.),.7); c=mix(c,vec3(.75,.12,.14),sb); glowW=max(win*.6,sb*.9); glowC=mix(vec3(1.,.85,.62),vec3(1.,.3,.28),sb); }
        ${LANDMARK}
        c=mix(c,glass,win); if(win>.01&&(k>10.5||(k>.5&&k<1.5))){ vec3 V=normalize(vW-uCam), R=reflect(V,gN); float gz=pow(1.-min(1.,abs(dot(V,gN))),3.); R.y+=.42+.3*clamp(vW.y*.01,0.,1.); mir+=skyc(normalize(R))*win*(.20+.40*gz); }
        if(k<14.5||(k>15.5&&k<17.5)||(k>19.5&&k<20.5)){ c*=mix(.62,1.,smoothstep(0.,2.6,y)); if(y>H-.25) c*=1.12; }
      }
      diffuseColor.rgb=c;`,
    fEmit: `totalEmissiveRadiance+=mir+glowC*glowW*uNight*.72; if(vH>0.&&(abs(vB.z-7.)<.5||abs(vB.z-4.)<.5||abs(vB.z-11.5)<1.||abs(vB.z-14.)<.5||abs(vB.z-20.)<.5)) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.28)*uNight*1.5*exp(-vB.y*(vB.z<10.5?.28:vB.z<11.5?.13:.05))*(1.-glowW); if(abs(vB.z-23.)<.5||abs(vB.z-18.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,1.,1.02)*uNight*(vB.z>20.?1.05:.62); if(vH<-.5&&vH>-1.5&&abs(vB.z-20.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*uNight*vB.w; if(abs(vB.z-19.)<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uNight*.55; if(vH<-1.9) totalEmissiveRadiance+=vColor.rgb*uNight*(vH<-2.9?.25+1.7*step(.5,fract(uTime*.8+dot(vW,vec3(.11,.17,.13)))):1.4);`
  }, 'bld');
}

// vehicles, trees, posts: per-instance paint applied where aP = 1, glow where aP = 2 (head) / 3 (tail)
export function propMat(o = {}) {
  const { cut, lit, snow = .94, ...rest } = o; const Mt = rest.std ? T.MeshStandardMaterial : T.MeshLambertMaterial; delete rest.std;
  const m = new Mt({ color: 0xffffff, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute float iB;varying vec3 vC;varying float vP,vB;varying vec3 vW;')
      .replace('#include <color_vertex>', `float aP=floor(aC.w*255.+.5);vC=aC.rgb;vP=aP;vB=iB;\n#ifdef USE_INSTANCING_COLOR\nif(aP>.5&&aP<1.5) vC=aC.rgb*instanceColor.rgb;\n#endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vP,vB;varying vec3 vW;uniform float uTime,uNight,uCut;uniform vec3 uCar,uCam;'+NOISE)
      .replace('#include <color_fragment>', `${cut ? CUT : ''}diffuseColor.rgb*=vC;if(vP<1.5) diffuseColor.rgb=white(diffuseColor.rgb,vW,dot(normalize(vNormal),viewMatrix[1].xyz),${snow.toFixed(2)});diffuseColor.rgb*=cloud(vW.xz);`)
      .replace('#include <emissivemap_fragment>', `if(vP>1.5) totalEmissiveRadiance+=vC*(vP>2.5?.3+uNight*1.1+vB*2.6:${lit ? '.12+uNight*2.2);else totalEmissiveRadiance+=diffuseColor.rgb*uNight*.55;' : '.12+uNight*2.2);'}`);
  };
  if (lowDetail.on) m.defines = { LOW: 1, ...(m.defines || {}) };
  m.customProgramCacheKey = () => 'prop' + (cut ? 1 : 0) + (lit ? 'n' : '') + (o.std ? 's' : 'l') + snow;
  return m;
}

// soft pools of light under street lamps and in front of cars
export const poolMat = new T.ShaderMaterial({
  uniforms: { uNight: U.uNight, uWx: U.uWx }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: `attribute vec2 aQ;attribute vec3 aC;varying vec2 q;varying vec3 c;void main(){q=aQ;c=aC;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\n#ifdef USE_INSTANCING_COLOR\nc*=instanceColor;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}`,
  fragmentShader: `uniform float uNight;uniform vec4 uWx;varying vec2 q;varying vec3 c;void main(){float d=length(q);float a=1.-d;if(a<=0.)discard;gl_FragColor=vec4(c*(a*a+uWx.x*(pow(a,9.)*1.1+a*a*.25)+uWx.z*a*.15)*uNight,1.);}`
});

// shop signs and hoardings: a painted texture that lights up after dark
export function signMat(map, letters) { // letters: only the writing, no board behind it
  return patch(new T.MeshLambertMaterial({ map, side: T.DoubleSide, ...(letters ? { alphaTest: .4 } : {}) }), { cut: true, fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*(.06+uNight*.95);' }, letters ? 'signA' : 'sign');
}
// people: instanceColor = top, iC = trousers + step phase, iD = hair or scarf + how far they stride;  aC.w = 0 skin, 1 top, 2 trousers, 3 hair;  aL = swing
export function personMat(lit) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC,iC,iD;attribute float aL;varying vec3 vC;')
      .replace('#include <color_vertex>', 'float aP=floor(aC.w*255.+.5);vC=aP<.5?aC.rgb:aP<1.5?aC.rgb*instanceColor.rgb:aP<2.5?aC.rgb*iC.rgb:aP<3.5?aC.rgb*iD.rgb:aC.rgb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=sin(iC.w)*iD.w;transformed.z+=aL*sw*.36;transformed.y+=abs(aL)*abs(sw)*.05+abs(cos(iC.w))*iD.w*.035;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vC;'); if (lit) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.95;');
  };
  m.customProgramCacheKey = () => 'person' + (lit ? 1 : 0); return m;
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
