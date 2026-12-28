// The sky: seen when you look across the city, not when you look down on the car. Glass and water mirror the same colours.
import * as T from '../lib/three.module.min.js';
import { U, lowDetail } from './mats.js';
import { scene } from './world.js';

let dome;
export function initSky() {
  const m = new T.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false, side: T.BackSide, fog: false, toneMapped: false, defines: lowDetail.on ? { LOW: 1 } : {},
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `uniform float uTime,uNight;uniform vec3 uSun,uSkyA,uSkyB,uGlow;varying vec3 d;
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
  if(r.y>.012){ vec2 p=r.xz/(r.y+.16); float n=fb(p*vec2(.9,1.5)+uTime*vec2(.006,.003)), m=fb(p*2.6-uTime*.004); float cv=smoothstep(.50,.78,n+.22*(m-.5)); float lit=.70+.30*smoothstep(-.16,.16,n-fb(p*vec2(.9,1.5)+uSun.xz*.22+uTime*vec2(.006,.003)));
    vec3 cc=mix(uSkyA*1.18+.05,vec3(1.),.35*(1.-uNight))*lit+uGlow*(.10+.5*pow(g,3.)); cc=mix(cc,uSkyA*1.5+.012,uNight); c=mix(c,cc,cv*.72*smoothstep(.012,.16,r.y)*(1.-.35*uNight)); }
  if(uNight>.02){ vec2 q=vec2(atan(r.x,r.z)*46.,r.y*62.); vec2 i=floor(q); float s=h21(i); vec2 o=vec2(h21(i+3.),h21(i+9.))*.7+.15; float st=step(.90,s)*(1.-smoothstep(.0,.10+.09*fract(s*57.),length(fract(q)-o))); c+=vec3(.85,.90,1.)*st*uNight*(.35+.65*fract(s*91.))*smoothstep(.05,.3,r.y)*(.7+.3*sin(uTime*2.+s*400.));
    float md=dot(r,uSun); c+=uNight*(vec3(.98,.95,.84)*smoothstep(.99955,.99968,md)*(.8+.2*vn(r.xy*160.))+vec3(.30,.36,.50)*pow(max(md,0.),160.)*.35); }
  c+=(1.-uNight)*(vec3(1.,.93,.78)+uGlow)*smoothstep(.99955,.9998,g)*1.2;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}` });
  dome = new T.Mesh(new T.SphereGeometry(100, 40, 24), m); dome.frustumCulled = false; dome.renderOrder = -100; dome.matrixAutoUpdate = false; dome.visible = false; scene.add(dome);
}
export function stepSky(on) { if (dome) dome.visible = on; }
