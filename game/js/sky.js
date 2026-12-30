// The sky: seen when you look across the city, not when you look down on the car. Glass and water mirror the same colours.
import * as T from '../lib/three.module.min.js';
import { U, lowDetail } from './mats.js';
import { scene } from './world.js';
import { RIDGE } from './ridge.js';

let dome, hills;
const DIG = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_', TALL = 1.6; // the mountains a little taller than they are, as a long lens would show them
function ridges() { // far mountains first, each row a strip around the whole horizon
  const P = [], Q = [], I = []; for (let r = 2; r >= 0; r--) { const s = RIDGE[r], n = s.length / 2, b = P.length / 3; for (let i = 0; i <= n; i++) { const k = (i % n) * 2, h = (DIG.indexOf(s[k]) * 64 + DIG.indexOf(s[k + 1])) / 1000 * TALL, a = i / n * Math.PI * 2, x = Math.sin(a) * 100, z = Math.cos(a) * 100; P.push(x, -2, z, x, Math.tan(h * Math.PI / 180) * 100, z); Q.push(r, 0, r, h); if (i) { const v = b + i * 2; I.push(v - 2, v - 1, v + 1, v - 2, v + 1, v); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('q', new T.Float32BufferAttribute(Q, 2)); g.setIndex(I);
  return new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false, vertexShader: 'attribute vec2 q;varying vec3 d;varying vec2 v;void main(){d=position;v=q;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `uniform float uNight,uFar,uCap;uniform vec4 uWx;uniform vec3 uSun,uSkyA,uSkyB,uGlow;varying vec3 d;varying vec2 v;
float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){ vec3 r=normalize(d); float y=degrees(asin(r.y)), a=atan(r.x,r.z)*57.3+360.; vec3 far=mix(uSkyA,uSkyB,.35)*vec3(.74,.80,.90), near=uSkyA*vec3(.50,.50,.50); vec3 c=v.x>1.5?far:v.x>.5?mix(far,near,.50):near; float w=n2(vec2(a*2.3+y*1.4,y*1.1+v.x*9.))*.6+n2(vec2(a*6.1-y*2.6,y*2.3+v.x*5.))*.4; c*=.86+.26*w; { float sn=max(uWx.y,uCap*smoothstep(.55,1.35,y+(w-.5)*1.1)*step(1.5,v.x)); c=mix(c,mix(uSkyA,vec3(dot(uSkyA,vec3(.33))),.5)*(1.12+.3*(w-.5)),sn*.85); } c+=uGlow*.10*pow(max(dot(r,uSun),0.),6.); c=mix(uSkyA,c,smoothstep(-.3,1.5,y)*(v.x>1.5?.55:v.x>.5?.78:.86)*(1.-.75*max(uWx.z,.7*uWx.w))); gl_FragColor=vec4(c,v.x>1.5?1.-.35*uFar:1.-uFar); // out in the real hills the painted ones step back
  #include <colorspace_fragment>
}` }));
}
export function initSky() {
  const m = new T.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false, side: T.BackSide, fog: false, toneMapped: false, defines: lowDetail.on ? { LOW: 1 } : {},
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `uniform float uTime,uNight;uniform vec4 uWx;uniform vec3 uSun,uSkyA,uSkyB,uGlow;varying vec3 d;
float h21(vec2 p){p=fract(mod(p,913.)*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=vn(p)*.5+vn(p*2.03+7.)*.26;
#ifndef LOW
s+=vn(p*4.1+19.)*.14+vn(p*8.3+3.)*.07;
#else
s*=1.27;
#endif
return s;}
void main(){
  vec3 r=normalize(d); float y=max(r.y,0.), g=max(dot(r,uSun),0.); vec3 c=mix(uSkyA,uSkyB,1.-exp(-y*3.4));
  c+=uGlow*(pow(g,5.)*.30+pow(g,28.)*.55)*smoothstep(-.02,.10,r.y);
  // clouds: long, thin and bright toward the sun
  if(r.y>.012){ vec2 p=r.xz/(r.y+.16); float n=fb(p*vec2(.9,1.5)+uTime*vec2(.006,.003)), m=fb(p*2.6-uTime*.004); float cv=smoothstep(.50-.42*uWx.w,.78-.30*uWx.w,n+.22*(m-.5)); float lit=.70+.30*smoothstep(-.16,.16,n-fb(p*vec2(.9,1.5)+uSun.xz*.22+uTime*vec2(.006,.003)));
    vec3 cc=mix(uSkyA*1.18+.05,vec3(1.),.35*(1.-uNight))*lit+uGlow*(.10+.5*pow(g,3.)); cc=mix(cc,uSkyA*1.5+.012,uNight); if(uWx.w>.01) cc=mix(cc,mix(uSkyA,uSkyB,.45)*(.62+.85*n)*lit,uWx.w); c=mix(c,cc,cv*mix(.72,.95,uWx.w)*smoothstep(.012,.16,r.y)*(1.-.35*uNight*(1.-uWx.w))*(1.-uWx.z)); }
  float clr=(1.-uWx.w)*(1.-.92*uWx.z); if(uNight>.02&&clr>.01){ vec3 c0=c; vec2 q=vec2(atan(r.x,r.z)*46.,r.y*62.); vec2 i=floor(q); float s=h21(i); vec2 o=vec2(h21(i+3.),h21(i+9.))*.7+.15; float st=step(.90,s)*(1.-smoothstep(.0,.10+.09*fract(s*57.),length(fract(q)-o))); c+=vec3(.85,.90,1.)*st*uNight*(.35+.65*fract(s*91.))*smoothstep(.05,.3,r.y)*(.7+.3*sin(uTime*2.+s*400.));
    float md=dot(r,uSun); c+=uNight*(vec3(.98,.95,.84)*smoothstep(.99955,.99968,md)*(.8+.2*vn(r.xy*160.))+vec3(.30,.36,.50)*pow(max(md,0.),160.)*.35); c=mix(c0,c,clr); }
  c+=(1.-uNight)*(vec3(1.,.93,.78)+uGlow)*smoothstep(.99955,.9998,g)*1.2*clr;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}` });
  dome = new T.Mesh(new T.SphereGeometry(100, 40, 24), m); dome.frustumCulled = false; dome.renderOrder = -100; dome.matrixAutoUpdate = false; dome.visible = false; scene.add(dome); hills = ridges(); hills.frustumCulled = false; hills.renderOrder = -99; hills.matrixAutoUpdate = false; hills.visible = false; scene.add(hills);
}
export function stepSky(on) { if (dome) dome.visible = hills.visible = on; }
